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
  saveAsset: (fileName: string, data: Uint8Array | string) =>
    ipcRenderer.invoke('vault:saveAsset', fileName, data),
  readGraphIndex: () => ipcRenderer.invoke('vault:readGraphIndex'),
  openExternal: (url: string) => ipcRenderer.invoke('app:openExternal', url),
};

contextBridge.exposeInMainWorld('nobsidian', nobsiApi);
