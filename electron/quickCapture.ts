import fs from 'node:fs';
import path from 'node:path';
import type { JSONContent } from '@tiptap/react';
import { app, BrowserWindow, globalShortcut, screen } from 'electron';
import { createDailyNoteDocument, createEmptyNote, getLocalDateString, parseNoteJson } from '../src/lib/noteUtils';
import { extractTagsFromContent } from '../src/lib/tagUtils';
import type { NoteDocument } from '../src/types/note';
import type { QuickCapturePayload, QuickCaptureResult } from '../src/types/vault';
import { getVaultInfo, readVaultFile, writeVaultFile } from './ipc/vaultService';

let quickCaptureWin: BrowserWindow | null = null;

function createQuickCaptureWindow(): BrowserWindow {
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const { workArea } = display;

  const width = 540;
  const height = 290;
  const x = Math.round(workArea.x + (workArea.width - width) / 2);
  const y = Math.round(workArea.y + Math.max(48, workArea.height * 0.14));

  const iconCandidate = path.join(__dirname, '../build/icon.png');
  const win = new BrowserWindow({
    width,
    height,
    x,
    y,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#191919',
    ...(fs.existsSync(iconCandidate) ? { icon: iconCandidate } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devServerUrl = !app.isPackaged ? process.env.VITE_DEV_SERVER_URL : undefined;
  if (devServerUrl) {
    const url = new URL(devServerUrl);
    url.hash = '/quick-capture';
    void win.loadURL(url.toString());
  } else {
    void win.loadFile(path.join(__dirname, '../dist/index.html'), {
      hash: '/quick-capture',
    });
  }

  win.on('blur', () => {
    if (win.isVisible()) {
      win.hide();
    }
  });

  win.on('closed', () => {
    if (quickCaptureWin === win) {
      quickCaptureWin = null;
    }
  });

  return win;
}

export function showQuickCaptureWindow(): void {
  if (!quickCaptureWin || quickCaptureWin.isDestroyed()) {
    quickCaptureWin = createQuickCaptureWindow();
    quickCaptureWin.once('ready-to-show', () => {
      if (quickCaptureWin && !quickCaptureWin.isDestroyed()) {
        quickCaptureWin.show();
        quickCaptureWin.focus();
      }
    });
    return;
  }

  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const { workArea } = display;
  const [width] = quickCaptureWin.getSize();
  const x = Math.round(workArea.x + (workArea.width - width) / 2);
  const y = Math.round(workArea.y + Math.max(48, workArea.height * 0.14));
  quickCaptureWin.setPosition(x, y);
  quickCaptureWin.show();
  quickCaptureWin.focus();
}

export function hideQuickCaptureWindow(): void {
  if (quickCaptureWin && !quickCaptureWin.isDestroyed() && quickCaptureWin.isVisible()) {
    quickCaptureWin.hide();
  }
}

export function toggleQuickCaptureWindow(): void {
  if (quickCaptureWin && !quickCaptureWin.isDestroyed() && quickCaptureWin.isVisible()) {
    quickCaptureWin.hide();
    return;
  }
  showQuickCaptureWindow();
}

export function destroyQuickCaptureWindow(): void {
  if (quickCaptureWin && !quickCaptureWin.isDestroyed()) {
    quickCaptureWin.destroy();
  }
  quickCaptureWin = null;
}

export function registerQuickCaptureShortcut(): void {
  try {
    const ok = globalShortcut.register('CommandOrControl+Shift+Space', () => {
      toggleQuickCaptureWindow();
    });
    if (!ok) {
      console.warn(
        '[quickCapture] Shortcut CommandOrControl+Shift+Space is already registered by another app.',
      );
    }
  } catch (err) {
    console.warn('[quickCapture] Failed to register global shortcut:', err);
  }
}

function formatLocalTimeStamp(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export async function saveQuickCaptureEntry(
  payload: QuickCapturePayload,
  getMainWindow: () => BrowserWindow | null,
): Promise<QuickCaptureResult> {
  const vault = getVaultInfo();
  if (!vault) {
    throw new Error('Tidak ada Vault aktif yang dipilih.');
  }

  const cleanText = (payload.text || '').trim();
  if (!cleanText) {
    throw new Error('Teks Quick Capture masih kosong.');
  }

  const today = getLocalDateString();
  const relPath =
    payload.target === 'inbox'
      ? 'Inbox.note.json'
      : `Daily Notes/${today}.note.json`;

  let doc: NoteDocument;
  try {
    const raw = await readVaultFile(relPath);
    const fallbackTitle =
      payload.target === 'inbox' ? 'Inbox' : `Daily Note — ${today}`;
    doc = parseNoteJson(raw, fallbackTitle);
  } catch {
    doc =
      payload.target === 'inbox'
        ? createEmptyNote('Inbox')
        : createDailyNoteDocument(today);
  }

  const timePrefix = `[${formatLocalTimeStamp()}] `;
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l, idx) => idx === 0 || l.length > 0);

  const appendedNodes: JSONContent[] = lines.map((line, idx) => ({
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: idx === 0 ? `${timePrefix}${line}` : line,
      },
    ],
  }));

  const existingContent = Array.isArray(doc.content?.content)
    ? [...doc.content.content]
    : [];

  // Replace trailing empty placeholder paragraph if document only had one blank line
  if (
    existingContent.length === 1 &&
    existingContent[0].type === 'paragraph' &&
    (!existingContent[0].content || existingContent[0].content.length === 0)
  ) {
    existingContent.pop();
  }

  const nextContent: JSONContent = {
    type: 'doc',
    content: [...existingContent, ...appendedNodes],
  };

  const nextTags = extractTagsFromContent(nextContent);
  const mergedTags = Array.from(
    new Set([...(doc.meta.tags || []), ...nextTags]),
  ).sort((a, b) => a.localeCompare(b));

  const updatedDoc: NoteDocument = {
    ...doc,
    meta: {
      ...doc.meta,
      tags: mergedTags,
      updatedAt: new Date().toISOString(),
    },
    tags: mergedTags,
    content: nextContent,
  };

  await writeVaultFile(relPath, JSON.stringify(updatedDoc, null, 2));

  hideQuickCaptureWindow();

  const mainWin = getMainWindow();
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('vault:noteExternallyUpdated', { relPath });
  }

  return { relPath };
}
