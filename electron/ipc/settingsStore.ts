import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';

export interface AppSettings {
  lastVaultPath: string | null;
  recentVaults: string[];
}

const DEFAULT_SETTINGS: AppSettings = {
  lastVaultPath: null,
  recentVaults: [],
};

function getSettingsFilePath(): string {
  return path.join(app.getPath('userData'), 'nobsidian-settings.json');
}

export function loadSettings(): AppSettings {
  const filePath = getSettingsFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      lastVaultPath:
        typeof parsed.lastVaultPath === 'string' ? parsed.lastVaultPath : null,
      recentVaults: Array.isArray(parsed.recentVaults)
        ? parsed.recentVaults.filter((item): item is string => typeof item === 'string')
        : [],
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  const filePath = getSettingsFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(settings, null, 2), 'utf-8');
}

export function rememberVaultPath(vaultPath: string): void {
  const current = loadSettings();
  const deduped = [
    vaultPath,
    ...current.recentVaults.filter((p) => p !== vaultPath),
  ].slice(0, 10);
  saveSettings({
    lastVaultPath: vaultPath,
    recentVaults: deduped,
  });
}
