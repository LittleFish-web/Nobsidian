import type { FileKind } from '../types/vault';

const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
  '.gif',
]);

export function toVaultUrl(relativePath: string): string {
  const clean = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const encoded = clean
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `vault://local/${encoded}`;
}

export function getFileKind(filePath: string): FileKind {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.note.json')) return 'note';
  if (lower.endsWith('.canvas.json')) return 'canvas';
  if (lower.endsWith('.pdf')) return 'pdf';
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx !== -1 && IMAGE_EXTENSIONS.has(lower.slice(dotIdx))) {
    return 'image';
  }
  return 'note';
}

export function stripKnownExtension(name: string): string {
  if (name.toLowerCase().endsWith('.note.json')) {
    return name.slice(0, -'.note.json'.length);
  }
  if (name.toLowerCase().endsWith('.canvas.json')) {
    return name.slice(0, -'.canvas.json'.length);
  }
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export function getParentDir(relPath: string): string {
  const normalized = relPath.replace(/\\/g, '/').replace(/\/+$/, '');
  const idx = normalized.lastIndexOf('/');
  return idx === -1 ? '' : normalized.slice(0, idx);
}

export function getBaseName(relPath: string): string {
  const normalized = relPath.replace(/\\/g, '/').replace(/\/+$/, '');
  const idx = normalized.lastIndexOf('/');
  return idx === -1 ? normalized : normalized.slice(idx + 1);
}

export function joinRelPath(...parts: string[]): string {
  return parts
    .map((p) => p.replace(/\\/g, '/').replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');
}

export function sanitizeFileStem(input: string): string {
  return input
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 120);
}
