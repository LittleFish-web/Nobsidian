import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';

export type AppLanguage = 'id' | 'en';

export interface AppSettings {
  lastVaultPath: string | null;
  recentVaults: string[];
  language?: AppLanguage;
  enabledSnippetsByVault?: Record<string, string[]>;
}

const DEFAULT_SETTINGS: AppSettings = {
  lastVaultPath: null,
  recentVaults: [],
  language: 'id',
  enabledSnippetsByVault: {},
};

function getSettingsFilePath(): string {
  return path.join(app.getPath('userData'), 'nobsidian-settings.json');
}

export function loadSettings(): AppSettings {
  const filePath = getSettingsFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_SETTINGS, enabledSnippetsByVault: {} };
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const cleanSnippets: Record<string, string[]> = {};
    if (
      parsed.enabledSnippetsByVault &&
      typeof parsed.enabledSnippetsByVault === 'object' &&
      !Array.isArray(parsed.enabledSnippetsByVault)
    ) {
      for (const [k, v] of Object.entries(parsed.enabledSnippetsByVault)) {
        if (Array.isArray(v)) {
          cleanSnippets[k] = v.filter((item): item is string => typeof item === 'string');
        }
      }
    }

    return {
      lastVaultPath:
        typeof parsed.lastVaultPath === 'string' ? parsed.lastVaultPath : null,
      recentVaults: Array.isArray(parsed.recentVaults)
        ? parsed.recentVaults.filter((item): item is string => typeof item === 'string')
        : [],
      language: parsed.language === 'en' ? 'en' : 'id',
      enabledSnippetsByVault: cleanSnippets,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, enabledSnippetsByVault: {} };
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
    ...current,
    lastVaultPath: vaultPath,
    recentVaults: deduped,
  });
}

export function getEnabledSnippetsForVault(vaultPath: string): string[] {
  const current = loadSettings();
  const key = process.platform === 'win32' ? vaultPath.toLowerCase() : vaultPath;
  const map = current.enabledSnippetsByVault || {};
  return map[key] || map[vaultPath] || [];
}

export function setEnabledSnippetsForVault(
  vaultPath: string,
  enabledNames: string[],
): void {
  const current = loadSettings();
  const key = process.platform === 'win32' ? vaultPath.toLowerCase() : vaultPath;
  const map = { ...(current.enabledSnippetsByVault || {}) };
  map[key] = Array.from(new Set(enabledNames));
  saveSettings({
    ...current,
    enabledSnippetsByVault: map,
  });
}

export function getAppLanguage(): AppLanguage {
  const current = loadSettings();
  return current.language === 'en' ? 'en' : 'id';
}

export function setAppLanguage(lang: AppLanguage): AppLanguage {
  const normalized: AppLanguage = lang === 'en' ? 'en' : 'id';
  const current = loadSettings();
  saveSettings({
    ...current,
    language: normalized,
  });
  return normalized;
}
