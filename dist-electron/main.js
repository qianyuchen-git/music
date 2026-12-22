// electron/main.ts
import { app, BrowserWindow, dialog, ipcMain, Menu } from "electron";
import { dirname, join as join2 } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// electron/storage.ts
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

// src/shared/labels.ts
var TRACK_LABELS = {
  kick: "\u5E95\u9F13",
  clap: "\u62CD\u624B",
  closedHat: "\u95ED\u5408\u8E29\u9572",
  openHat: "\u5F00\u653E\u8E29\u9572"
};

// src/shared/models.ts
var TRACKS = ["kick", "clap", "closedHat", "openHat"];
var NOTES = ["C2", "D2", "Eb2", "F2", "G2", "Ab2", "Bb2", "C3"];
var object = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var bounded = (value, min, max) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}
function parseSequence(value) {
  requireValid(object(value), "\u97F3\u5E8F\u6570\u636E\u65E0\u6548\u3002");
  requireValid(bounded(value.bpm, 60, 180), "\u901F\u5EA6\u5FC5\u987B\u5728 60 \u5230 180 BPM \u4E4B\u95F4\u3002");
  requireValid(object(value.tracks), "\u9F13\u8F68\u6570\u636E\u65E0\u6548\u3002");
  const tracks = {};
  for (const id of TRACKS) {
    const track = value.tracks[id];
    requireValid(object(track) && Array.isArray(track.steps) && track.steps.length === 16 && track.steps.every((step) => typeof step === "boolean") && typeof track.muted === "boolean" && bounded(track.volume, -36, 0), `${TRACK_LABELS[id]}\u8F68\u9053\u6570\u636E\u65E0\u6548\u3002`);
    tracks[id] = { steps: [...track.steps], muted: track.muted, volume: track.volume };
  }
  const bass = value.bass;
  requireValid(object(bass) && Array.isArray(bass.steps) && bass.steps.length === 16 && bass.steps.every((note) => note === null || NOTES.some((n) => n === note)) && typeof bass.muted === "boolean" && bounded(bass.volume, -36, 0) && ["sine", "triangle", "sawtooth"].includes(String(bass.waveform)), "\u8D1D\u65AF\u8F68\u9053\u6570\u636E\u65E0\u6548\u3002");
  return { bpm: value.bpm, tracks, bass: { steps: [...bass.steps], muted: bass.muted, volume: bass.volume, waveform: bass.waveform } };
}
function parseName(value) {
  requireValid(typeof value === "string" && value.trim().length > 0 && value.trim().length <= 80, "\u540D\u79F0\u5FC5\u987B\u5305\u542B 1 \u5230 80 \u4E2A\u5B57\u7B26\u3002");
  return value.trim();
}
function parseId(value) {
  requireValid(typeof value === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(value), "\u9879\u76EE\u6807\u8BC6\u65E0\u6548\u3002");
  return value;
}
function parseProject(value) {
  requireValid(object(value) && value.version === 1, "\u4E0D\u652F\u6301\u6B64\u9879\u76EE\u7248\u672C\u3002");
  requireValid(typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt)) && typeof value.updatedAt === "string" && Number.isFinite(Date.parse(value.updatedAt)), "\u9879\u76EE\u65E5\u671F\u65E0\u6548\u3002");
  return { version: 1, id: parseId(value.id), name: parseName(value.name), createdAt: value.createdAt, updatedAt: value.updatedAt, sequence: parseSequence(value.sequence) };
}
function parseProgress(value) {
  requireValid(object(value) && value.version === 1 && Array.isArray(value.completed) && value.completed.every((id) => Number.isInteger(id) && id >= 1 && id <= 5), "\u5B66\u4E60\u8FDB\u5EA6\u6570\u636E\u65E0\u6548\u3002");
  const completed = [...new Set(value.completed)].sort((a, b) => a - b);
  requireValid(completed.every((id, index) => id === index + 1), "\u8BFE\u7A0B\u5FC5\u987B\u6309\u987A\u5E8F\u5B8C\u6210\u3002");
  return { version: 1, completed };
}
function parseSettings(value) {
  requireValid(object(value) && bounded(value.masterVolume, -36, 0), "\u4E3B\u97F3\u91CF\u6570\u636E\u65E0\u6548\u3002");
  return { masterVolume: value.masterVolume };
}
function emptyLibrary() {
  return { projects: [], progress: { version: 1, completed: [] }, settings: { masterVolume: -6 }, draft: null };
}
function parseLibrary(value) {
  requireValid(object(value) && Array.isArray(value.projects) && value.projects.length <= 1e3, "\u9879\u76EE\u8D44\u6599\u5E93\u6570\u636E\u65E0\u6548\u3002");
  const projects = value.projects.map(parseProject);
  requireValid(new Set(projects.map((p) => p.id)).size === projects.length, "\u5B58\u5728\u91CD\u590D\u7684\u9879\u76EE\u6807\u8BC6\u3002");
  return { projects, progress: parseProgress(value.progress), settings: parseSettings(value.settings), draft: value.draft === null ? null : parseSequence(value.draft) };
}

// electron/storage.ts
var LocalStorage = class {
  constructor(directory2) {
    this.directory = directory2;
  }
  directory;
  queue = Promise.resolve();
  async flush() {
    await this.queue;
  }
  async load() {
    await this.queue;
    return this.read();
  }
  async read() {
    try {
      return parseLibrary(JSON.parse(await readFile(join(this.directory, "library.json"), "utf8")));
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") return emptyLibrary();
      throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u672C\u5730\u8D44\u6599\u5E93\uFF0C\u6587\u4EF6\u53EF\u80FD\u5DF2\u635F\u574F\u3002\u4F60\u7684\u6570\u636E\u672A\u88AB\u8986\u76D6\u3002", { cause: error });
    }
  }
  update(change) {
    const operation = this.queue.then(async () => {
      const library = await this.read();
      const result = change(library);
      const validated = parseLibrary(library);
      await mkdir(this.directory, { recursive: true });
      const file = join(this.directory, "library.json");
      await writeFile(`${file}.tmp`, JSON.stringify(validated, null, 2), "utf8");
      await rename(`${file}.tmp`, file);
      return result;
    });
    this.queue = operation.then(() => void 0, () => void 0);
    return operation;
  }
};

// electron/main.ts
var directory = dirname(fileURLToPath(import.meta.url));
var dev = !app.isPackaged && process.argv.includes("--dev");
if (process.env.EML_TEST_USER_DATA) app.setPath("userData", process.env.EML_TEST_USER_DATA);
var primaryInstance = app.requestSingleInstanceLock();
if (!primaryInstance) app.quit();
var window = null;
var storage;
function registerIPC() {
  const handlers = {
    "lab:load": () => storage.load(),
    "lab:save-project": (input) => {
      const project = parseProject(input);
      return storage.update((library) => {
        const index = library.projects.findIndex((p) => p.id === project.id);
        const saved = { ...project, createdAt: index < 0 ? project.createdAt : library.projects[index].createdAt, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
        if (index < 0) library.projects.push(saved);
        else library.projects[index] = saved;
        return saved;
      });
    },
    "lab:rename-project": (input, extra) => {
      const id = parseId(input);
      const name = parseName(extra);
      return storage.update((library) => {
        const project = library.projects.find((p) => p.id === id);
        if (!project) throw new Error("\u672A\u627E\u5230\u9879\u76EE\u3002");
        project.name = name;
        project.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        return project;
      });
    },
    "lab:delete-project": (input) => {
      const id = parseId(input);
      return storage.update((library) => {
        const index = library.projects.findIndex((p) => p.id === id);
        if (index < 0) throw new Error("\u672A\u627E\u5230\u9879\u76EE\u3002");
        library.projects.splice(index, 1);
      });
    },
    "lab:save-progress": (input) => {
      const progress = parseProgress(input);
      return storage.update((library) => {
        library.progress = progress;
      });
    },
    "lab:save-settings": (input) => {
      const settings = parseSettings(input);
      return storage.update((library) => {
        library.settings = settings;
      });
    },
    "lab:save-draft": (input) => {
      const sequence = parseSequence(input);
      return storage.update((library) => {
        library.draft = sequence;
      });
    }
  };
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, async (event, input, extra) => {
      if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) throw new Error("\u672A\u7ECF\u6388\u6743\u7684\u8FDB\u7A0B\u901A\u4FE1\u8BF7\u6C42\u3002");
      try {
        return await handler(input, extra);
      } catch (error) {
        console.error(`[${channel}]`, error);
        throw error;
      }
    });
  }
}
async function createWindow() {
  window = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 900,
    minHeight: 680,
    title: "\u7535\u5B50\u97F3\u4E50\u5B9E\u9A8C\u5BA4 \xB7 Electronic Music Lab",
    backgroundColor: "#101116",
    autoHideMenuBar: true,
    icon: join2(directory, "..", "build", "icon.png"),
    webPreferences: { preload: join2(directory, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    const allowed = dev ? url === "http://127.0.0.1:5173/" : url === pathToFileURL(join2(directory, "..", "dist", "index.html")).href;
    if (!allowed) event.preventDefault();
  });
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  const closingWindow = window;
  let writesFlushed = false;
  let closing = false;
  closingWindow.on("close", (event) => {
    if (writesFlushed) return;
    event.preventDefault();
    if (closing) return;
    closing = true;
    void storage.flush().then(() => {
      writesFlushed = true;
      closingWindow.close();
    });
  });
  window.on("closed", () => {
    window = null;
  });
  if (dev) await window.loadURL("http://127.0.0.1:5173");
  else await window.loadFile(join2(directory, "..", "dist", "index.html"));
}
app.on("second-instance", () => {
  if (window?.isMinimized()) window.restore();
  window?.focus();
});
if (primaryInstance) app.whenReady().then(async () => {
  storage = new LocalStorage(app.getPath("userData"));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "\u6587\u4EF6", submenu: [{ role: "close", label: "\u5173\u95ED\u7A97\u53E3" }, { role: "quit", label: "\u9000\u51FA" }] },
    { label: "\u7F16\u8F91", submenu: [
      { role: "undo", label: "\u64A4\u9500" },
      { role: "redo", label: "\u91CD\u505A" },
      { type: "separator" },
      { role: "cut", label: "\u526A\u5207" },
      { role: "copy", label: "\u590D\u5236" },
      { role: "paste", label: "\u7C98\u8D34" },
      { role: "delete", label: "\u5220\u9664" },
      { role: "selectAll", label: "\u5168\u9009" }
    ] },
    { label: "\u89C6\u56FE", submenu: [
      { role: "reload", label: "\u91CD\u65B0\u52A0\u8F7D" },
      { role: "forceReload", label: "\u5F3A\u5236\u91CD\u65B0\u52A0\u8F7D" },
      { role: "toggleDevTools", label: "\u5F00\u53D1\u8005\u5DE5\u5177" },
      { type: "separator" },
      { role: "resetZoom", label: "\u5B9E\u9645\u5927\u5C0F" },
      { role: "zoomIn", label: "\u653E\u5927" },
      { role: "zoomOut", label: "\u7F29\u5C0F" },
      { role: "togglefullscreen", label: "\u5207\u6362\u5168\u5C4F" }
    ] },
    { label: "\u7A97\u53E3", submenu: [{ role: "minimize", label: "\u6700\u5C0F\u5316" }, { role: "zoom", label: "\u6700\u5927\u5316 / \u8FD8\u539F" }] }
  ]));
  registerIPC();
  await createWindow();
}).catch((error) => {
  console.error(error);
  dialog.showErrorBox("\u7535\u5B50\u97F3\u4E50\u5B9E\u9A8C\u5BA4\u542F\u52A8\u5931\u8D25", String(error));
  app.quit();
});
app.on("window-all-closed", () => app.quit());
