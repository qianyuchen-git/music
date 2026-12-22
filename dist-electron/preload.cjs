"use strict";

// electron/preload.ts
var import_electron = require("electron");
var api = {
  load: () => import_electron.ipcRenderer.invoke("lab:load"),
  saveProject: (project) => import_electron.ipcRenderer.invoke("lab:save-project", project),
  renameProject: (id, name) => import_electron.ipcRenderer.invoke("lab:rename-project", id, name),
  deleteProject: (id) => import_electron.ipcRenderer.invoke("lab:delete-project", id),
  saveProgress: (progress) => import_electron.ipcRenderer.invoke("lab:save-progress", progress),
  saveSettings: (settings) => import_electron.ipcRenderer.invoke("lab:save-settings", settings),
  saveDraft: (sequence) => import_electron.ipcRenderer.invoke("lab:save-draft", sequence)
};
import_electron.contextBridge.exposeInMainWorld("lab", api);
