import fsp from 'node:fs/promises';
import path from 'node:path';
import type { JSONContent } from '@tiptap/react';
import { evaluateDatabaseCell } from '../src/lib/formulaEngine';
import type { DatabaseData, NoteDocument } from '../src/types/note';
import { getVaultInfo } from './ipc/vaultService';

export interface VaultSearchSnippet {
  text: string;
  matchStart: number;
  matchEnd: number;
}

export interface VaultSearchResult {
  path: string;
  folder: string;
  title: string;
  matchCount: number;
  snippets: VaultSearchSnippet[];
}

const SKIP_DIRS = new Set(['node_modules', '.git', '_snippets']);

async function collectNoteFiles(
  rootAbs: string,
  dirAbs: string,
  relPrefix = '',
): Promise<Array<{ relPath: string; absPath: string }>> {
  const entries = await fsp.readdir(dirAbs, { withFileTypes: true });
  const results: Array<{ relPath: string; absPath: string }> = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    if (entry.name === '.vault-order.json') continue;

    const abs = path.join(dirAbs, entry.name);
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const nested = await collectNoteFiles(rootAbs, abs, rel);
      results.push(...nested);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.note.json')) {
      results.push({ relPath: rel, absPath: abs });
    }
  }

  return results;
}

function extractInlineText(node: JSONContent | undefined): string {
  if (!node) return '';
  if (node.type === 'text' && typeof node.text === 'string') {
    return node.text;
  }
  if (node.type === 'hardBreak') {
    return ' ';
  }
  if (node.type === 'mathInline') {
    return typeof node.attrs?.latex === 'string' ? `$${node.attrs.latex}$` : '';
  }
  if (node.type === 'wikilink') {
    const label =
      typeof node.attrs?.label === 'string' && node.attrs.label
        ? node.attrs.label
        : typeof node.attrs?.target === 'string'
          ? node.attrs.target
          : '';
    return label ? `[[${label}]]` : '';
  }
  if (node.type === 'youtubeTimestamp') {
    const sec = Number(node.attrs?.seconds || 0);
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `[${mins}:${String(rem).padStart(2, '0')}]`;
  }
  if (Array.isArray(node.content)) {
    return node.content.map(extractInlineText).join('');
  }
  return '';
}

function extractSearchableSegments(
  doc: Partial<NoteDocument>,
  fallbackTitle: string,
): { title: string; segments: string[] } {
  const title =
    typeof doc.meta?.title === 'string' && doc.meta.title.trim()
      ? doc.meta.title.trim()
      : fallbackTitle;

  const segments: string[] = [title];
  if (title.toLowerCase() !== fallbackTitle.toLowerCase()) {
    segments.push(fallbackTitle);
  }
  if (Array.isArray(doc.meta?.tags) && doc.meta.tags.length > 0) {
    segments.push(doc.meta.tags.join(' '));
  }

  const walkBlock = (node: JSONContent | undefined) => {
    if (!node) return;
    switch (node.type) {
      case 'paragraph':
      case 'heading':
      case 'codeBlock': {
        const txt = extractInlineText(node).trim();
        if (txt) segments.push(txt);
        return;
      }
      case 'mathBlock': {
        if (typeof node.attrs?.latex === 'string' && node.attrs.latex.trim()) {
          segments.push(node.attrs.latex.trim());
        }
        return;
      }
      case 'pdfQuote': {
        const quote =
          typeof node.attrs?.quote === 'string' ? node.attrs.quote.trim() : '';
        const src =
          typeof node.attrs?.filePath === 'string'
            ? node.attrs.filePath.trim()
            : '';
        const combined = [quote, src].filter(Boolean).join(' — ');
        if (combined) segments.push(combined);
        return;
      }
      case 'localImageEmbed': {
        const cap =
          typeof node.attrs?.caption === 'string' ? node.attrs.caption.trim() : '';
        const src =
          typeof node.attrs?.src === 'string' ? node.attrs.src.trim() : '';
        const combined = [cap, src].filter(Boolean).join(' ');
        if (combined) segments.push(combined);
        return;
      }
      case 'youtubeEmbed':
      case 'googleDriveEmbed': {
        if (typeof node.attrs?.url === 'string' && node.attrs.url.trim()) {
          segments.push(node.attrs.url.trim());
        }
        return;
      }
      case 'localPdfEmbed': {
        if (typeof node.attrs?.src === 'string' && node.attrs.src.trim()) {
          segments.push(node.attrs.src.trim());
        }
        return;
      }
      case 'databaseBlock': {
        const db = node.attrs?.data as DatabaseData | undefined;
        if (db && Array.isArray(db.columns) && Array.isArray(db.rows)) {
          if (typeof db.title === 'string' && db.title.trim()) {
            segments.push(db.title.trim());
          }
          const colNames = db.columns.map((c) => c.name).filter(Boolean).join(' | ');
          if (colNames) segments.push(colNames);

          db.rows.forEach((row, rIdx) => {
            const parts: string[] = [];
            db.columns.forEach((col, cIdx) => {
              const rawVal = row.cells[col.id];
              const rawStr =
                rawVal === null || rawVal === undefined ? '' : String(rawVal).trim();
              const ev = evaluateDatabaseCell(db.rows, db.columns, rIdx, cIdx);
              if (ev.display) {
                parts.push(ev.display);
              }
              if (rawStr && rawStr !== ev.display) {
                parts.push(rawStr);
              }
            });
            if (parts.length > 0) {
              segments.push(parts.join(' | '));
            }
          });
        }
        return;
      }
      default: {
        if (Array.isArray(node.content)) {
          for (const child of node.content) {
            walkBlock(child);
          }
        }
      }
    }
  };

  if (doc.content && Array.isArray(doc.content.content)) {
    for (const child of doc.content.content) {
      walkBlock(child);
    }
  }

  return { title, segments };
}

function buildSnippet(
  segment: string,
  matchIndex: number,
  queryLen: number,
): VaultSearchSnippet {
  const maxContextBefore = 42;
  const maxSnippetLen = 116;

  let start = Math.max(0, matchIndex - maxContextBefore);
  let end = Math.min(segment.length, start + maxSnippetLen);
  if (end - start < maxSnippetLen && start > 0) {
    start = Math.max(0, end - maxSnippetLen);
  }

  let text = segment.slice(start, end).replace(/\s+/g, ' ');
  let matchStart = matchIndex - start;
  if (start > 0) {
    text = `...${text}`;
    matchStart += 3;
  }
  if (end < segment.length) {
    text = `${text}...`;
  }

  const matchEnd = Math.min(text.length, matchStart + queryLen);
  return {
    text,
    matchStart: Math.max(0, matchStart),
    matchEnd: Math.max(0, matchEnd),
  };
}

export async function searchVaultNotes(
  query: string,
  options: { caseSensitive?: boolean } = {},
): Promise<VaultSearchResult[]> {
  const vault = getVaultInfo();
  const cleanQuery = query.trim();
  if (!vault || !cleanQuery) return [];

  const caseSensitive = Boolean(options.caseSensitive);
  const needle = caseSensitive ? cleanQuery : cleanQuery.toLowerCase();

  const noteFiles = await collectNoteFiles(vault.path, vault.path);
  const results: Array<VaultSearchResult & { titleBoost: number }> = [];

  for (const file of noteFiles) {
    let raw: string;
    try {
      raw = await fsp.readFile(file.absPath, 'utf-8');
    } catch {
      continue;
    }

    let parsed: Partial<NoteDocument>;
    try {
      parsed = JSON.parse(raw) as Partial<NoteDocument>;
    } catch {
      continue;
    }

    const baseName = file.relPath.split('/').pop() || file.relPath;
    const fallbackTitle = baseName.replace(/\.note\.json$/i, '');
    const { title, segments } = extractSearchableSegments(parsed, fallbackTitle);

    let matchCount = 0;
    const snippets: VaultSearchSnippet[] = [];

    for (const seg of segments) {
      if (!seg) continue;
      const haystack = caseSensitive ? seg : seg.toLowerCase();
      let fromIndex = 0;

      while (fromIndex < haystack.length) {
        const idx = haystack.indexOf(needle, fromIndex);
        if (idx === -1) break;

        matchCount += 1;
        if (snippets.length < 3) {
          snippets.push(buildSnippet(seg, idx, cleanQuery.length));
        }
        fromIndex = idx + Math.max(1, needle.length);
      }
    }

    if (matchCount > 0) {
      const titleHaystack = caseSensitive ? title : title.toLowerCase();
      const titleBoost = titleHaystack.includes(needle) ? 1 : 0;
      const lastSlash = file.relPath.lastIndexOf('/');
      const folder = lastSlash === -1 ? '' : file.relPath.slice(0, lastSlash);

      results.push({
        path: file.relPath,
        folder,
        title,
        matchCount,
        snippets,
        titleBoost,
      });
    }
  }

  results.sort((a, b) => {
    if (b.titleBoost !== a.titleBoost) return b.titleBoost - a.titleBoost;
    if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
    return a.title.localeCompare(b.title);
  });

  return results.slice(0, 60).map(({ titleBoost: _tb, ...item }) => item);
}
