import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSequence } from '../shared/models';

const tone = vi.hoisted(() => {
  class Node {
    volume = { value: 0, rampTo: vi.fn() };
    oscillator = { type: 'triangle' };
    triggerAttackRelease = vi.fn();
    triggerRelease = vi.fn();
    dispose = vi.fn();
    constructor(readonly kind: string) { nodes.push(this); }
    connect(_target: unknown) { return this; }
    toDestination() { return this; }
  }
  const nodes: Node[] = [];
  const callbacks = new Map<number, (time: number) => void>();
  const draws: (() => void)[] = [];
  let nextId = 0;
  const transport = {
    bpm: { value: 120 }, position: 0, stop: vi.fn(), start: vi.fn(),
    scheduleRepeat: vi.fn((callback: (time: number) => void) => { const id = nextId++; callbacks.set(id, callback); return id; }),
    clear: vi.fn((id: number) => callbacks.delete(id)),
  };
  const start = vi.fn(() => Promise.resolve());
  return { Node, nodes, callbacks, draws, transport, start };
});
vi.mock('tone', () => ({
  start: tone.start,
  getContext: () => ({ state: 'running' }),
  getTransport: () => tone.transport,
  getDraw: () => ({ schedule: (callback: () => void) => tone.draws.push(callback) }),
  Time: () => ({ toSeconds: () => 0.125 }),
  MembraneSynth: class extends tone.Node { constructor() { super('kick'); } },
  NoiseSynth: class extends tone.Node { constructor() { super('noise'); } },
  Synth: class extends tone.Node { constructor() { super('bass'); } },
  Filter: class extends tone.Node { constructor() { super('filter'); } },
  Volume: class extends tone.Node { constructor() { super('volume'); } },
  Limiter: class extends tone.Node { constructor() { super('limiter'); } },
}));
import { AudioEngine } from './engine';

let engine: AudioEngine;
beforeEach(() => {
  vi.clearAllMocks(); tone.nodes.length = 0; tone.draws.length = 0; tone.callbacks.clear();
  tone.start.mockResolvedValue(undefined); engine = new AudioEngine();
});
afterEach(() => engine.dispose());
describe('transport ownership and asynchronous cleanup', () => {
  it('keeps one repeat event and invalidates stale visual callbacks on stop', async () => {
    const sequence = blankSequence(); sequence.tracks.kick.steps[0] = true;
    const onStep = vi.fn(); await engine.start(sequence, onStep); await engine.start(sequence, onStep);
    expect(tone.transport.scheduleRepeat).toHaveBeenCalledTimes(1);
    const tick = [...tone.callbacks.values()][0]!; tick(0);
    expect(tone.nodes.find(node => node.kind === 'kick')?.triggerAttackRelease).toHaveBeenCalledOnce();
    engine.stop(); expect(tone.callbacks.size).toBe(0);
    for (const draw of tone.draws) draw();
    expect(onStep.mock.calls).toEqual([[-1]]);
  });
  it('does not schedule after Stop is pressed during audio startup', async () => {
    let resume!: () => void;
    tone.start.mockReturnValueOnce(new Promise<void>(resolve => { resume = resolve; }));
    const starting = engine.start(blankSequence(), vi.fn()); engine.stop(); resume(); await starting;
    expect(tone.transport.scheduleRepeat).not.toHaveBeenCalled();
  });
  it('retains edits made while the audio context is starting', async () => {
    let resume!: () => void;
    tone.start.mockReturnValueOnce(new Promise<void>(resolve => { resume = resolve; }));
    const original = blankSequence(); original.tracks.kick.steps[0] = true;
    const starting = engine.start(original, vi.fn());
    const edited = blankSequence(); edited.bpm = 125; edited.tracks.kick.steps[4] = true;
    engine.update(edited); resume(); await starting;
    expect(tone.transport.bpm.value).toBe(125);
    const tick = [...tone.callbacks.values()][0]!;
    tick(0); expect(tone.nodes.find(node => node.kind === 'kick')?.triggerAttackRelease).not.toHaveBeenCalled();
    for (let i = 1; i <= 4; i++) tick(i * 0.125);
    expect(tone.nodes.find(node => node.kind === 'kick')?.triggerAttackRelease).toHaveBeenCalledOnce();
  });
});
