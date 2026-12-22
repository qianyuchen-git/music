import { create } from 'zustand';
import { audio } from '../audio/engine';
import { exampleFor, starterFor, evaluateLesson, type Evaluation } from '../learning/lessons';
import { blankSequence, cloneSequence, type Library, type Project, type SequencerState } from '../shared/models';

export type Page = 'learn' | 'playground' | 'projects' | 'settings';
interface LabState {
  ready: boolean; error: string | null; notice: string | null; library: Library | null;
  page: Page; lesson: number | null; sequence: SequencerState; playground: SequencerState;
  projectId: string | null; projectName: string; dirty: boolean;
  playing: boolean; example: boolean; playhead: number; listened: boolean; practiced: boolean;
  feedback: Evaluation | null; saving: boolean;
  initialize: () => Promise<void>; navigate: (page: Page) => void; openLesson: (id: number) => void;
  edit: (sequence: SequencerState) => void; togglePlay: () => Promise<void>; listen: () => Promise<void>; stop: () => void;
  checkLesson: () => Promise<void>; toPlayground: () => void;
  save: (name?: string) => Promise<void>; openProject: (project: Project) => void;
  rename: (id: string, name: string) => Promise<void>; remove: (id: string) => Promise<void>;
  setVolume: (volume: number) => Promise<void>; dismiss: () => void;
}
const message = (error: unknown) => error instanceof Error ? error.message : String(error);
export const useLab = create<LabState>((set, get) => ({
  ready: false, error: null, notice: null, library: null, page: 'learn', lesson: null,
  sequence: blankSequence(), playground: blankSequence(), projectId: null, projectName: '未命名循环', dirty: false,
  playing: false, example: false, playhead: -1, listened: false, practiced: false, feedback: null, saving: false,
  initialize: async () => {
    try {
      if (!window.lab) throw new Error('请启动电子音乐实验室桌面应用，不要在浏览器中打开。');
      const library = await window.lab.load();
      audio.setMasterVolume(library.settings.masterVolume);
      set({ library, ready: true, playground: library.draft ?? blankSequence(), sequence: library.draft ?? blankSequence() });
    } catch (error) { set({ error: message(error) }); }
  },
  navigate: page => {
    get().stop();
    const state = get();
    set({ page, lesson: null, feedback: null, sequence: page === 'playground' ? state.playground : state.sequence });
  },
  openLesson: id => {
    const library = get().library;
    if (!library || id < 1 || id > 5 || (id > 1 && !library.progress.completed.includes(id - 1))) return;
    get().stop();
    set({ page: 'learn', lesson: id, sequence: starterFor(id), listened: false, practiced: false, feedback: null });
  },
  edit: sequence => {
    if (get().example) get().stop();
    audio.update(sequence);
    set({ sequence, feedback: null, practiced: false, ...(get().page === 'playground' ? { playground: sequence, dirty: true } : {}) });
    if (get().page === 'playground') void window.lab.saveDraft(sequence).catch(error => set({ error: `草稿保存失败：${message(error)}` }));
  },
  togglePlay: async () => {
    if (get().playing) { get().stop(); return; }
    set({ playing: true, example: false });
    try { await audio.start(get().sequence, playhead => set({ playhead }), () => set({ practiced: true })); }
    catch (error) { audio.stop(); set({ playing: false, error: message(error) }); }
  },
  listen: async () => {
    get().stop(); const id = get().lesson; if (id === null) return;
    set({ playing: true, example: true });
    try { await audio.start(exampleFor(id), playhead => set({ playhead }), () => { set({ listened: true }); get().stop(); }); }
    catch (error) { audio.stop(); set({ playing: false, example: false, error: message(error) }); }
  },
  stop: () => { audio.stop(); set({ playing: false, example: false, playhead: -1 }); },
  checkLesson: async () => {
    const { lesson, sequence, library, listened, practiced } = get();
    if (lesson === null || !library) return;
    if (!listened || !practiced) { set({ feedback: { passed: false, messages: [!listened ? '请先完整听完示范。' : '请先播放自己的循环，听完一小节再检查。'] } }); return; }
    const feedback = evaluateLesson(lesson, sequence);
    set({ feedback });
    if (feedback.passed) {
      const progress = { version: 1 as const, completed: [...new Set([...library.progress.completed, lesson])].sort((a, b) => a - b) };
      try { await window.lab.saveProgress(progress); set({ library: { ...get().library!, progress } }); }
      catch (error) { set({ error: `学习进度保存失败：${message(error)}`, feedback: { passed: false, messages: ['你的节奏是正确的，但进度尚未保存。请再次点击“检查挑战”。'] } }); }
    }
  },
  toPlayground: () => {
    const sequence = cloneSequence(get().sequence); get().stop();
    set({ page: 'playground', lesson: null, sequence, playground: sequence, projectId: null, projectName: '未命名循环', dirty: true, feedback: null });
    void window.lab.saveDraft(sequence).catch(error => set({ error: message(error) }));
  },
  save: async name => {
    if (get().saving) return;
    const { playground, projectId, projectName, library } = get(); if (!library) return;
    set({ saving: true });
    const timestamp = new Date().toISOString();
    try {
      const project = await window.lab.saveProject({ version: 1, id: projectId ?? crypto.randomUUID(), name: name ?? projectName, createdAt: library.projects.find(p => p.id === projectId)?.createdAt ?? timestamp, updatedAt: timestamp, sequence: cloneSequence(playground) });
      const current = get().library!;
      set({ library: { ...current, projects: [...current.projects.filter(p => p.id !== project.id), project] }, projectId: project.id, projectName: project.name, dirty: JSON.stringify(get().playground) !== JSON.stringify(project.sequence), notice: '项目已保存在本机。' });
    } catch (error) { set({ error: message(error) }); }
    finally { set({ saving: false }); }
  },
  openProject: project => {
    get().stop(); const sequence = cloneSequence(project.sequence);
    set({ page: 'playground', lesson: null, sequence, playground: sequence, projectId: project.id, projectName: project.name, dirty: false, feedback: null });
    void window.lab.saveDraft(sequence).catch(error => set({ error: message(error) }));
  },
  rename: async (id, name) => {
    try {
      const project = await window.lab.renameProject(id, name);
      set({ library: { ...get().library!, projects: get().library!.projects.map(p => p.id === id ? project : p) }, ...(get().projectId === id ? { projectName: project.name } : {}), notice: '项目已重命名。' });
    } catch (error) { set({ error: message(error) }); }
  },
  remove: async id => {
    try {
      await window.lab.deleteProject(id);
      set({ library: { ...get().library!, projects: get().library!.projects.filter(p => p.id !== id) }, ...(get().projectId === id ? { projectId: null, dirty: true, projectName: '未命名循环' } : {}), notice: '项目已删除，当前草稿仍然保留。' });
    } catch (error) { set({ error: message(error) }); }
  },
  setVolume: async masterVolume => {
    try { await window.lab.saveSettings({ masterVolume }); audio.setMasterVolume(masterVolume); set({ library: { ...get().library!, settings: { masterVolume } } }); }
    catch (error) { set({ error: message(error) }); }
  },
  dismiss: () => set({ error: null, notice: null }),
}));
