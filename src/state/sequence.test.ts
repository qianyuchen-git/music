import { describe, expect, it } from 'vitest';
import { blankSequence } from '../shared/models';
import { setBassStep, setBpm, toggleStep } from './sequence';

describe('sequencer editing', () => {
  it('toggles only the selected step without changing the previous state', () => {
    const state = blankSequence(); const next = toggleStep(state, 'clap', 15);
    expect(next.tracks.clap.steps[15]).toBe(true); expect(state.tracks.clap.steps[15]).toBe(false);
    expect(next.tracks.kick.steps.every(on => !on)).toBe(true);
    expect(toggleStep(next, 'clap', 15)).toEqual(state);
  });
  it('sets and removes bass notes without affecting drums', () => {
    const state = blankSequence(); const next = setBassStep(state, 4, 'G2');
    expect(next.bass.steps[4]).toBe('G2'); expect(next.tracks).toEqual(state.tracks); expect(state.bass.steps[4]).toBeNull();
    expect(setBassStep(next, 4, null)).toEqual(state);
  });
  it.each([-1, 16, 1.5, NaN])('rejects invalid step %s', step => {
    expect(() => toggleStep(blankSequence(), 'kick', step)).toThrow(); expect(() => setBassStep(blankSequence(), step, 'C2')).toThrow();
  });
  it('bounds tempo and rejects non-finite edits', () => {
    expect(setBpm(blankSequence(), 59).bpm).toBe(60); expect(setBpm(blankSequence(), 181).bpm).toBe(180);
    expect(setBpm(blankSequence(), 120.6).bpm).toBe(121); expect(() => setBpm(blankSequence(), NaN)).toThrow();
  });
});
