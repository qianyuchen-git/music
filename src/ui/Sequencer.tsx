import { exampleFor } from '../learning/lessons';
import { NOTES, TRACKS, type BassNote, type TrackId } from '../shared/models';
import { setBassStep, setBpm, toggleStep } from '../state/sequence';
import { useLab } from '../state/store';
import { TRACK_LABELS as names } from '../shared/labels';

export function Sequencer({ bass = true }: { bass?: boolean }) {
  const { sequence: working, playing, example, lesson, playhead, edit, togglePlay, stop } = useLab();
  const sequence = example && lesson !== null ? exampleFor(lesson) : working;
  function mix(track: TrackId, change: { muted?: boolean; volume?: number }) {
    edit({ ...working, tracks: { ...working.tracks, [track]: { ...working.tracks[track], ...change } } });
  }
  return <section className="panel sequencer" aria-label="音乐步进音序器">
    <div className="studio-toolbar">
      <div><span className="eyebrow">16 步音序器</span><h2>{example ? '示范节奏' : '创造你的声音'}</h2></div>
      <div className="transport">
        <label className="tempo">速度 BPM <input aria-label="速度 BPM" type="number" min="60" max="180" value={sequence.bpm} disabled={example} onChange={e => { if (e.target.value !== '') edit(setBpm(working, Number(e.target.value))); }} /></label>
        <button className={playing ? 'button stop' : 'button primary'} onClick={() => { if (example) stop(); else void togglePlay(); }} aria-label={playing ? '停止播放' : '播放循环'}>{playing ? '■ 停止' : '▶ 播放'}</button>
      </div>
    </div>
    <div className="sequencer-scroll">
      <div className="grid-heading"><span>鼓机</span><span>一小节 / 四拍</span><span>音量</span></div>
      <div className="step-row numbers"><div className="track-label">步数</div><div className="steps">{Array.from({ length: 16 }, (_, i) => <span key={i} className={`${i % 4 === 0 ? 'beat' : ''} ${playhead === i ? 'current-number' : ''}`}>{i + 1}</span>)}</div><div className="mix-label">dB</div></div>
      {TRACKS.map((track, index) => <div className={`step-row track-${track} ${sequence.tracks[track].muted ? 'muted' : ''}`} key={track}>
        <div className="track-label"><span className="track-dot" /><span>{names[track]}<small>{['深沉 / 饱满', '清脆 / 明亮', '紧凑 / 利落', '通透 / 延音'][index]}</small></span><button className="mute" aria-label={`${names[track]}静音`} title="切换静音" aria-pressed={sequence.tracks[track].muted} disabled={example} onClick={() => mix(track, { muted: !working.tracks[track].muted })}>静</button></div>
        <div className="steps">{sequence.tracks[track].steps.map((on, i) => <button key={i} aria-label={`${names[track]}第 ${i + 1} 步`} aria-pressed={on} disabled={example} className={`step ${on ? 'active' : ''} ${i % 4 === 0 ? 'downbeat' : ''} ${playhead === i ? 'playhead' : ''}`} onClick={() => edit(toggleStep(working, track, i))}><span /></button>)}</div>
        <div className="track-volume"><input aria-label={`${names[track]}音量`} type="range" min="-36" max="0" value={sequence.tracks[track].volume} disabled={example} onChange={e => mix(track, { volume: Number(e.target.value) })} /><output>{sequence.tracks[track].volume}</output></div>
      </div>)}
      <div className="beat-count"><span /><div>{['1', '2', '3', '4'].map(n => <span key={n}>第 {n} 拍</span>)}</div><span /></div>
      {bass && <div className="bass-editor">
        <div className="bass-heading"><div><span className="track-dot" /><strong>贝斯合成器</strong><span className="subtle">C 小调 · 每步一个音符</span></div><label>音色 <select aria-label="贝斯波形" value={working.bass.waveform} onChange={e => edit({ ...working, bass: { ...working.bass, waveform: e.target.value as 'sine' | 'triangle' | 'sawtooth' } })}><option value="triangle">三角波</option><option value="sine">正弦波</option><option value="sawtooth">锯齿波</option></select></label></div>
        <div className="step-row track-bass"><div className="track-label"><span>贝斯<small>低沉 / 温暖</small></span><button className="mute" aria-label="贝斯静音" title="切换静音" aria-pressed={working.bass.muted} onClick={() => edit({ ...working, bass: { ...working.bass, muted: !working.bass.muted } })}>静</button></div><div className="steps">{working.bass.steps.map((note, i) => <select key={i} aria-label={`贝斯第 ${i + 1} 步`} className={`bass-step ${note ? 'has-note' : ''} ${playhead === i ? 'playhead' : ''}`} value={note ?? ''} onChange={e => edit(setBassStep(working, i, (e.target.value || null) as BassNote | null))}><option value="">—</option>{NOTES.map(n => <option key={n} value={n}>{n}</option>)}</select>)}</div><div className="track-volume"><input aria-label="贝斯音量" type="range" min="-36" max="0" value={working.bass.volume} onChange={e => edit({ ...working, bass: { ...working.bass, volume: Number(e.target.value) } })} /><output>{working.bass.volume}</output></div></div>
      </div>}
    </div>
    <div className="sequencer-footer"><span><i className={`status-dot ${playing ? 'live' : ''}`} />{playing ? example ? '正在聆听示范' : '循环正在播放' : '随时可以开始'} · 本地声音合成</span><span>空格键：播放 / 停止</span></div>
  </section>;
}
