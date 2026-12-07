import type { JSONContent } from '@tiptap/react';

export interface TagSpanMatch {
  tag: string;
  raw: string;
  start: number;
  end: number;
}

const TAG_PATTERN = /(^|[\s(\[{,:;])#([A-Za-z\u00C0-\u024F][A-Za-z0-9\u00C0-\u024F_/-]*)/g;
const HEX_COLOR_RE = /^(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const SKIP_TAG_CONTAINER_NODES = new Set([
  'codeBlock',
  'mathInline',
  'mathBlock',
  'databaseBlock',
  'youtubeEmbed',
  'googleDriveEmbed',
  'localImageEmbed',
  'localPdfEmbed',
  'wikilink',
  'youtubeTimestamp',
]);

export function normalizeTagBody(raw: string): string {
  return raw.replace(/\/+$/g, '').trim().toLowerCase();
}

export function isValidTagBody(raw: string): boolean {
  const clean = normalizeTagBody(raw);
  if (!clean) return false;
  if (HEX_COLOR_RE.test(clean)) return false;
  if (/^[0-9]+$/.test(clean)) return false;
  if (clean.includes('//')) return false;
  return true;
}

export function findTagsInText(text: string): TagSpanMatch[] {
  if (!text || !text.includes('#')) return [];
  const matches: TagSpanMatch[] = [];
  TAG_PATTERN.lastIndex = 0;

  let m: RegExpExecArray | null;
  while ((m = TAG_PATTERN.exec(text)) !== null) {
    const prefix = m[1] || '';
    const body = m[2] || '';
    const clean = normalizeTagBody(body);
    if (!isValidTagBody(body) || !clean) continue;

    // Trim trailing slashes that might have been captured
    const trimmedLen = body.replace(/\/+$/g, '').length;
    if (trimmedLen <= 0) continue;

    const hashStart = m.index + prefix.length;
    matches.push({
      tag: clean,
      raw: text.slice(hashStart, hashStart + 1 + trimmedLen),
      start: hashStart,
      end: hashStart + 1 + trimmedLen,
    });
  }

  return matches;
}

export function extractTagsFromContent(content: JSONContent | undefined): string[] {
  if (!content) return [];
  const found = new Set<string>();

  function walk(node: JSONContent | undefined): void {
    if (!node) return;
    if (node.type && SKIP_TAG_CONTAINER_NODES.has(node.type)) {
      return;
    }

    if (node.type === 'text' && typeof node.text === 'string') {
      const marks = Array.isArray(node.marks) ? node.marks : [];
      const hasExcludedMark = marks.some(
        (mark) => mark.type === 'code' || mark.type === 'link',
      );
      if (!hasExcludedMark) {
        for (const match of findTagsInText(node.text)) {
          found.add(match.tag);
        }
      }
      return;
    }

    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child);
      }
    }
  }

  walk(content);
  return Array.from(found).sort((a, b) => a.localeCompare(b));
}
