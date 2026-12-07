import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { type BrowserWindow, shell } from 'electron';
import type { CssSnippetItem } from '../src/types/vault';
import {
  getEnabledSnippetsForVault,
  setEnabledSnippetsForVault,
} from './ipc/settingsStore';
import { getVaultInfo, resolveSafePath } from './ipc/vaultService';

let activeWatcher: fs.FSWatcher | null = null;
let watchDebounceTimer: NodeJS.Timeout | null = null;

function getSnippetsDirSafe(): { vaultPath: string; dirAbs: string } | null {
  const vault = getVaultInfo();
  if (!vault) return null;
  const dirAbs = resolveSafePath('_snippets');
  return { vaultPath: vault.path, dirAbs };
}

export async function listSnippets(): Promise<CssSnippetItem[]> {
  const ctx = getSnippetsDirSafe();
  if (!ctx) return [];

  if (!fs.existsSync(ctx.dirAbs)) {
    return [];
  }

  const enabledSet = new Set(getEnabledSnippetsForVault(ctx.vaultPath));
  const entries = await fsp.readdir(ctx.dirAbs, { withFileTypes: true });
  const items: CssSnippetItem[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.css')) continue;
    try {
      const css = await fsp.readFile(path.join(ctx.dirAbs, entry.name), 'utf-8');
      items.push({
        name: entry.name,
        enabled: enabledSet.has(entry.name),
        css,
      });
    } catch {
      // Skip unreadable snippet file
    }
  }

  items.sort((a, b) => a.name.localeCompare(b.name));
  return items;
}

export async function toggleSnippet(
  name: string,
  enabled: boolean,
): Promise<CssSnippetItem[]> {
  const ctx = getSnippetsDirSafe();
  if (!ctx) return [];

  const current = new Set(getEnabledSnippetsForVault(ctx.vaultPath));
  if (enabled) {
    current.add(name);
  } else {
    current.delete(name);
  }
  setEnabledSnippetsForVault(ctx.vaultPath, Array.from(current));
  return listSnippets();
}

export async function openSnippetsFolder(
  getMainWindow: () => BrowserWindow | null,
): Promise<void> {
  const ctx = getSnippetsDirSafe();
  if (!ctx) {
    throw new Error('Tidak ada Vault aktif yang dipilih.');
  }
  await fsp.mkdir(ctx.dirAbs, { recursive: true });
  watchSnippetsFolder(getMainWindow);
  await shell.openPath(ctx.dirAbs);
}

export function stopSnippetsWatcher(): void {
  if (watchDebounceTimer) {
    clearTimeout(watchDebounceTimer);
    watchDebounceTimer = null;
  }
  if (activeWatcher) {
    activeWatcher.close();
    activeWatcher = null;
  }
}

export function watchSnippetsFolder(
  getMainWindow: () => BrowserWindow | null,
): void {
  stopSnippetsWatcher();
  const ctx = getSnippetsDirSafe();
  if (!ctx) return;

  if (!fs.existsSync(ctx.dirAbs)) {
    return;
  }

  try {
    activeWatcher = fs.watch(ctx.dirAbs, () => {
      if (watchDebounceTimer) {
        clearTimeout(watchDebounceTimer);
      }
      watchDebounceTimer = setTimeout(() => {
        const win = getMainWindow();
        if (win && !win.isDestroyed()) {
          win.webContents.send('snippets:changed');
        }
      }, 150);
    });
  } catch {
    // Ignore watcher errors on unsupported platforms
  }
}
