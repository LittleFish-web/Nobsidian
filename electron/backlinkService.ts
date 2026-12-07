import fsp from 'node:fs/promises';
import path from 'node:path';
import type { JSONContent } from '@tiptap/react';
import { extractTagsFromContent, normalizeTagBody } from '../src/lib/tagUtils';
import type { NoteDocument } from '../src/types/note';
import type { BacklinkEntry, BacklinkSnippet, TagIndexEntry, TagNoteRef } from '../src/types/vault';
import { getVaultInfo, readVaultFile } from './ipc/vaultService';

const SKIP_DIRS = new Set(['node_modules', '.git', '_snippets']);

async function collectNoteFiles(
  dirAbs: string,
  relPrefix = '',
): Promise<Array<{ relPath: string; absPath: string }>> {
  const entries = await fsp.readdir(dirAbs, { withFileTypes: true });
  const results: Array<{ relPath: string; absPath: string }> = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === '.vault-order.json') continue;
    const abs = path.join(dirAbs, entry.name);
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const nested = await collectNoteFiles(abs, rel);
      results.push(...nested);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.note.json')) {
      results.push({ relPath: rel, absPath: abs });
    }
  }

  return results;
}

function normalizeLookupKey(raw: string): string {
  return raw.trim().replace(/\\/g, '/').replace(/\.note\.json$/i, '').toLowerCase();
}

function buildTargetKeys(targetRelPath: string, targetTitle?: string): Set<string> {
  const keys = new Set<string>();
  const normalized = targetRelPath.replace(/\\/g, '/');
  const lowerRel = normalized.toLowerCase();
  const stemRel = lowerRel.replace(/\.note\.json$/i, '');
  const baseName = normalized.split('/').pop() || normalized;
  const stemBase = baseName.replace(/\.note\.json$/i, '').toLowerCase();

  keys.add(lowerRel);
  keys.add(stemRel);
  keys.add(stemBase);

  if (targetTitle && targetTitle.trim()) {
    keys.add(normalizeLookupKey(targetTitle));
  }
  return keys;
}

function renderInlineWithWikilinks(node: JSONContent | undefined): string {
  if (!node) return '';
  if (node.type === 'text' && typeof node.text === 'string') {
    return node.text;
  }
  if (node.type === 'hardBreak') return ' ';
  if (node.type === 'wikilink') {
    const label =
      typeof node.attrs?.label === 'string' && node.attrs.label
        ? node.attrs.label
        : typeof node.attrs?.target === 'string'
          ? node.attrs.target
          : '';
    return label ? `[[${label}]]` : '';
  }
  if (node.type === 'mathInline') {
    return typeof node.attrs?.latex === 'string' ? `$${node.attrs.latex}$` : '';
  }
  if (Array.isArray(node.content)) {
    return node.content.map(renderInlineWithWikilinks).join('');
  }
  return '';
}

function makeSnippet(text: string, matchStart: number, matchLen: number): BacklinkSnippet {
  const before = 38;
  const maxLen = 114;
  let start = Math.max(0, matchStart - before);
  const end = Math.min(text.length, start + maxLen);
  if (end - start < maxLen && start > 0) {
    start = Math.max(0, end - maxLen);
  }
  let slice = text.slice(start, end).replace(/\s+/g, ' ');
  let mStart = matchStart - start;
  if (start > 0) {
    slice = `...${slice}`;
    mStart += 3;
  }
  if (end < text.length) {
    slice = `${slice}...`;
  }
  return {
    text: slice,
    matchStart: Math.max(0, mStart),
    matchEnd: Math.min(slice.length, Math.max(0, mStart) + matchLen),
  };
}

export async function getBacklinksForNote(
  targetRelPath: string,
): Promise<BacklinkEntry[]> {
  const vault = getVaultInfo();
  if (!vault || !targetRelPath) return [];

  let targetTitle: string | undefined;
  try {
    const rawTarget = await readVaultFile(targetRelPath);
    const parsedTarget = JSON.parse(rawTarget) as Partial<NoteDocument>;
    if (typeof parsedTarget.meta?.title === 'string') {
      targetTitle = parsedTarget.meta.title;
    }
  } catch {
    // Fallback to path & stem only
  }

  const targetKeys = buildTargetKeys(targetRelPath, targetTitle);
  const files = await collectNoteFiles(vault.path);
  const backlinks: BacklinkEntry[] = [];
  const normalizedTargetLower = targetRelPath.replace(/\\/g, '/').toLowerCase();

  for (const file of files) {
    if (file.relPath.replace(/\\/g, '/').toLowerCase() === normalizedTargetLower) {
      continue;
    }

    let parsed: Partial<NoteDocument>;
    try {
      const raw = await fsp.readFile(file.absPath, 'utf-8');
      parsed = JSON.parse(raw) as Partial<NoteDocument>;
    } catch {
      continue;
    }

    const fallbackTitle = (file.relPath.split('/').pop() || file.relPath).replace(
      /\.note\.json$/i,
      '',
    );
    const sourceTitle =
      typeof parsed.meta?.title === 'string' && parsed.meta.title.trim()
        ? parsed.meta.title.trim()
        : fallbackTitle;

    let linkCount = 0;
    const snippets: BacklinkSnippet[] = [];

    const walkBlocks = (node: JSONContent | undefined) => {
      if (!node) return;
      if (
        node.type === 'paragraph' ||
        node.type === 'heading'
      ) {
        const inlineChildren = Array.isArray(node.content) ? node.content : [];
        let matchedInBlock = false;
        let firstLabel = '';

        for (const child of inlineChildren) {
          if (child.type === 'wikilink') {
            const rawTarget =
              typeof child.attrs?.target === 'string' ? child.attrs.target : '';
            const cleanTarget = normalizeLookupKey(rawTarget);
            if (cleanTarget && targetKeys.has(cleanTarget)) {
              linkCount += 1;
              if (!matchedInBlock) {
                matchedInBlock = true;
                const lbl =
                  typeof child.attrs?.label === 'string' && child.attrs.label
                    ? child.attrs.label
                    : rawTarget;
                firstLabel = `[[${lbl}]]`;
              }
            }
          }
        }

        if (matchedInBlock && snippets.length < 2) {
          const line = renderInlineWithWikilinks(node).trim();
          const idx = firstLabel ? line.indexOf(firstLabel) : -1;
          snippets.push(
            makeSnippet(
              line,
              idx >= 0 ? idx : 0,
              idx >= 0 ? firstLabel.length : 0,
            ),
          );
        }
        return;
      }

      if (node.type === 'wikilink') {
        const rawTarget =
          typeof node.attrs?.target === 'string' ? node.attrs.target : '';
        const cleanTarget = normalizeLookupKey(rawTarget);
        if (cleanTarget && targetKeys.has(cleanTarget)) {
          linkCount += 1;
        }
        return;
      }

      if (Array.isArray(node.content)) {
        for (const child of node.content) {
          walkBlocks(child);
        }
      }
    };

    if (parsed.content) {
      walkBlocks(parsed.content);
    }

    if (linkCount > 0) {
      const lastSlash = file.relPath.lastIndexOf('/');
      const sourceFolder = lastSlash === -1 ? '' : file.relPath.slice(0, lastSlash);
      backlinks.push({
        sourcePath: file.relPath,
        sourceTitle,
        sourceFolder,
        linkCount,
        snippets,
      });
    }
  }

  backlinks.sort((a, b) => {
    if (b.linkCount !== a.linkCount) return b.linkCount - a.linkCount;
    return a.sourceTitle.localeCompare(b.sourceTitle);
  });

  return backlinks;
}

export async function getVaultTagIndex(): Promise<TagIndexEntry[]> {
  const vault = getVaultInfo();
  if (!vault) return [];

  const files = await collectNoteFiles(vault.path);
  const tagMap = new Map<string, TagNoteRef[]>();

  for (const file of files) {
    let parsed: Partial<NoteDocument>;
    try {
      const raw = await fsp.readFile(file.absPath, 'utf-8');
      parsed = JSON.parse(raw) as Partial<NoteDocument>;
    } catch {
      continue;
    }

    const fallbackTitle = (file.relPath.split('/').pop() || file.relPath).replace(
      /\.note\.json$/i,
      '',
    );
    const title =
      typeof parsed.meta?.title === 'string' && parsed.meta.title.trim()
        ? parsed.meta.title.trim()
        : fallbackTitle;

    const noteTags = new Set<string>();
    if (Array.isArray(parsed.tags)) {
      for (const t of parsed.tags) {
        const clean = normalizeTagBody(String(t));
        if (clean) noteTags.add(clean);
      }
    }
    if (Array.isArray(parsed.meta?.tags)) {
      for (const t of parsed.meta.tags) {
        const clean = normalizeTagBody(String(t));
        if (clean) noteTags.add(clean);
      }
    }
    if (parsed.content) {
      for (const t of extractTagsFromContent(parsed.content)) {
        noteTags.add(t);
      }
    }

    if (noteTags.size === 0) continue;

    const lastSlash = file.relPath.lastIndexOf('/');
    const folder = lastSlash === -1 ? '' : file.relPath.slice(0, lastSlash);
    const ref: TagNoteRef = {
      path: file.relPath,
      title,
      folder,
    };

    for (const tag of noteTags) {
      if (!tagMap.has(tag)) tagMap.set(tag, []);
      tagMap.get(tag)!.push(ref);
    }
  }

  return Array.from(tagMap.entries())
    .map(([tag, notes]) => ({
      tag,
      count: notes.length,
      notes: notes.sort((a, b) => a.title.localeCompare(b.title)),
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.tag.localeCompare(b.tag);
    });
}
