import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopAPI } from '../src/shared/models';

const api: DesktopAPI = {
  load: () => ipcRenderer.invoke('lab:load'),
  saveProject: project => ipcRenderer.invoke('lab:save-project', project),
  renameProject: (id, name) => ipcRenderer.invoke('lab:rename-project', id, name),
  deleteProject: id => ipcRenderer.invoke('lab:delete-project', id),
  saveProgress: progress => ipcRenderer.invoke('lab:save-progress', progress),
  saveSettings: settings => ipcRenderer.invoke('lab:save-settings', settings),
  saveDraft: sequence => ipcRenderer.invoke('lab:save-draft', sequence),
};
contextBridge.exposeInMainWorld('lab', api);
