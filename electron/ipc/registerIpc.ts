import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { exportNoteToMarkdown, exportNoteToPdf } from '../exportService';
import {
  connectGoogleCalendar,
  createGCalEvent,
  deleteGCalEvent,
  disconnectGoogleCalendar,
  type GCalEventInput,
  getGCalStatus,
  listGCalCalendars,
  listGCalEvents,
  saveGCalCredentials,
  updateGCalEvent,
} from '../gcalService';
import { searchVaultNotes } from '../searchService';
import {
  createVaultFolder,
  deleteVaultPath,
  getVaultInfo,
  readDirTree,
  readGraphIndex,
  readVaultFile,
  readVaultOrder,
  renameVaultPath,
  saveVaultAsset,
  setVaultPath,
  writeVaultFile,
} from './vaultService';

export function registerIpcHandlers(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle('vault:getCurrent', () => {
    return getVaultInfo();
  });

  ipcMain.handle('vault:selectFolder', async () => {
    const win = getMainWindow();
    const dialogOptions: Electron.OpenDialogOptions = {
      title: 'Pilih Folder Vault Nobsidian',
      buttonLabel: 'Pilih Vault',
      properties: ['openDirectory', 'createDirectory'],
    };

    const result = win
      ? await dialog.showOpenDialog(win, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions);

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return setVaultPath(result.filePaths[0]);
  });

  ipcMain.handle('vault:readDirTree', async () => {
    return readDirTree();
  });

  ipcMain.handle('vault:readVaultOrder', async () => {
    return readVaultOrder();
  });

  ipcMain.handle('vault:readFile', async (_event, relPath: string) => {
    return readVaultFile(relPath);
  });

  ipcMain.handle('vault:writeFile', async (_event, relPath: string, content: string) => {
    return writeVaultFile(relPath, content);
  });

  ipcMain.handle('vault:createFolder', async (_event, relPath: string) => {
    return createVaultFolder(relPath);
  });

  ipcMain.handle(
    'vault:renamePath',
    async (_event, oldRelPath: string, newRelPath: string) => {
      return renameVaultPath(oldRelPath, newRelPath);
    },
  );

  ipcMain.handle('vault:deletePath', async (_event, relPath: string) => {
    return deleteVaultPath(relPath);
  });

  ipcMain.handle(
    'vault:saveAsset',
    async (_event, fileName: string, data: Uint8Array | string) => {
      return saveVaultAsset(fileName, data);
    },
  );

  ipcMain.handle('vault:readGraphIndex', async () => {
    return readGraphIndex();
  });

  ipcMain.handle(
    'vault:searchNotes',
    async (
      _event,
      query: string,
      options?: { caseSensitive?: boolean },
    ) => {
      return searchVaultNotes(query, options);
    },
  );

  ipcMain.handle(
    'export:notePdf',
    async (_event, relPath: string, rawNoteJson?: string) => {
      return exportNoteToPdf(getMainWindow(), relPath, rawNoteJson);
    },
  );

  ipcMain.handle(
    'export:noteMarkdown',
    async (_event, relPath: string, rawNoteJson?: string) => {
      return exportNoteToMarkdown(getMainWindow(), relPath, rawNoteJson);
    },
  );

  ipcMain.handle('app:showItemInFolder', (_event, targetPath: string) => {
    if (typeof targetPath === 'string' && targetPath.trim()) {
      shell.showItemInFolder(targetPath);
    }
  });

  ipcMain.handle('app:openExternal', async (_event, url: string) => {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Hanya URL HTTP/HTTPS yang dapat dibuka.');
    }
    await shell.openExternal(url);
  });

  // Google Calendar OAuth & Events IPC
  ipcMain.handle('gcal:getStatus', () => {
    return getGCalStatus();
  });

  ipcMain.handle(
    'gcal:saveCredentials',
    (
      _event,
      input: { clientId: string; clientSecret?: string; selectedCalendarId?: string },
    ) => {
      return saveGCalCredentials(input);
    },
  );

  ipcMain.handle('gcal:connect', async () => {
    return connectGoogleCalendar();
  });

  ipcMain.handle('gcal:disconnect', () => {
    return disconnectGoogleCalendar();
  });

  ipcMain.handle('gcal:listCalendars', async () => {
    return listGCalCalendars();
  });

  ipcMain.handle(
    'gcal:listEvents',
    async (_event, params: { timeMin: string; timeMax: string; calendarId?: string }) => {
      return listGCalEvents(params);
    },
  );

  ipcMain.handle('gcal:createEvent', async (_event, input: GCalEventInput) => {
    return createGCalEvent(input);
  });

  ipcMain.handle(
    'gcal:updateEvent',
    async (_event, input: GCalEventInput & { eventId: string }) => {
      return updateGCalEvent(input);
    },
  );

  ipcMain.handle(
    'gcal:deleteEvent',
    async (_event, params: { eventId: string; calendarId?: string }) => {
      return deleteGCalEvent(params);
    },
  );
}
