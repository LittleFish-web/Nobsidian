import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, globalShortcut, shell } from 'electron';
import { registerIpcHandlers } from './ipc/registerIpc';
import { initializeVaultFromSettings } from './ipc/vaultService';
import { registerVaultScheme, setupVaultProtocol } from './protocol/vaultProtocol';
import {
  destroyQuickCaptureWindow,
  registerQuickCaptureShortcut,
} from './quickCapture';
import { stopSnippetsWatcher, watchSnippetsFolder } from './snippetService';

// Must be called before app.whenReady()
registerVaultScheme();

let mainWindow: BrowserWindow | null = null;

function createMainWindow(): BrowserWindow {
  const iconCandidate = path.join(__dirname, '../build/icon.png');
  const win = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: 'Nobsidian',
    backgroundColor: '#191919',
    autoHideMenuBar: true,
    ...(fs.existsSync(iconCandidate) ? { icon: iconCandidate } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // Open external links clicked inside renderer in default OS browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devServerUrl = !app.isPackaged ? process.env.VITE_DEV_SERVER_URL : undefined;
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  win.on('closed', () => {
    mainWindow = null;
  });

  return win;
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.nobsidian.app');
  }
  setupVaultProtocol();
  initializeVaultFromSettings();
  registerIpcHandlers(() => mainWindow);

  mainWindow = createMainWindow();
  registerQuickCaptureShortcut();
  watchSnippetsFolder(() => mainWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  stopSnippetsWatcher();
  destroyQuickCaptureWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
