import { contextBridge, ipcRenderer } from 'electron';

const nobsiApi = {
  getCurrentVault: () => ipcRenderer.invoke('vault:getCurrent'),
  selectVaultFolder: () => ipcRenderer.invoke('vault:selectFolder'),
  readDirTree: () => ipcRenderer.invoke('vault:readDirTree'),
  readVaultOrder: () => ipcRenderer.invoke('vault:readVaultOrder'),
  readFile: (relPath: string) => ipcRenderer.invoke('vault:readFile', relPath),
  writeFile: (relPath: string, content: string) =>
    ipcRenderer.invoke('vault:writeFile', relPath, content),
  createFolder: (relPath: string) => ipcRenderer.invoke('vault:createFolder', relPath),
  renamePath: (oldRelPath: string, newRelPath: string) =>
    ipcRenderer.invoke('vault:renamePath', oldRelPath, newRelPath),
  deletePath: (relPath: string) => ipcRenderer.invoke('vault:deletePath', relPath),
  trashFile: (relPath: string) => ipcRenderer.invoke('vault:trashFile', relPath),
  saveAsset: (fileName: string, data: Uint8Array | string) =>
    ipcRenderer.invoke('vault:saveAsset', fileName, data),
  readGraphIndex: () => ipcRenderer.invoke('vault:readGraphIndex'),
  searchVault: (query: string, options?: { caseSensitive?: boolean }) =>
    ipcRenderer.invoke('vault:searchNotes', query, options),
  exportNotePdf: (relPath: string, rawNoteJson?: string) =>
    ipcRenderer.invoke('export:notePdf', relPath, rawNoteJson),
  exportNoteMarkdown: (relPath: string, rawNoteJson?: string) =>
    ipcRenderer.invoke('export:noteMarkdown', relPath, rawNoteJson),
  showItemInFolder: (filePath: string) =>
    ipcRenderer.invoke('app:showItemInFolder', filePath),
  getBacklinks: (relPath: string) =>
    ipcRenderer.invoke('vault:getBacklinks', relPath),
  getTagIndex: () => ipcRenderer.invoke('vault:getTagIndex'),
  notify: (title: string, body: string) =>
    ipcRenderer.invoke('app:notify', title, body),
  getLanguage: () => ipcRenderer.invoke('app:getLanguage'),
  setLanguage: (lang: 'id' | 'en') => ipcRenderer.invoke('app:setLanguage', lang),
  onLanguageChanged: (cb: (lang: 'id' | 'en') => void) => {
    const listener = (_event: Electron.IpcRendererEvent, lang: 'id' | 'en') =>
      cb(lang);
    ipcRenderer.on('app:languageChanged', listener);
    return () => ipcRenderer.removeListener('app:languageChanged', listener);
  },
  quickCapture: {
    save: (payload: { text: string; target: 'daily' | 'inbox' }) =>
      ipcRenderer.invoke('quickCapture:save', payload),
    close: () => ipcRenderer.invoke('quickCapture:close'),
    open: () => ipcRenderer.invoke('quickCapture:open'),
  },
  onNoteExternallyUpdated: (cb: (payload: { relPath: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { relPath: string }) =>
      cb(payload);
    ipcRenderer.on('vault:noteExternallyUpdated', listener);
    return () => ipcRenderer.removeListener('vault:noteExternallyUpdated', listener);
  },
  snippets: {
    list: () => ipcRenderer.invoke('snippets:list'),
    toggle: (name: string, enabled: boolean) =>
      ipcRenderer.invoke('snippets:toggle', name, enabled),
    openFolder: () => ipcRenderer.invoke('snippets:openFolder'),
    onChanged: (cb: () => void) => {
      const listener = () => cb();
      ipcRenderer.on('snippets:changed', listener);
      return () => ipcRenderer.removeListener('snippets:changed', listener);
    },
  },
  openExternal: (url: string) => ipcRenderer.invoke('app:openExternal', url),
  gcal: {
    getStatus: () => ipcRenderer.invoke('gcal:getStatus'),
    saveCredentials: (input: {
      clientId: string;
      clientSecret?: string;
      selectedCalendarId?: string;
    }) => ipcRenderer.invoke('gcal:saveCredentials', input),
    connect: () => ipcRenderer.invoke('gcal:connect'),
    disconnect: () => ipcRenderer.invoke('gcal:disconnect'),
    listCalendars: () => ipcRenderer.invoke('gcal:listCalendars'),
    listEvents: (params: { timeMin: string; timeMax: string; calendarId?: string }) =>
      ipcRenderer.invoke('gcal:listEvents', params),
    createEvent: (input: unknown) => ipcRenderer.invoke('gcal:createEvent', input),
    updateEvent: (input: unknown) => ipcRenderer.invoke('gcal:updateEvent', input),
    deleteEvent: (params: { eventId: string; calendarId?: string }) =>
      ipcRenderer.invoke('gcal:deleteEvent', params),
  },
};

contextBridge.exposeInMainWorld('nobsidian', nobsiApi);
