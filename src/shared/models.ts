import { TRACK_LABELS } from './labels';

export const TRACKS = ['kick', 'clap', 'closedHat', 'openHat'] as const;
export type TrackId = typeof TRACKS[number];
export const NOTES = ['C2', 'D2', 'Eb2', 'F2', 'G2', 'Ab2', 'Bb2', 'C3'] as const;
export type BassNote = typeof NOTES[number];
export interface DrumTrack { steps: boolean[]; muted: boolean; volume: number }
export interface SequencerState {
  bpm: number;
  tracks: Record<TrackId, DrumTrack>;
  bass: { steps: (BassNote | null)[]; muted: boolean; volume: number; waveform: 'sine' | 'triangle' | 'sawtooth' };
}
export interface Project { version: 1; id: string; name: string; createdAt: string; updatedAt: string; sequence: SequencerState }
export interface Progress { version: 1; completed: number[] }
export interface Settings { masterVolume: number }
export interface Library { projects: Project[]; progress: Progress; settings: Settings; draft: SequencerState | null }
export interface DesktopAPI {
  load: () => Promise<Library>;
  saveProject: (project: Project) => Promise<Project>;
  renameProject: (id: string, name: string) => Promise<Project>;
  deleteProject: (id: string) => Promise<void>;
  saveProgress: (progress: Progress) => Promise<void>;
  saveSettings: (settings: Settings) => Promise<void>;
  saveDraft: (sequence: SequencerState) => Promise<void>;
}
export function blankSequence(): SequencerState {
  return {
    bpm: 120,
    tracks: Object.fromEntries(TRACKS.map(id => [id, { steps: Array<boolean>(16).fill(false), muted: false, volume: id === 'kick' ? -5 : -12 }])) as Record<TrackId, DrumTrack>,
    bass: { steps: Array<BassNote | null>(16).fill(null), muted: false, volume: -14, waveform: 'triangle' },
  };
}
export function cloneSequence(sequence: SequencerState): SequencerState { return structuredClone(sequence); }
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const bounded = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
function requireValid(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
export function parseSequence(value: unknown): SequencerState {
  requireValid(object(value), '音序数据无效。');
  requireValid(bounded(value.bpm, 60, 180), '速度必须在 60 到 180 BPM 之间。');
  requireValid(object(value.tracks), '鼓轨数据无效。');
  const tracks = {} as Record<TrackId, DrumTrack>;
  for (const id of TRACKS) {
    const track = value.tracks[id];
    requireValid(object(track) && Array.isArray(track.steps) && track.steps.length === 16 && track.steps.every(step => typeof step === 'boolean') && typeof track.muted === 'boolean' && bounded(track.volume, -36, 0), `${TRACK_LABELS[id]}轨道数据无效。`);
    tracks[id] = { steps: [...track.steps], muted: track.muted, volume: track.volume };
  }
  const bass = value.bass;
  requireValid(object(bass) && Array.isArray(bass.steps) && bass.steps.length === 16 && bass.steps.every(note => note === null || NOTES.some(n => n === note)) && typeof bass.muted === 'boolean' && bounded(bass.volume, -36, 0) && ['sine', 'triangle', 'sawtooth'].includes(String(bass.waveform)), '贝斯轨道数据无效。');
  return { bpm: value.bpm, tracks, bass: { steps: [...bass.steps], muted: bass.muted, volume: bass.volume, waveform: bass.waveform as SequencerState['bass']['waveform'] } };
}
export function parseName(value: unknown): string {
  requireValid(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 80, '名称必须包含 1 到 80 个字符。');
  return value.trim();
}
export function parseId(value: unknown): string {
  requireValid(typeof value === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(value), '项目标识无效。');
  return value;
}
export function parseProject(value: unknown): Project {
  requireValid(object(value) && value.version === 1, '不支持此项目版本。');
  requireValid(typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt)) && typeof value.updatedAt === 'string' && Number.isFinite(Date.parse(value.updatedAt)), '项目日期无效。');
  return { version: 1, id: parseId(value.id), name: parseName(value.name), createdAt: value.createdAt, updatedAt: value.updatedAt, sequence: parseSequence(value.sequence) };
}
export function parseProgress(value: unknown): Progress {
  requireValid(object(value) && value.version === 1 && Array.isArray(value.completed) && value.completed.every(id => Number.isInteger(id) && id >= 1 && id <= 5), '学习进度数据无效。');
  const completed = [...new Set<number>(value.completed)].sort((a, b) => a - b);
  requireValid(completed.every((id, index) => id === index + 1), '课程必须按顺序完成。');
  return { version: 1, completed };
}
export function parseSettings(value: unknown): Settings {
  requireValid(object(value) && bounded(value.masterVolume, -36, 0), '主音量数据无效。');
  return { masterVolume: value.masterVolume };
}
export function emptyLibrary(): Library { return { projects: [], progress: { version: 1, completed: [] }, settings: { masterVolume: -6 }, draft: null }; }
export function parseLibrary(value: unknown): Library {
  requireValid(object(value) && Array.isArray(value.projects) && value.projects.length <= 1000, '项目资料库数据无效。');
  const projects = value.projects.map(parseProject);
  requireValid(new Set(projects.map(p => p.id)).size === projects.length, '存在重复的项目标识。');
  return { projects, progress: parseProgress(value.progress), settings: parseSettings(value.settings), draft: value.draft === null ? null : parseSequence(value.draft) };
}
