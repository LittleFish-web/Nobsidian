import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { JSONContent } from '@tiptap/react';
import { shell } from 'electron';
import { extractTagsFromContent, normalizeTagBody } from '../../src/lib/tagUtils';
import { loadSettings, rememberVaultPath, saveSettings } from './settingsStore';

export type FileKind = 'folder' | 'note' | 'canvas' | 'pdf' | 'image';

export interface FileNode {
  name: string;
  path: string;
  kind: FileKind;
  extension?: string;
  children?: FileNode[];
}

export interface VaultInfo {
  path: string;
  name: string;
}

export interface SaveAssetResult {
  relativePath: string;
  fileName: string;
}

export interface GraphNoteMeta {
  path: string;
  title: string;
  links: string[];
  tags: string[];
}

const IGNORED_ENTRIES = new Set([
  '.git',
  'node_modules',
  '.DS_Store',
  'Thumbs.db',
  'desktop.ini',
  '.vault-order.json',
  '_snippets',
]);

const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
  '.gif',
]);

let activeVaultRoot: string | null = null;

function toPosixPath(relPath: string): string {
  return relPath.split(path.sep).join('/');
}

function classifyFile(fileName: string): { kind: FileKind; extension: string } | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.note.json')) {
    return { kind: 'note', extension: '.note.json' };
  }
  if (lower.endsWith('.canvas.json')) {
    return { kind: 'canvas', extension: '.canvas.json' };
  }
  const ext = path.extname(lower);
  if (ext === '.pdf') {
    return { kind: 'pdf', extension: '.pdf' };
  }
  if (IMAGE_EXTENSIONS.has(ext)) {
    return { kind: 'image', extension: ext };
  }
  return null;
}

function findNearestExistingAncestor(targetPath: string): string {
  let current = targetPath;
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  return current;
}

function isWithinDirectory(rootRealPath: string, candidateRealPath: string): boolean {
  const normalizedRoot =
    process.platform === 'win32' ? rootRealPath.toLowerCase() : rootRealPath;
  const normalizedCandidate =
    process.platform === 'win32'
      ? candidateRealPath.toLowerCase()
      : candidateRealPath;

  const rel = path.relative(normalizedRoot, normalizedCandidate);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Resolves a Vault-relative path and guarantees it stays jailed inside the active Vault root.
 */
export function resolveSafePath(
  relPath: string,
  options: { allowRoot?: boolean } = {},
): string {
  if (!activeVaultRoot) {
    throw new Error('Tidak ada Vault aktif yang dipilih.');
  }
  if (typeof relPath !== 'string') {
    throw new Error('Path harus berupa string.');
  }
  if (relPath.includes('\0')) {
    throw new Error('Path tidak valid (mengandung null byte).');
  }

  const trimmed = relPath.trim();
  if (trimmed === '' || trimmed === '.' || trimmed === '/') {
    if (options.allowRoot) {
      return path.resolve(activeVaultRoot);
    }
    throw new Error('Operasi ini tidak diizinkan pada root Vault.');
  }

  if (
    /^[a-zA-Z]:/.test(trimmed) ||
    trimmed.startsWith('\\\\') ||
    trimmed.startsWith('//') ||
    path.isAbsolute(trimmed)
  ) {
    throw new Error('Path absolut atau UNC tidak diizinkan; gunakan path relatif terhadap Vault.');
  }

  const normalizedInput = trimmed.replace(/\\/g, '/').replace(/^\/+/, '');
  const resolvedRoot = path.resolve(activeVaultRoot);
  const resolvedTarget = path.resolve(resolvedRoot, normalizedInput);

  const relFromRoot = path.relative(resolvedRoot, resolvedTarget);
  if (relFromRoot.startsWith('..') || path.isAbsolute(relFromRoot)) {
    throw new Error('Akses ditolak: path keluar dari direktori Vault.');
  }

  if (!options.allowRoot && relFromRoot === '') {
    throw new Error('Operasi ini tidak diizinkan pada root Vault.');
  }

  // Symlink traversal protection via realpath check on existing target or nearest existing ancestor
  const realRoot = fs.realpathSync(resolvedRoot);
  const existingCheckTarget = fs.existsSync(resolvedTarget)
    ? resolvedTarget
    : findNearestExistingAncestor(resolvedTarget);
  const realTarget = fs.realpathSync(existingCheckTarget);

  if (!isWithinDirectory(realRoot, realTarget)) {
    throw new Error('Akses ditolak: symlink mengarah keluar dari direktori Vault.');
  }

  return resolvedTarget;
}

export function initializeVaultFromSettings(): VaultInfo | null {
  const settings = loadSettings();
  if (!settings.lastVaultPath) {
    activeVaultRoot = null;
    return null;
  }
  try {
    const stat = fs.statSync(settings.lastVaultPath);
    if (stat.isDirectory()) {
      activeVaultRoot = path.resolve(settings.lastVaultPath);
      return getVaultInfo();
    }
  } catch {
    // Saved directory no longer exists
  }
  saveSettings({ ...settings, lastVaultPath: null });
  activeVaultRoot = null;
  return null;
}

export function getVaultInfo(): VaultInfo | null {
  if (!activeVaultRoot) return null;
  return {
    path: activeVaultRoot,
    name: path.basename(activeVaultRoot) || activeVaultRoot,
  };
}

export function setVaultPath(dirPath: string): VaultInfo {
  const resolved = path.resolve(dirPath);
  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error('Lokasi yang dipilih bukan folder.');
  }
  activeVaultRoot = resolved;
  rememberVaultPath(resolved);
  return getVaultInfo()!;
}

type VaultOrderMap = Record<string, string[]>;

async function loadVaultOrder(rootAbs: string): Promise<VaultOrderMap> {
  const orderFile = path.join(rootAbs, '.vault-order.json');
  try {
    const raw = await fsp.readFile(orderFile, 'utf-8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: VaultOrderMap = {};
    for (const [dirKey, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(list)) {
        clean[dirKey] = list.filter((x): x is string => typeof x === 'string');
      }
    }
    return clean;
  } catch {
    return {};
  }
}

async function scanDirectory(
  absDir: string,
  relBase: string,
  orderMap: VaultOrderMap,
): Promise<FileNode[]> {
  const entries = await fsp.readdir(absDir, { withFileTypes: true });
  const folders: FileNode[] = [];
  const files: FileNode[] = [];

  for (const entry of entries) {
    if (IGNORED_ENTRIES.has(entry.name)) {
      continue;
    }

    const entryAbs = path.join(absDir, entry.name);
    const entryRel = relBase ? `${relBase}/${entry.name}` : entry.name;

    // Skip symlinks pointing outside Vault
    if (entry.isSymbolicLink()) {
      try {
        resolveSafePath(entryRel);
      } catch {
        continue;
      }
    }

    if (entry.isDirectory()) {
      const children = await scanDirectory(entryAbs, entryRel, orderMap);
      folders.push({
        name: entry.name,
        path: toPosixPath(entryRel),
        kind: 'folder',
        children,
      });
    } else if (entry.isFile()) {
      const classified = classifyFile(entry.name);
      if (classified) {
        files.push({
          name: entry.name,
          path: toPosixPath(entryRel),
          kind: classified.kind,
          extension: classified.extension,
        });
      }
    }
  }

  const sortByName = (a: FileNode, b: FileNode) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

  folders.sort(sortByName);
  files.sort(sortByName);

  const defaultSorted = [...folders, ...files];
  const dirKey = toPosixPath(relBase);
  const customList = orderMap[dirKey];

  if (!customList || customList.length === 0) {
    return defaultSorted;
  }

  const orderLookup = new Map<string, number>();
  customList.forEach((name, idx) => {
    orderLookup.set(name.toLowerCase(), idx);
  });

  return [...defaultSorted].sort((a, b) => {
    const idxA = orderLookup.get(a.name.toLowerCase());
    const idxB = orderLookup.get(b.name.toLowerCase());
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return 0;
  });
}

export async function readDirTree(): Promise<FileNode[]> {
  const root = resolveSafePath('', { allowRoot: true });
  const orderMap = await loadVaultOrder(root);
  return scanDirectory(root, '', orderMap);
}

export async function readVaultOrder(): Promise<Record<string, string[]>> {
  const root = resolveSafePath('', { allowRoot: true });
  return loadVaultOrder(root);
}

export async function readVaultFile(relPath: string): Promise<string> {
  const target = resolveSafePath(relPath);
  return fsp.readFile(target, 'utf-8');
}

export async function writeVaultFile(relPath: string, content: string): Promise<void> {
  const target = resolveSafePath(relPath);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  const tempPath = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tempPath, content, 'utf-8');
  await fsp.rename(tempPath, target);
}

export async function createVaultFolder(relPath: string): Promise<void> {
  const target = resolveSafePath(relPath);
  await fsp.mkdir(target, { recursive: true });
}

export async function renameVaultPath(oldRelPath: string, newRelPath: string): Promise<void> {
  const source = resolveSafePath(oldRelPath);
  const destination = resolveSafePath(newRelPath);

  if (source === destination) return;

  const isCaseOnlyRename =
    process.platform === 'win32' &&
    source.toLowerCase() === destination.toLowerCase();

  if (!isCaseOnlyRename && fs.existsSync(destination)) {
    throw new Error(`Target "${newRelPath}" sudah ada.`);
  }

  await fsp.mkdir(path.dirname(destination), { recursive: true });
  await fsp.rename(source, destination);
}

export async function deleteVaultPath(relPath: string): Promise<void> {
  const target = resolveSafePath(relPath);
  await fsp.rm(target, { recursive: true, force: true });
}

export async function trashVaultFile(relPath: string): Promise<void> {
  const target = resolveSafePath(relPath);
  const stat = await fsp.lstat(target);
  if (stat.isDirectory()) {
    throw new Error('Penghapusan cepat hanya diizinkan untuk file, bukan folder.');
  }
  try {
    await shell.trashItem(target);
  } catch {
    await fsp.unlink(target);
  }
}

function sanitizeAssetFilename(rawName: string): string {
  const base = path.basename(rawName || 'asset.png').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  const trimmed = base.trim() || 'asset.png';
  return trimmed.slice(0, 140);
}

export async function saveVaultAsset(
  fileName: string,
  data: Uint8Array | string,
): Promise<SaveAssetResult> {
  const assetsDir = resolveSafePath('_assets');
  await fsp.mkdir(assetsDir, { recursive: true });

  const safeName = sanitizeAssetFilename(fileName);
  const ext = path.extname(safeName);
  const stem = ext ? safeName.slice(0, -ext.length) : safeName;

  let candidateName = safeName;
  let counter = 1;
  while (fs.existsSync(path.join(assetsDir, candidateName))) {
    candidateName = `${stem}-${Date.now()}-${counter}${ext}`;
    counter += 1;
  }

  const relativePath = `_assets/${candidateName}`;
  const targetAbs = resolveSafePath(relativePath);

  let buffer: Buffer;
  if (typeof data === 'string') {
    const base64Payload = data.includes(',') ? data.split(',')[1] : data;
    buffer = Buffer.from(base64Payload, 'base64');
  } else {
    buffer = Buffer.from(data);
  }

  await fsp.writeFile(targetAbs, buffer);
  return {
    relativePath,
    fileName: candidateName,
  };
}

function extractWikilinksFromJson(node: unknown, out: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  const record = node as Record<string, unknown>;
  if (record.type === 'wikilink' && record.attrs && typeof record.attrs === 'object') {
    const attrs = record.attrs as Record<string, unknown>;
    if (typeof attrs.target === 'string' && attrs.target.trim()) {
      out.add(attrs.target.trim());
    }
  }
  if (Array.isArray(record.content)) {
    for (const child of record.content) {
      extractWikilinksFromJson(child, out);
    }
  }
}

async function collectNotesRecursive(
  absDir: string,
  relBase: string,
  out: GraphNoteMeta[],
): Promise<void> {
  const entries = await fsp.readdir(absDir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_ENTRIES.has(entry.name)) continue;
    const entryAbs = path.join(absDir, entry.name);
    const entryRel = relBase ? `${relBase}/${entry.name}` : entry.name;

    if (entry.isSymbolicLink()) {
      try {
        resolveSafePath(entryRel);
      } catch {
        continue;
      }
    }

    if (entry.isDirectory()) {
      await collectNotesRecursive(entryAbs, entryRel, out);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.note.json')) {
      const fallbackTitle = entry.name.replace(/\.note\.json$/i, '');
      try {
        const raw = await fsp.readFile(entryAbs, 'utf-8');
        const parsed = JSON.parse(raw) as {
          meta?: { title?: string; tags?: unknown };
          tags?: unknown;
          links?: unknown;
          content?: JSONContent;
        };
        const title =
          typeof parsed.meta?.title === 'string' && parsed.meta.title.trim()
            ? parsed.meta.title.trim()
            : fallbackTitle;

        const linkSet = new Set<string>();
        if (Array.isArray(parsed.links)) {
          for (const item of parsed.links) {
            if (typeof item === 'string' && item.trim()) {
              linkSet.add(item.trim());
            }
          }
        }
        if (parsed.content) {
          extractWikilinksFromJson(parsed.content, linkSet);
        }

        const tagSet = new Set<string>();
        if (Array.isArray(parsed.tags)) {
          for (const t of parsed.tags) {
            const clean = normalizeTagBody(String(t));
            if (clean) tagSet.add(clean);
          }
        }
        if (Array.isArray(parsed.meta?.tags)) {
          for (const t of parsed.meta.tags) {
            const clean = normalizeTagBody(String(t));
            if (clean) tagSet.add(clean);
          }
        }
        if (parsed.content) {
          for (const t of extractTagsFromContent(parsed.content)) {
            tagSet.add(t);
          }
        }

        out.push({
          path: toPosixPath(entryRel),
          title,
          links: Array.from(linkSet),
          tags: Array.from(tagSet).sort((a, b) => a.localeCompare(b)),
        });
      } catch {
        out.push({
          path: toPosixPath(entryRel),
          title: fallbackTitle,
          links: [],
          tags: [],
        });
      }
    }
  }
}

export async function readGraphIndex(): Promise<GraphNoteMeta[]> {
  const root = resolveSafePath('', { allowRoot: true });
  const out: GraphNoteMeta[] = [];
  await collectNotesRecursive(root, '', out);
  return out;
}
