import { describe, expect, it } from 'vitest';
import { evaluateLesson, exampleFor, starterFor } from './lessons';

describe('measurable lesson evaluation', () => {
  it.each([1, 2, 3, 4, 5])('accepts the reference and rejects the unfinished starter for lesson %i', id => {
    expect(evaluateLesson(id, exampleFor(id)).passed).toBe(true);
    expect(evaluateLesson(id, starterFor(id)).passed).toBe(false);
  });
  it('reports exact missing and extra steps and tempo instead of click completion', () => {
    const state = exampleFor(1);
    state.bpm = 120; state.tracks.kick.steps[4] = false; state.tracks.kick.steps[5] = true;
    expect(evaluateLesson(1, state)).toEqual({ passed: false, messages: ['请将速度设为 100 BPM，当前为 120 BPM。', '底鼓：请添加第 5 步。', '底鼓：请移除第 6 步。'] });
  });
  it('requires audible tracks and no unexpected instruments', () => {
    const state = exampleFor(3);
    state.tracks.clap.muted = true; state.tracks.openHat.steps[0] = true; state.bass.steps[0] = 'C2';
    const result = evaluateLesson(3, state);
    expect(result.passed).toBe(false);
    expect(result.messages).toContain('请取消拍手的静音，让它能被听见。');
    expect(result.messages).toContain('开放踩镲：请移除第 1 步。');
    expect(result.messages).toContain('本次挑战只使用鼓组，请清空贝斯音符。');
  });
  it('requires balanced hats in the final lesson but permits creative bass', () => {
    const state = exampleFor(5); state.bass.steps[2] = 'Eb2';
    expect(evaluateLesson(5, state).passed).toBe(true);
    state.tracks.openHat.volume = state.tracks.kick.volume;
    expect(evaluateLesson(5, state).passed).toBe(false);
  });
  it('never awards an unknown lesson', () => expect(evaluateLesson(6, exampleFor(5)).passed).toBe(false));
});
