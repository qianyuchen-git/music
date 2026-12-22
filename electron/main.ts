import { app, BrowserWindow, dialog, ipcMain, Menu } from 'electron';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LocalStorage } from './storage';
import { parseId, parseName, parseProgress, parseProject, parseSequence, parseSettings } from '../src/shared/models';

const directory = dirname(fileURLToPath(import.meta.url));
const dev = !app.isPackaged && process.argv.includes('--dev');
// A smoke run gets its own temporary library and cannot touch the user's work.
if (process.env.EML_TEST_USER_DATA) app.setPath('userData', process.env.EML_TEST_USER_DATA);
const primaryInstance = app.requestSingleInstanceLock();
if (!primaryInstance) app.quit();
let window: BrowserWindow | null = null;
let storage: LocalStorage;
function registerIPC() {
  const handlers: Record<string, (input: unknown, extra: unknown) => unknown> = {
    'lab:load': () => storage.load(),
    'lab:save-project': input => {
      const project = parseProject(input);
      return storage.update(library => {
        const index = library.projects.findIndex(p => p.id === project.id);
        const saved = { ...project, createdAt: index < 0 ? project.createdAt : library.projects[index]!.createdAt, updatedAt: new Date().toISOString() };
        if (index < 0) library.projects.push(saved); else library.projects[index] = saved;
        return saved;
      });
    },
    'lab:rename-project': (input, extra) => {
      const id = parseId(input); const name = parseName(extra);
      return storage.update(library => {
        const project = library.projects.find(p => p.id === id);
        if (!project) throw new Error('未找到项目。');
        project.name = name; project.updatedAt = new Date().toISOString(); return project;
      });
    },
    'lab:delete-project': input => {
      const id = parseId(input);
      return storage.update(library => {
        const index = library.projects.findIndex(p => p.id === id);
        if (index < 0) throw new Error('未找到项目。');
        library.projects.splice(index, 1);
      });
    },
    'lab:save-progress': input => { const progress = parseProgress(input); return storage.update(library => { library.progress = progress; }); },
    'lab:save-settings': input => { const settings = parseSettings(input); return storage.update(library => { library.settings = settings; }); },
    'lab:save-draft': input => { const sequence = parseSequence(input); return storage.update(library => { library.draft = sequence; }); },
  };
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, async (event, input: unknown, extra: unknown) => {
      if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) throw new Error('未经授权的进程通信请求。');
      try { return await handler(input, extra); }
      catch (error) { console.error(`[${channel}]`, error); throw error; }
    });
  }
}
async function createWindow() {
  window = new BrowserWindow({
    width: 1380, height: 900, minWidth: 900, minHeight: 680,
    title: '电子音乐实验室 · Electronic Music Lab', backgroundColor: '#101116', autoHideMenuBar: true,
    icon: join(directory, '..', 'build', 'icon.png'),
    webPreferences: { preload: join(directory, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    const allowed = dev ? url === 'http://127.0.0.1:5173/' : url === pathToFileURL(join(directory, '..', 'dist', 'index.html')).href;
    if (!allowed) event.preventDefault();
  });
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  const closingWindow = window;
  let writesFlushed = false;
  let closing = false;
  closingWindow.on('close', event => {
    if (writesFlushed) return;
    event.preventDefault();
    if (closing) return;
    closing = true;
    void storage.flush().then(() => { writesFlushed = true; closingWindow.close(); });
  });
  window.on('closed', () => { window = null; });
  if (dev) await window.loadURL('http://127.0.0.1:5173');
  else await window.loadFile(join(directory, '..', 'dist', 'index.html'));
}
app.on('second-instance', () => { if (window?.isMinimized()) window.restore(); window?.focus(); });
if (primaryInstance) app.whenReady().then(async () => {
  storage = new LocalStorage(app.getPath('userData'));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '文件', submenu: [{ role: 'close', label: '关闭窗口' }, { role: 'quit', label: '退出' }] },
    { label: '编辑', submenu: [
      { role: 'undo', label: '撤销' }, { role: 'redo', label: '重做' }, { type: 'separator' },
      { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' },
      { role: 'delete', label: '删除' }, { role: 'selectAll', label: '全选' },
    ] },
    { label: '视图', submenu: [
      { role: 'reload', label: '重新加载' }, { role: 'forceReload', label: '强制重新加载' },
      { role: 'toggleDevTools', label: '开发者工具' }, { type: 'separator' },
      { role: 'resetZoom', label: '实际大小' }, { role: 'zoomIn', label: '放大' }, { role: 'zoomOut', label: '缩小' },
      { role: 'togglefullscreen', label: '切换全屏' },
    ] },
    { label: '窗口', submenu: [{ role: 'minimize', label: '最小化' }, { role: 'zoom', label: '最大化 / 还原' }] },
  ]));
  registerIPC(); await createWindow();
}).catch(error => { console.error(error); dialog.showErrorBox('电子音乐实验室启动失败', String(error)); app.quit(); });
app.on('window-all-closed', () => app.quit());
