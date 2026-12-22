import * as Tone from 'tone';
import { cloneSequence, type SequencerState } from '../shared/models';

// This singleton owns scheduling; React only edits a snapshot and displays timed events.
export class AudioEngine {
  private sequence: SequencerState | null = null;
  private nodes: {
    kick: Tone.MembraneSynth; clap: Tone.NoiseSynth; clapFilter: Tone.Filter;
    closedHat: Tone.NoiseSynth; openHat: Tone.NoiseSynth; hatFilter: Tone.Filter;
    bass: Tone.Synth; master: Tone.Volume; limiter: Tone.Limiter;
  } | null = null;
  private schedule: number | null = null;
  private generation = 0;
  private step = 0;
  private onStep: (step: number) => void = () => {};
  private onBar: () => void = () => {};
  private masterVolume = -6;
  private initialize() {
    if (this.nodes) return;
    const limiter = new Tone.Limiter(-1).toDestination();
    const master = new Tone.Volume(this.masterVolume).connect(limiter);
    const clapFilter = new Tone.Filter(1100, 'highpass').connect(master);
    const hatFilter = new Tone.Filter(7000, 'highpass').connect(master);
    this.nodes = {
      kick: new Tone.MembraneSynth({ pitchDecay: 0.035, octaves: 6, envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.1 } }).connect(master),
      clap: new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.13, sustain: 0, release: 0.02 } }).connect(clapFilter),
      closedHat: new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.01 } }).connect(hatFilter),
      openHat: new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.02 } }).connect(hatFilter),
      bass: new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 0.12, sustain: 0.3, release: 0.08 } }).connect(master),
      clapFilter, hatFilter, master, limiter,
    };
  }
  setMasterVolume(value: number) { this.masterVolume = value; this.nodes?.master.volume.rampTo(value, 0.05); }
  update(sequence: SequencerState) {
    this.sequence = cloneSequence(sequence);
    if (!this.nodes) return;
    const transport = Tone.getTransport();
    transport.bpm.value = sequence.bpm;
    for (const track of ['kick', 'clap', 'closedHat', 'openHat'] as const) this.nodes[track].volume.value = sequence.tracks[track].volume;
    this.nodes.bass.volume.value = sequence.bass.volume;
    this.nodes.bass.oscillator.type = sequence.bass.waveform;
  }
  async start(sequence: SequencerState, onStep: (step: number) => void, onBar: () => void = () => {}) {
    if (this.schedule !== null) return;
    const generation = ++this.generation;
    this.update(sequence);
    try {
      await Tone.start();
      if (generation !== this.generation) return;
      if (Tone.getContext().state !== 'running') throw new Error('音频启动失败。请检查 Windows 输出设备后重试。');
      this.initialize(); this.update(this.sequence ?? sequence);
      this.onStep = onStep; this.onBar = onBar; this.step = 0;
      const transport = Tone.getTransport();
      transport.stop(); transport.position = 0;
      this.schedule = transport.scheduleRepeat(time => {
        const state = this.sequence; const nodes = this.nodes;
        if (!state || !nodes) return;
        const step = this.step;
        if (state.tracks.kick.steps[step] && !state.tracks.kick.muted) nodes.kick.triggerAttackRelease('C1', '16n', time);
        if (state.tracks.clap.steps[step] && !state.tracks.clap.muted) nodes.clap.triggerAttackRelease('16n', time);
        if (state.tracks.closedHat.steps[step] && !state.tracks.closedHat.muted) {
          nodes.openHat.triggerRelease(time);
          nodes.closedHat.triggerAttackRelease('32n', time);
        }
        if (state.tracks.openHat.steps[step] && !state.tracks.openHat.muted) nodes.openHat.triggerAttackRelease('16n', time);
        const note = state.bass.steps[step];
        if (note && !state.bass.muted) nodes.bass.triggerAttackRelease(note, '16n', time);
        Tone.getDraw().schedule(() => {
          if (generation !== this.generation) return;
          this.onStep(step);
        }, time);
        if (step === 15) Tone.getDraw().schedule(() => {
          if (generation === this.generation) this.onBar();
        }, time + Tone.Time('16n').toSeconds());
        this.step = (step + 1) % 16;
      }, '16n');
      transport.start('+0.05');
    } catch (error) { if (generation === this.generation) this.stop(); throw error; }
  }
  stop() {
    ++this.generation;
    const transport = Tone.getTransport();
    transport.stop();
    if (this.schedule !== null) transport.clear(this.schedule);
    this.schedule = null; transport.position = 0;
    this.nodes?.bass.triggerRelease(); this.nodes?.kick.triggerRelease();
    this.nodes?.clap.triggerRelease(); this.nodes?.closedHat.triggerRelease(); this.nodes?.openHat.triggerRelease();
    this.onStep(-1);
  }
  dispose() {
    this.stop();
    if (this.nodes) { for (const node of Object.values(this.nodes)) node.dispose(); this.nodes = null; }
  }
}
export const audio = new AudioEngine();
