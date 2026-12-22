# Electronic Music Lab

## 简体中文版

**电子音乐实验室**现已使用简体中文：导航、五节“节奏与律动”课程、
鼓组与贝斯编辑器、挑战反馈、项目管理、设置、原生菜单和应用错误提示均已汉化。
按 Alt 可以展开平时隐藏的中文原生菜单。
音符名称（如 C2、Eb2）、BPM 和 dB 保留标准记法。
安装向导配置为简体中文，英文产品标识保持不变，以兼容原有数据。

### 发给另一台 Windows 电脑

- 免安装试玩：发送 `release\Electronic-Music-Lab-1.0.0-x64-zh-CN-Portable.exe`，
  对方直接运行即可。
- 正式安装：发送 `release\Electronic-Music-Lab-1.0.0-x64-zh-CN-Setup.exe`。
- 适用于 Windows 10/11 x64；无需 Node.js、源码或联网。
- 带 `zh-CN` 的文件是中文版；旧的无此后缀的文件仍是之前的英文版。
- 应用标识和本地存储格式未改变，同一 Windows 用户的已有项目、草稿、设置和
  学习进度继续保留，旧项目名称不会自动改写。
- 跨电脑迁移作品：先关闭应用，备份并复制 `%APPDATA%\electronic-music-lab`
  到另一台电脑同一位置。便携版的数据也保存在用户目录，不在可执行文件旁边。
- 安装包尚未签名，Windows 可能显示安全提示。安装向导、快捷方式、卸载及
  便携启动包装程序仍需人工验收；实际声音信号测试不等于扬声器听感验收。

### 第一次使用

1. 在“学习”中点击“开始第一节课”，再点击“聆听示范”。
2. 将速度设为 **100 BPM**，在底鼓的第 **1、5、9、13** 步放置击打。
3. 点击播放，听完完整一小节，点击“检查挑战”。
4. 完成五课，或随时进入“创作乐园”，添加贝斯音符并点击“保存项目”。
5. 重新打开应用后草稿自动恢复；在“我的项目”中打开命名项目继续编辑。

开发及验证命令见下文。中文项目名称的保存、重命名和重启恢复由真实 Electron
桌面冒烟测试覆盖；单元测试也验证原有英文名称与中文名称的序列化兼容性。

A real Windows desktop learning studio built with Electron, React, TypeScript,
Vite, Tone.js and Zustand. The installed application runs from bundled files,
not a website, browser tab or hosted service.

## Start developing

Use Windows 10/11 x64 and Node.js 22.18 or newer (Node 22 LTS recommended).
The first dependency install and release build need internet access to download
tools. Using the installed app does not.

```powershell
npm ci
npm run dev
```

This starts Vite on `127.0.0.1:5173` and opens the Electron desktop window.
Renderer changes hot-reload; restart the command after changing Electron main,
preload or IPC code. Opening Vite directly in a browser intentionally cannot
access the local library. `.npmrc` uses legacy peer resolution because npm 10's
resolver failed on this workspace's package feed; direct dependencies are
explicitly declared and validated by TypeScript and tests.

## Your first minute

1. Start your first lesson in **学习** and click **聆听示范**.
2. Read the short concept, set BPM to **100**, and enable 底鼓 steps **1, 5, 9, 13**.
3. Play your loop for a full bar, then **检查挑战**.
4. Continue through five 节奏与律动 lessons, or open **创作乐园** any time.
5. Add bass notes with the dropdowns, balance the track volumes, and **保存项目**.
6. Reopen the app: the latest Playground draft restores automatically. Open a
   named saved loop from **我的项目** to continue that project.

The lessons cover pulse/BPM, four-on-the-floor kicks, backbeat claps, offbeat
closed hats, and a complete house groove with alternating closed/open hats.
Completion requires a whole example, a played practice bar, and the correct
actual tempo/pattern/mutes. Feedback names missing or extra steps. Lesson five
also checks that hats are quieter than the kick. Bass is optional in that lesson.

## Commands

```powershell
npm run typecheck
npm test
npm run build
npm run test:desktop
npm run dist:win
```

- `build`: typechecks and compiles both Electron processes and the renderer.
- `test`: focused unit tests for lesson evaluation, JSON validation, immutable
  sequencer edits and concurrent/atomic disk persistence.
- `test:desktop`: builds and launches actual Electron using Playwright, not a
  browser approximation. Its renderer runs with network access disabled. It uses an isolated temporary `userData` directory,
  completes five lessons, checks real drum/bass Web Audio signals and muted silence, edits drum/bass
  notes, saves/renames/deletes projects, cancels a deletion, restarts to check
  persistence (including a draft edited immediately before closing), checks isolation,
  and exercises minimum window size/Ctrl+S.
  Screenshots are written to `test-results`. Needs an interactive desktop and
  functioning Windows default audio output. It does not require a downloaded
  Playwright browser.
- `dist:win`: creates an x64 **NSIS installer** and **portable executable**.
- `pack:win`: produces only the unpacked Windows application.

Release outputs:

```text
release\Electronic-Music-Lab-1.0.0-x64-zh-CN-Setup.exe
release\Electronic-Music-Lab-1.0.0-x64-zh-CN-Portable.exe
release\win-unpacked\Electronic Music Lab.exe
```

To run the same smoke test against the packaged application rather than the
development Electron runtime:

```powershell
$env:EML_EXECUTABLE = "$PWD\release\win-unpacked\Electronic Music Lab.exe"
node scripts\desktop-smoke.mjs
Remove-Item Env:\EML_EXECUTABLE
```

`EML_TEST_USER_DATA` is reserved for isolated automated test profiles. Do not set
it for ordinary use. The smoke script sets it automatically and removes only
the exact temporary directory it created.

## Windows installer verification

### Verified in this workspace

- Windows host: `10.0.26300`, x64; Electron `43.9.2`.
- Typecheck and production build passed; **34 unit tests passed**.
- Electron development-server launch passed.
- Final packaged `win-unpacked` executable passed the full desktop smoke test
  with renderer networking disabled, real drum/bass signal checks, muted silence,
  all five lessons, project CRUD, three launches, draft/progress restoration,
  context isolation, minimum window size and Ctrl+S.
- The Chinese build additionally checks document language/title, native menu
  labels, Chinese project save/rename/restart persistence and the Settings page.
  One packaged run timed out waiting for a full practice bar in lesson three;
  an unchanged rerun passed the entire test. No audio logic or timeout threshold
  was changed to bypass that failure.
- NSIS Setup and portable executables were generated successfully. Signature
  inspection confirmed both are **unsigned**.
- The final dependency audit could not complete: the configured feed rejected
  its audit request, and the public registry's TLS connection failed. An earlier
  audit exposed an old Electron runtime; it was upgraded to `43.9.2`. A clean
  full dependency audit is **not claimed**; rerun it before public release.

The install wizard, shortcut creation, uninstaller and portable wrapper have
not been exercised manually. The packaged-app test is not a claim that these
installer-specific workflows have been tested.

Builds are unsigned until a release owner provides a signing certificate through
electron-builder's standard signing environment variables. Windows SmartScreen
may warn about an unsigned executable. Do not publish as a signed/trusted release
without signing and completing the following checks.

On a real Windows 10/11 x64 machine:

1. Run the Setup executable; verify the per-user install, directory selection,
   Start Menu entry and desktop shortcut. Launch from the shortcut.
2. Hear the first example within a minute. Check your default Windows output
   device if needed; begin at low headphone volume.
3. Complete all five lessons. Verify locked lessons unlock only after success.
4. Make a drum-and-bass loop, save and rename it, cancel a deletion, then close
   and reopen the app. Verify notes, tempo, mutes, volumes and progress persist.
5. Disconnect the network and repeat playback/project editing.
6. Resize to 900 x 680 and maximize. Check sequencer horizontal scrolling and
   keyboard controls. Space works outside focused buttons/inputs; focused controls
   retain their standard keyboard behavior.
7. Test the portable executable separately. It requires no installer but still
   saves data in the same Windows user profile, not next to the executable.
8. Uninstall. User music data is deliberately retained. Check reinstall restores it.

The automated desktop test verifies signal generation, not the physical loudness
or quality of speakers. Installer wizard/shortcut/SmartScreen/uninstall behavior
and physical-device listening need manual verification. Do not infer those checks
from a successful packaging command or unpacked-app test. ARM64 builds are not
configured or tested in this MVP.

## Architecture

```text
electron\main.ts             BrowserWindow, sender-checked IPC, navigation policy
electron\preload.ts          Narrow typed contextBridge; no raw IPC or filesystem
electron\storage.ts          Serialized read/modify/write, atomic temporary rename
src\shared\models.ts        Versioned JSON models and runtime validation
src\learning\lessons.ts     Original concepts, examples, starters, measurable checks
src\audio\engine.ts         One Tone transport, synthesized drums/bass, timed draw events
src\state\sequence.ts       Immutable musical edits, bounds checking
src\state\store.ts          Zustand workflow, project/progress/draft persistence
src\ui\                    Shared sequencer, course, projects, dialogs, settings
scripts\                    Electron build, original icon generation, desktop smoke
```

The renderer has `contextIsolation: true`, `nodeIntegration: false`, and a
sandboxed preload. IPC exposes only seven application-specific operations;
main validates all incoming musical/project data and rejects requests outside
the main frame. New windows and unapproved navigations are blocked. Permissions
are denied because no microphone, camera or external device access is needed.
The CSP allows local assets and Tone's generated blob timing worker; it does
not permit remote scripts or arbitrary evaluation. Development allows only the
local Vite websocket. There are no network APIs in the app.

Audio scheduling never depends on React render cadence. A singleton owns the
Tone Transport repeat event, advances sixteenth-note steps, snapshots edits, and
uses Tone Draw for an audio-aligned playhead. Stop clears its schedule and releases
voices; generation checks invalidate late start/draw callbacks. Lessons and the
Playground use exactly the same engine. A master limiter reduces clipping.

All drum sounds are generated with membrane/noise synthesis and filters; bass
uses sine, triangle or sawtooth synthesis. No third-party recordings or sample
downloads are required. Visual artwork and the waveform app icon are generated
specifically for this app. Library dependencies keep their respective licenses
(for example Tone.js/React/Zustand use MIT); Electron includes its runtime notices.
No proprietary software artwork or sound packs are copied.

## Local data and recovery

`library.json` lives in Electron's `app.getPath('userData')`, normally
`%APPDATA%\electronic-music-lab` on Windows. It contains versioned projects,
progress, master volume and the latest Playground draft. IDs never become file
paths. Name length, step counts, note choices, finite numeric ranges and sequential
lesson progress are validated at the IPC/disk boundary.

Edits to the Playground save its draft immediately through queued IPC writes.
**保存项目** makes or updates a named snapshot. In-progress lesson exercises
are not autosaved; completed lesson progress is. A reopened autosaved draft is
separate from a named project until that project is explicitly opened. Opening
another project or starting a new loop asks before replacing a dirty draft.
Deleting a saved project requires confirmation and preserves the open draft.

Writes serialize concurrent changes and replace the JSON only after the complete
new file is written. Normal window closure waits for the queued writes to finish.
Read/parse/validation errors are visible, logged by main, and
do not overwrite an unreadable library. For recovery, close the app, copy the
userData directory somewhere safe, and inspect `library.json`. A `.tmp` file may
remain after interrupted writing; keep it when investigating. No automatic
silent reset or cloud recovery is performed. This is atomic application-level
storage, not a guarantee against hardware failure or sudden power loss; back up
important projects.

## Keyboard controls

| Shortcut | Action |
| --- | --- |
| Space | Play/stop in lesson or Playground, outside focused controls |
| Ctrl+S | Save the current Playground project |
| Ctrl+1 / 2 / 3 / 4 | 学习 / 创作乐园 / 我的项目 / 设置 |
| Escape | Stop audio; dismiss an open dialog |

## Scope

This is an offline, one-bar learning MVP, not a full DAW. No cloud, accounts,
subscriptions, AI, recording, audio export, song arrangement, MIDI input, swing,
undo history or additional courses are included. Windows package code signing is
not configured. Development-tool dependency audit results can vary by registry;
inspect `npm audit` before publishing and do not apply destructive major-version
audit fixes without rerunning desktop and packaging tests.
