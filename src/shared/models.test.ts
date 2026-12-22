import { describe, expect, it } from 'vitest';
import { blankSequence, emptyLibrary, parseLibrary, parseProgress, parseProject, parseSequence, type Project } from './models';

const project = (): Project => ({ version: 1, id: 'test-project', name: 'My first loop', createdAt: '2026-01-01T12:00:00Z', updatedAt: '2026-01-01T12:00:00Z', sequence: blankSequence() });
describe('project serialization and validation', () => {
  it.each(['My first loop', '我的第一段循环'])('round-trips project name %s and every musical property without losing notes', name => {
    const original = project(); original.name = name; original.sequence.tracks.kick.steps[0] = true; original.sequence.bass.steps[7] = 'Eb2'; original.sequence.bass.waveform = 'sawtooth'; original.sequence.tracks.clap.muted = true;
    expect(parseProject(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });
  it.each([
    { version: 2 }, { id: '../outside' }, { name: '   ' }, { name: 'a'.repeat(81) }, { createdAt: 'bad date' },
  ])('rejects invalid project metadata %j', fields => expect(() => parseProject({ ...project(), ...fields })).toThrow());
  it('rejects truncated grids, non-finite tempo, unknown notes and out-of-range levels', () => {
    const state = blankSequence(); state.tracks.kick.steps.pop(); expect(() => parseSequence(state)).toThrow('底鼓');
    expect(() => parseSequence({ ...blankSequence(), bpm: Infinity })).toThrow('BPM');
    const wrongNote = blankSequence(); expect(() => parseSequence({ ...wrongNote, bass: { ...wrongNote.bass, steps: Array(16).fill('X9') } })).toThrow('贝斯');
    const loud = blankSequence(); loud.tracks.clap.volume = 10; expect(() => parseSequence(loud)).toThrow('拍手');
  });
  it('isolates parsed objects and strips extra input properties', () => {
    const original = project(); const parsed = parseProject({ ...original, unwanted: 'data' });
    parsed.sequence.tracks.kick.steps[0] = true;
    expect(original.sequence.tracks.kick.steps[0]).toBe(false); expect(parsed).not.toHaveProperty('unwanted');
  });
  it('enforces sequential unlocks and deduplicates progress', () => {
    expect(parseProgress({ version: 1, completed: [2, 1, 1] })).toEqual({ version: 1, completed: [1, 2] });
    expect(() => parseProgress({ version: 1, completed: [1, 3] })).toThrow('顺序');
    expect(() => parseProgress({ version: 1, completed: [0] })).toThrow();
  });
  it('rejects duplicate IDs rather than silently dropping a project', () => {
    expect(() => parseLibrary({ ...emptyLibrary(), projects: [project(), project()] })).toThrow('重复');
  });
});
