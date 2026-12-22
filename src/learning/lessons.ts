import { blankSequence, cloneSequence, TRACKS, type SequencerState, type TrackId } from '../shared/models';
import { TRACK_LABELS } from '../shared/labels';

export interface Lesson { id: number; title: string; subtitle: string; concept: string; challenge: string; tip: string; minutes: number }
export const lessons: Lesson[] = [
  { id: 1, title: '找到你的节拍', subtitle: '脉搏与速度（BPM）', minutes: 4, concept: '节拍就像音乐的脉搏，是你跟着跺脚的稳定律动。BPM 表示每分钟的拍数：100 BPM 就是一分钟有 100 拍。这里的网格是一小节，共四拍，每拍分成四步，一共 16 步。', challenge: '将速度设为 100 BPM，只在第 1、5、9、13 步放置底鼓。播放并聆听你的稳定节拍，然后检查挑战。', tip: '较亮的列标记每一拍的起点。四个间隔相同的底鼓就能形成稳定的节拍。' },
  { id: 2, title: '打好节奏基础', subtitle: '四拍底鼓', minutes: 4, concept: '浩室（House）音乐常在每一拍上放一个底鼓：一、二、三、四。这就是“四拍底鼓”。加快速度可以提升能量，而不必改变节奏排列。', challenge: '以 120 BPM 制作只有底鼓的四拍节奏：在第 1、5、9、13 步放置底鼓，不要添加其他击打。', tip: '相邻两个底鼓之间留出三个空步。其他鼓轨保持为空。' },
  { id: 3, title: '加入反拍重音', subtitle: '第二、四拍的拍手声', minutes: 5, concept: '反拍重音强调第二拍和第四拍。在这两拍加入拍手声，节奏就像在对话：“咚、啪、咚、啪”。', challenge: '保持 120 BPM 和四拍底鼓，只在第 5、13 步加入拍手声。踩镲轨保持为空。', tip: '第二拍从第 5 步开始，第四拍从第 13 步开始。底鼓和拍手声可以同时响起。' },
  { id: 4, title: '在两拍之间跳动', subtitle: '后半拍踩镲', minutes: 5, concept: '后半拍位于两拍之间。把闭合踩镲放在后半拍，节奏会更有弹跳感。试着数“一、和、二、和、三、和、四、和”，踩镲就落在每个“和”上。', challenge: '保持 120 BPM 的底鼓与拍手节奏，只在第 3、7、11、15 步加入闭合踩镲。开放踩镲轨保持为空。', tip: '后半拍在每个底鼓之后两步的位置，而不是紧接着的下一步。' },
  { id: 5, title: '你的第一段浩室循环', subtitle: '完整的鼓组律动', minutes: 6, concept: '开放踩镲的声音比闭合踩镲延续得更久。交替使用两者，可以让节奏更灵动。调整音量，让底鼓稳稳支撑律动，不要被踩镲盖住。', challenge: '速度设为 120 BPM。底鼓放在第 1、5、9、13 步，拍手放在第 5、13 步，闭合踩镲放在第 3、11 步，开放踩镲放在第 7、15 步。两种踩镲的音量都要低于底鼓。也可以自由加入贝斯！', tip: '将第 7、15 步的闭合踩镲换成开放踩镲，再用每条轨道的音量为底鼓留出空间。' },
];
const patterns: Record<number, Partial<Record<TrackId, number[]>>> = {
  1: { kick: [0, 4, 8, 12] },
  2: { kick: [0, 4, 8, 12] },
  3: { kick: [0, 4, 8, 12], clap: [4, 12] },
  4: { kick: [0, 4, 8, 12], clap: [4, 12], closedHat: [2, 6, 10, 14] },
  5: { kick: [0, 4, 8, 12], clap: [4, 12], closedHat: [2, 10], openHat: [6, 14] },
};
export function exampleFor(id: number): SequencerState {
  const sequence = blankSequence();
  sequence.bpm = id === 1 ? 100 : 120;
  for (const track of TRACKS) sequence.tracks[track].steps = Array.from({ length: 16 }, (_, i) => (patterns[id]?.[track] ?? []).includes(i));
  return sequence;
}
export function starterFor(id: number): SequencerState { return id <= 2 ? blankSequence() : cloneSequence(exampleFor(id - 1)); }
export interface Evaluation { passed: boolean; messages: string[] }
export function evaluateLesson(id: number, sequence: SequencerState): Evaluation {
  if (!patterns[id]) return { passed: false, messages: ['这节课程不存在。'] };
  const messages: string[] = [];
  const bpm = id === 1 ? 100 : 120;
  if (sequence.bpm !== bpm) messages.push(`请将速度设为 ${bpm} BPM，当前为 ${sequence.bpm} BPM。`);
  for (const track of TRACKS) {
    const expected = patterns[id]?.[track] ?? [];
    const actual = sequence.tracks[track];
    const missing = expected.filter(i => !actual.steps[i]);
    const extra = actual.steps.flatMap((on, i) => on && !expected.includes(i) ? [i + 1] : []);
    if (missing.length) messages.push(`${TRACK_LABELS[track]}：请添加第 ${missing.map(i => i + 1).join('、')} 步。`);
    if (extra.length) messages.push(`${TRACK_LABELS[track]}：请移除第 ${extra.join('、')} 步。`);
    if (expected.length && actual.muted) messages.push(`请取消${TRACK_LABELS[track]}的静音，让它能被听见。`);
  }
  if (id < 5 && sequence.bass.steps.some(note => note !== null)) messages.push('本次挑战只使用鼓组，请清空贝斯音符。');
  if (id === 5 && (sequence.tracks.closedHat.volume >= sequence.tracks.kick.volume || sequence.tracks.openHat.volume >= sequence.tracks.kick.volume)) messages.push('请将两种踩镲的音量都调到低于底鼓，让律动更均衡。');
  return { passed: messages.length === 0, messages: messages.length ? messages : ['做到了！你的击打位置和速度完全符合本节课的目标。'] };
}
