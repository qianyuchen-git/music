import { cloneSequence, type BassNote, type SequencerState, type TrackId } from '../shared/models';

export function toggleStep(sequence: SequencerState, track: TrackId, step: number): SequencerState {
  if (!Number.isInteger(step) || step < 0 || step >= 16) throw new Error('步索引必须是 0 到 15 之间的整数。');
  const next = cloneSequence(sequence); next.tracks[track].steps[step] = !next.tracks[track].steps[step]; return next;
}
export function setBassStep(sequence: SequencerState, step: number, note: BassNote | null): SequencerState {
  if (!Number.isInteger(step) || step < 0 || step >= 16) throw new Error('步索引必须是 0 到 15 之间的整数。');
  const next = cloneSequence(sequence); next.bass.steps[step] = note; return next;
}
export function setBpm(sequence: SequencerState, bpm: number): SequencerState {
  if (!Number.isFinite(bpm)) throw new Error('BPM 必须是有效数字。');
  return { ...sequence, bpm: Math.max(60, Math.min(180, Math.round(bpm))) };
}
