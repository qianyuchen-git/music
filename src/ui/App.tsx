import { useEffect, useRef, useState, type ReactNode } from 'react';
import { audio } from '../audio/engine';
import { lessons } from '../learning/lessons';
import { blankSequence } from '../shared/models';
import { useLab, type Page } from '../state/store';
import { Sequencer } from './Sequencer';

const nav: { id: Page; icon: string; label: string }[] = [
  { id: 'learn', icon: '◈', label: '学习' }, { id: 'playground', icon: '▦', label: '创作乐园' },
  { id: 'projects', icon: '▤', label: '我的项目' }, { id: 'settings', icon: '⚙', label: '设置' },
];
interface ModalState { title: string; body: string; name?: string; destructive?: boolean; action: (name: string) => void | Promise<void> }
function Modal({ modal, close }: { modal: ModalState; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(modal.name ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="modal" onCancel={e => { if (busy) e.preventDefault(); else close(); }}><form onSubmit={async e => { e.preventDefault(); setBusy(true); try { await modal.action(name.trim()); close(); } finally { setBusy(false); } }}>
    <span className="eyebrow">你的本地音乐工作室</span><h2>{modal.title}</h2><p>{modal.body}</p>
    {modal.name !== undefined && <label>项目名称<input aria-label="项目名称" autoFocus required maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>}
    <div className="modal-actions"><button type="button" className="button secondary" disabled={busy} onClick={close}>取消</button><button className={`button ${modal.destructive ? 'danger' : 'primary'}`} disabled={busy || (modal.name !== undefined && !name.trim())}>{busy ? '处理中…' : modal.destructive ? '删除项目' : '确认'}</button></div>
  </form></dialog>;
}
function Header({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return <header className="page-header"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1></div><div>{children}</div></header>;
}
function Course() {
  const { library, openLesson, navigate } = useLab();
  const completed = library?.progress.completed ?? [];
  const next = Math.min(completed.length + 1, 5);
  return <>
    <Header eyebrow="每天练一点，创意多一点。" title="找到你的节拍"><span className="pill">✦ 已获得 {completed.length * 100} 经验值</span></Header>
    <section className="course-hero">
      <div><span className="eyebrow">迈出电子音乐创作的第一步</span><h2>少一点旁观，<br /><em>多一点创作。</em></h2><p>练练耳朵，找到律动，让空白网格变成打动你的音乐。</p><button className="button primary" onClick={() => openLesson(next)}>{completed.length === 5 ? '重温你的律动' : completed.length ? '继续学习' : '开始第一节课'} <span>↗</span></button><span className="hero-meta">无需基础 · 建议打开声音</span></div>
      <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="record"><div className="record-center">EML<br /><small>120 BPM</small></div></div><div className="mini-wave">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ height: `${14 + ((i * 17) % 53)}px` }} />)}</div><span className="art-label">制作你的第一段循环</span></div>
    </section>
    <div className="section-heading"><div><span className="eyebrow">课程 01</span><h2>节奏与律动</h2><p>五节小课，完成一段真正的浩室音乐循环。</p></div><div className="course-progress"><strong>已完成 {completed.length} / 5</strong><div className="progress-track"><div style={{ width: `${completed.length * 20}%` }} /></div></div></div>
    <div className="lesson-path">{lessons.map(lesson => {
      const done = completed.includes(lesson.id); const unlocked = lesson.id === 1 || completed.includes(lesson.id - 1); const current = lesson.id === next;
      return <button key={lesson.id} className={`lesson-card ${done ? 'done' : ''} ${current ? 'current' : ''} ${!unlocked ? 'locked' : ''}`} disabled={!unlocked} onClick={() => openLesson(lesson.id)} aria-label={`${lesson.id}. ${lesson.title}${!unlocked ? '，未解锁' : ''}`}><div className="lesson-card-top"><span className="lesson-node">{done ? '✓' : unlocked ? String(lesson.id).padStart(2, '0') : '⌑'}</span><span className="lesson-status">{done ? '已完成' : current ? '下一课' : '未解锁'}</span></div><h3>{lesson.title}</h3><p>{lesson.subtitle}</p><span className="lesson-duration">{lesson.minutes} 分钟 · 互动练习 <span>{unlocked ? '↗' : ''}</span></span></button>;
    })}</div>
    <div className="bottom-callout"><span className="callout-icon">▦</span><div><h3>让好奇心发出声音。</h3><p>暂时放下规则，创作乐园随时为你开放。</p></div><button className="button secondary" onClick={() => navigate('playground')}>打开创作乐园 ↗</button></div>
  </>;
}
function LessonView() {
  const { lesson: id, listened, practiced, feedback, playing, example, listen, stop, checkLesson, openLesson, navigate, toPlayground, library } = useLab();
  const lesson = lessons.find(l => l.id === id)!;
  const completed = library!.progress.completed.includes(lesson.id);
  return <>
    <button className="back-link" onClick={() => navigate('learn')}>← 节奏与律动</button>
    <Header eyebrow={`第 ${lesson.id} / 5 课 · ${lesson.subtitle}`} title={lesson.title}><span className="pill">{completed ? '✓ 已完成' : `${lesson.minutes} 分钟练习`}</span></Header>
    <div className="lesson-intro"><section className="panel concept"><span className="eyebrow">01 / 聆听与发现</span><h2>{lesson.subtitle}</h2><p>{lesson.concept}</p><button className="button secondary" onClick={() => { if (playing && example) stop(); else void listen(); }}>{playing && example ? '■ 停止示范' : listened ? '↻ 再听一次' : '▶ 聆听示范'}</button><span className="listen-status">{listened ? '✓ 已听完示范' : '完整一小节 · 欢迎使用耳机'}</span></section><section className="panel challenge"><span className="eyebrow">02 / 你的挑战</span><h2>亲手试一试。</h2><p>{lesson.challenge}</p><div className="tip"><strong>小提示</strong><span>{lesson.tip}</span></div></section></div>
    <Sequencer bass={lesson.id === 5 && !example} />
    <section className={`panel challenge-result ${feedback?.passed ? 'success' : ''}`}><div><span className="eyebrow">03 / 先听，再检查</span><h3>{feedback?.passed ? '太棒了，这是你的律动！' : '准备好检查你的作品了吗？'}</h3>{feedback ? <ul aria-live="polite">{feedback.messages.map(m => <li key={m}>{m}</li>)}</ul> : <p>{practiced ? '你的循环已播放完整一小节，可以检查节奏了。' : '先播放自己的循环，听完一小节。我们检查真实节奏，而不只是点击次数。'}</p>}</div><div className="result-actions"><button className="button primary" onClick={() => void checkLesson()}>检查挑战</button>{feedback?.passed && lesson.id < 5 && <button className="button secondary" onClick={() => openLesson(lesson.id + 1)}>下一课 →</button>}<button className="text-button" onClick={toPlayground}>在创作乐园继续 ↗</button></div></section>
  </>;
}
export function App() {
  const state = useLab();
  const [modal, setModal] = useState<ModalState | null>(null);
  const initialized = useRef(false);
  const save = () => {
    const current = useLab.getState();
    if (current.page !== 'playground') return;
    if (current.projectId) void current.save();
    else setModal({ title: '保存你的循环', body: '给这个灵感起个名字吧。它会保存在本机，等待你下次继续创作。', name: current.projectName, action: name => current.save(name) });
  };
  useEffect(() => {
    if (!initialized.current) { initialized.current = true; void useLab.getState().initialize(); }
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const editing = event.target instanceof HTMLElement && (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(event.target.tagName) || event.target.isContentEditable);
      const current = useLab.getState();
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && current.page === 'playground') { event.preventDefault(); save(); }
      else if (event.code === 'Space' && !editing && (current.page === 'playground' || current.lesson !== null)) { event.preventDefault(); if (current.example) current.stop(); else void current.togglePlay(); }
      else if (event.key === 'Escape') current.stop();
      else if (event.ctrlKey && /^[1-4]$/.test(event.key) && !editing) { event.preventDefault(); current.navigate(nav[Number(event.key) - 1]!.id); }
    };
    window.addEventListener('keydown', onKey);
    const onUnload = () => audio.dispose(); window.addEventListener('beforeunload', onUnload);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onUnload); };
  }, []);
  function replaceDraft(action: () => void) {
    if (state.dirty) setModal({ title: '替换当前草稿？', body: '当前草稿的修改尚未保存到项目。请先保存项目以保留一个命名副本。继续操作将替换此草稿。', action });
    else action();
  }
  return <div className="app-shell"><aside className="sidebar"><div className="brand"><div className="brand-mark"><i /><i /><i /><i /></div><div>电子音乐<small>实验室</small></div></div><div className="workspace-label">你的每日音乐工作室</div><nav aria-label="主导航">{nav.map(item => <button key={item.id} className={state.page === item.id ? 'selected' : ''} aria-current={state.page === item.id ? 'page' : undefined} onClick={() => state.navigate(item.id)}><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}{state.page === item.id && <i />}</button>)}</nav><div className="sidebar-bottom"><div className="daily-note"><span>✦</span><strong>小小进步，<br />大大声音。</strong><p>每天二十分钟的好奇心，可能变成你下一段最爱的循环。</p></div><div className="local-badge"><i className="status-dot live" /> 本地保存 · 离线可用 <small>v1.0 · 你的音乐，只属于你</small></div></div></aside>
    <div className="main-area"><div className="topbar"><span>工作区 <b>/ {nav.find(n => n.id === state.page)?.label}</b></span><span className="topbar-right"><i className="status-dot live" /> 不上云，只创作。</span></div><main>
      {(state.error || state.notice) && <div className={`notification ${state.error ? 'error' : ''}`} role={state.error ? 'alert' : 'status'}><span>{state.error ?? state.notice}</span><button aria-label="关闭通知" onClick={state.dismiss}>×</button></div>}
      {!state.ready ? <section className="panel loading"><h1>{state.error ? '音乐工作室加载失败' : '正在打开音乐工作室…'}</h1><p>{state.error ? '现有文件已保留。请解决上述错误后重试。' : '正在准备你的本地资料库。'}</p>{state.error && <button className="button primary" onClick={() => void state.initialize()}>重试</button>}</section> : <>
        {state.page === 'learn' && (state.lesson === null ? <Course /> : <LessonView />)}
        {state.page === 'playground' && <><Header eyebrow="这里没有标准答案" title="创作乐园"><button className="button secondary" onClick={() => replaceDraft(() => { state.edit(blankSequence()); useLab.setState({ projectId: null, projectName: '未命名循环' }); })}>新建循环</button><button className="button primary" disabled={state.saving} onClick={save}>{state.saving ? '正在保存…' : '保存项目'}</button></Header><div className="project-strip"><span className="project-icon">▤</span><strong>{state.projectName}</strong><span className="subtle">{state.dirty ? '已修改 · 草稿自动保存' : state.projectId ? '已保存的项目' : '已自动恢复本地草稿'}</span><span className="pill">鼓组 + 贝斯</span></div><Sequencer /><div className="playground-tips"><section className="panel"><span className="eyebrow">从稳定的节拍开始</span><h3>四个底鼓，就能迈出一大步。</h3><p>试试在第 1、5、9、13 步放底鼓，第 5、13 步放拍手声，再在底鼓之间加入踩镲。</p></section><section className="panel"><span className="eyebrow">为音乐补上低频</span><h3>让贝斯回应鼓组。</h3><p>在几个贝斯步中选择 C2、Eb2 或 G2，留出一些空隙。所有轨道都使用同一个时钟同步播放。</p></section></div></>}
        {state.page === 'projects' && <><Header eyebrow="值得再次打开的灵感" title="我的项目"><span className="pill">{state.library!.projects.length} 个本地项目</span></Header>{state.library!.projects.length === 0 ? <section className="panel empty-state"><div>▤</div><h2>下一个灵感，就在这里。</h2><p>在创作乐园制作一段循环并保存。无需账号，无需上传，专注创作。</p><button className="button primary" onClick={() => state.navigate('playground')}>制作一段循环 ↗</button></section> : <div className="project-grid">{[...state.library!.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(project => <article className="panel project-card" key={project.id}><div className="project-preview" aria-hidden="true">{project.sequence.tracks.kick.steps.map((on, i) => <i key={i} className={on ? 'on' : ''} />)}</div><h2>{project.name}</h2><p>{project.sequence.bpm} BPM · 鼓组与贝斯循环</p><small>修改于 {new Date(project.updatedAt).toLocaleString('zh-CN')}</small><div className="project-actions"><button className="button secondary" onClick={() => replaceDraft(() => state.openProject(project))}>打开</button><button className="text-button" onClick={() => setModal({ title: '重命名项目', body: '同一段循环，换个新名字。', name: project.name, action: name => state.rename(project.id, name) })}>重命名</button><button className="text-button delete" onClick={() => setModal({ title: `删除“${project.name}”？`, body: '这会从本机永久删除已保存的项目，无法撤销。当前打开的草稿不会被删除。', destructive: true, action: () => state.remove(project.id) })}>删除</button></div></article>)}</div>}</>}
        {state.page === 'settings' && <><Header eyebrow="打造顺手的音乐工作室" title="设置" /><section className="panel settings-panel"><h2>音频输出</h2><p>声音通过 Windows 默认播放设备输出。请从较低音量开始，使用耳机时尤其如此。</p><label className="master-label">主音量 <output>{state.library!.settings.masterVolume} dB</output><input aria-label="主音量" type="range" min="-36" max="0" value={state.library!.settings.masterVolume} onChange={e => void state.setVolume(Number(e.target.value))} /></label><div className="settings-divider" /><h2>键盘快捷键</h2><div className="shortcut"><span>播放 / 停止（未聚焦控件时）</span><kbd>空格</kbd></div><div className="shortcut"><span>保存创作乐园的项目</span><kbd>Ctrl + S</kbd></div><div className="shortcut"><span>切换页面</span><kbd>Ctrl + 1–4</kbd></div><div className="shortcut"><span>停止声音 / 关闭对话框</span><kbd>Esc</kbd></div><div className="settings-divider" /><h2>隐私，从设计开始</h2><p>项目、练习草稿、设置和学习进度保存在应用的 Windows 用户数据目录中。所有声音都在本机合成，无需采样下载、登录或网络服务。</p><span className="pill">电子音乐实验室 · 1.0.0</span></section></>}
      </>}
    </main><footer className="app-footer"><span>电子音乐实验室</span><span>学一点，做一点，听见自己的创意。</span></footer></div>{modal && <Modal modal={modal} close={() => setModal(null)} />}</div>;
}
