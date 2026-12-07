import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { JSONContent } from '@tiptap/react';
import { app, BrowserWindow, dialog } from 'electron';
import katex from 'katex';
import { evaluateDatabaseCell } from '../src/lib/formulaEngine';
import type { DatabaseData, NoteDocument } from '../src/types/note';
import { getAppLanguage } from './ipc/settingsStore';
import { readVaultFile, resolveSafePath } from './ipc/vaultService';

export type ExportResult =
  | { canceled: true }
  | { canceled: false; filePath: string };

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

function sanitizeExportStem(input: string): string {
  const clean = input
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 120);
  return clean || 'Catatan';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTimestampLabel(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

async function loadNoteForExport(
  relPath: string,
  rawNoteJson?: string,
): Promise<NoteDocument> {
  const raw = rawNoteJson ?? (await readVaultFile(relPath));
  const parsed = JSON.parse(raw) as Partial<NoteDocument>;
  const fileName = relPath.split('/').pop() || relPath;
  const fallbackTitle =
    fileName.replace(/\.note\.json$/i, '') ||
    (getAppLanguage() === 'en' ? 'Note' : 'Catatan');

  return {
    schemaVersion: 1,
    type: 'nobsidian-note',
    meta: {
      id: parsed.meta?.id || 'export',
      title: parsed.meta?.title?.trim() || fallbackTitle,
      createdAt: parsed.meta?.createdAt || new Date().toISOString(),
      updatedAt: parsed.meta?.updatedAt || new Date().toISOString(),
      tags: Array.isArray(parsed.meta?.tags) ? parsed.meta.tags : [],
      aliases: parsed.meta?.aliases,
      properties: parsed.meta?.properties,
    },
    links: Array.isArray(parsed.links) ? parsed.links : [],
    databases: parsed.databases,
    content:
      parsed.content && parsed.content.type === 'doc'
        ? parsed.content
        : { type: 'doc', content: [{ type: 'paragraph' }] },
  };
}

function getKatexPrintCss(): string {
  const candidates = [
    path.resolve(__dirname, '..', 'dist', 'katex'),
    path.resolve(app.getAppPath(), 'dist', 'katex'),
    path.resolve(__dirname, '..', 'node_modules', 'katex', 'dist'),
    path.resolve(app.getAppPath(), 'node_modules', 'katex', 'dist'),
    path.resolve(process.cwd(), 'node_modules', 'katex', 'dist'),
  ];

  for (const distDir of candidates) {
    const cssPath = path.join(distDir, 'katex.min.css');
    if (fs.existsSync(cssPath)) {
      const css = fs.readFileSync(cssPath, 'utf-8');
      return css.replace(/url\((['"]?)fonts\/([^)'"]+)\1\)/g, (_m, _q, fontFile) => {
        const cleanFontFile = String(fontFile);
        const fontAbs = path.join(distDir, 'fonts', cleanFontFile);
        if (cleanFontFile.toLowerCase().endsWith('.woff2') && fs.existsSync(fontAbs)) {
          try {
            const b64 = fs.readFileSync(fontAbs).toString('base64');
            return `url("data:font/woff2;base64,${b64}")`;
          } catch {
            // Fall through to URL fallback
          }
        }
        return `url("${pathToFileURL(fontAbs).href}")`;
      });
    }
  }
  return '';
}

function resolveVaultAssetPath(rawSrc: string): string {
  let clean = rawSrc.trim();
  if (clean.startsWith('vault://local/')) {
    clean = clean.slice('vault://local/'.length);
  } else if (clean.startsWith('vault://')) {
    clean = clean.slice('vault://'.length);
  }
  clean = clean
    .split('/')
    .map((seg) => {
      try {
        return decodeURIComponent(seg);
      } catch {
        return seg;
      }
    })
    .join('/');
  return resolveSafePath(clean);
}

async function resolveImageAsDataUri(rawSrc: string): Promise<string | null> {
  if (!rawSrc.trim()) return null;
  if (rawSrc.startsWith('data:image/')) return rawSrc;
  if (rawSrc.startsWith('http://') || rawSrc.startsWith('https://')) {
    return rawSrc;
  }

  try {
    const absPath = resolveVaultAssetPath(rawSrc);
    const bytes = await fsp.readFile(absPath);
    const ext = path.extname(absPath).toLowerCase();
    const mime = MIME_BY_EXT[ext] || 'image/png';
    return `data:${mime};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

function renderKatexHtml(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex || '', {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return `<code>${escapeHtml(latex || '')}</code>`;
  }
}

function renderInlineNodesHtml(nodes: JSONContent[] | undefined): string {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';

  return nodes
    .map((node) => {
      if (node.type === 'text') {
        let out = escapeHtml(node.text || '');
        const marks = Array.isArray(node.marks) ? node.marks : [];
        for (const mark of marks) {
          switch (mark.type) {
            case 'code':
              out = `<code class="inline-code">${out}</code>`;
              break;
            case 'bold':
              out = `<strong>${out}</strong>`;
              break;
            case 'italic':
              out = `<em>${out}</em>`;
              break;
            case 'underline':
              out = `<u>${out}</u>`;
              break;
            case 'strike':
              out = `<s>${out}</s>`;
              break;
            case 'link': {
              const href =
                typeof mark.attrs?.href === 'string' ? mark.attrs.href : '#';
              out = `<a href="${escapeHtml(href)}">${out}</a>`;
              break;
            }
          }
        }
        return out;
      }

      if (node.type === 'hardBreak') {
        return '<br />';
      }

      if (node.type === 'mathInline') {
        const latex = typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
        return `<span class="math-inline">${renderKatexHtml(latex, false)}</span>`;
      }

      if (node.type === 'wikilink') {
        const label =
          typeof node.attrs?.label === 'string' && node.attrs.label
            ? node.attrs.label
            : typeof node.attrs?.target === 'string'
              ? node.attrs.target
              : 'Catatan';
        return `<span class="wikilink">[[${escapeHtml(label)}]]</span>`;
      }

      if (node.type === 'youtubeTimestamp') {
        const sec = Number(node.attrs?.seconds || 0);
        return `<span class="yt-ts">&#9654; ${escapeHtml(formatTimestampLabel(sec))}</span>`;
      }

      if (Array.isArray(node.content)) {
        return renderInlineNodesHtml(node.content);
      }

      return '';
    })
    .join('');
}

function renderDatabaseHtml(db: DatabaseData): string {
  const titleHtml = db.title?.trim()
    ? `<div class="db-title">${escapeHtml(db.title.trim())}</div>`
    : '';

  const headersHtml = db.columns
    .map((col) => `<th>${escapeHtml(col.name || '')}</th>`)
    .join('');

  const rowsHtml = db.rows
    .map((row, rowIdx) => {
      const cellsHtml = db.columns
        .map((col, colIdx) => {
          const raw = row.cells[col.id];
          if (col.type === 'checkbox') {
            return `<td class="db-cell-center">${raw ? '&#9745;' : '&#9744;'}</td>`;
          }
          if (col.type === 'select') {
            const label = typeof raw === 'string' ? raw.trim() : '';
            if (!label) return '<td></td>';
            const opt = col.options?.find((o) => o.label === label);
            const color = opt?.color || '#475569';
            return `<td><span class="db-pill" style="background:${color}18;color:${color};border-color:${color}44;">${escapeHtml(label)}</span></td>`;
          }
          const ev = evaluateDatabaseCell(db.rows, db.columns, rowIdx, colIdx);
          const content = ev.display ? escapeHtml(ev.display).replace(/\n/g, '<br />') : '';
          return `<td class="${col.type === 'number' ? 'db-num' : ''}">${content}</td>`;
        })
        .join('');
      return `<tr>${cellsHtml}</tr>`;
    })
    .join('');

  return `<div class="db-card">${titleHtml}<table class="db-table"><thead><tr>${headersHtml}</tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
}

async function renderBlockNodesHtml(nodes: JSONContent[] | undefined): Promise<string> {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';

  const parts: string[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case 'heading': {
        const level = Math.min(3, Math.max(1, Number(node.attrs?.level || 1)));
        const inner = renderInlineNodesHtml(node.content);
        parts.push(`<h${level}>${inner || '&nbsp;'}</h${level}>`);
        break;
      }
      case 'paragraph': {
        const inner = renderInlineNodesHtml(node.content);
        parts.push(`<p>${inner || '<br />'}</p>`);
        break;
      }
      case 'bulletList': {
        const inner = await renderBlockNodesHtml(node.content);
        parts.push(`<ul>${inner}</ul>`);
        break;
      }
      case 'orderedList': {
        const start = Number(node.attrs?.start || 1);
        const inner = await renderBlockNodesHtml(node.content);
        parts.push(`<ol start="${start}">${inner}</ol>`);
        break;
      }
      case 'listItem': {
        const inner = await renderBlockNodesHtml(node.content);
        parts.push(`<li>${inner}</li>`);
        break;
      }
      case 'taskList': {
        const inner = await renderBlockNodesHtml(node.content);
        parts.push(`<ul class="task-list">${inner}</ul>`);
        break;
      }
      case 'taskItem': {
        const checked = Boolean(node.attrs?.checked);
        const inner = await renderBlockNodesHtml(node.content);
        parts.push(
          `<li class="task-item"><span class="task-box">${checked ? '&#9745;' : '&#9744;'}</span><div class="task-body">${inner}</div></li>`,
        );
        break;
      }
      case 'blockquote': {
        const inner = await renderBlockNodesHtml(node.content);
        parts.push(`<blockquote>${inner}</blockquote>`);
        break;
      }
      case 'codeBlock': {
        const lang =
          typeof node.attrs?.language === 'string' && node.attrs.language
            ? node.attrs.language
            : '';
        const codeText = Array.isArray(node.content)
          ? node.content.map((c) => c.text || '').join('')
          : '';
        const langBadge = lang ? `<div class="code-lang">${escapeHtml(lang)}</div>` : '';
        parts.push(
          `<div class="code-wrap">${langBadge}<pre><code>${escapeHtml(codeText)}</code></pre></div>`,
        );
        break;
      }
      case 'horizontalRule': {
        parts.push('<hr />');
        break;
      }
      case 'mathBlock': {
        const latex = typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
        parts.push(`<div class="math-block">${renderKatexHtml(latex, true)}</div>`);
        break;
      }
      case 'databaseBlock': {
        const db = node.attrs?.data as DatabaseData | undefined;
        if (db && Array.isArray(db.columns) && Array.isArray(db.rows)) {
          parts.push(renderDatabaseHtml(db));
        }
        break;
      }
      case 'localImageEmbed': {
        const rawSrc = typeof node.attrs?.src === 'string' ? node.attrs.src : '';
        const caption =
          typeof node.attrs?.caption === 'string' ? node.attrs.caption.trim() : '';
        const dataUri = await resolveImageAsDataUri(rawSrc);
        if (dataUri) {
          const capHtml = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : '';
          parts.push(
            `<figure class="image-figure"><img src="${dataUri}" alt="${escapeHtml(caption || rawSrc)}" />${capHtml}</figure>`,
          );
        } else if (rawSrc) {
          parts.push(
            `<div class="embed-card"><strong>Gambar:</strong> ${escapeHtml(rawSrc)}</div>`,
          );
        }
        break;
      }
      case 'pdfQuote': {
        const quote = typeof node.attrs?.quote === 'string' ? node.attrs.quote : '';
        const filePath =
          typeof node.attrs?.filePath === 'string' ? node.attrs.filePath : '';
        const page = Number(node.attrs?.pageNumber || 1);
        const fileName = filePath.split('/').pop() || filePath || 'Dokumen PDF';
        parts.push(
          `<blockquote class="pdf-quote"><p>${escapeHtml(quote)}</p><footer>${escapeHtml(fileName)} — Halaman ${page}</footer></blockquote>`,
        );
        break;
      }
      case 'youtubeEmbed': {
        const url = typeof node.attrs?.url === 'string' ? node.attrs.url : '';
        if (url) {
          parts.push(
            `<div class="embed-card"><strong>YouTube:</strong> <a href="${escapeHtml(url)}">${escapeHtml(url)}</a></div>`,
          );
        }
        break;
      }
      case 'googleDriveEmbed': {
        const url = typeof node.attrs?.url === 'string' ? node.attrs.url : '';
        if (url) {
          parts.push(
            `<div class="embed-card"><strong>Google Drive:</strong> <a href="${escapeHtml(url)}">${escapeHtml(url)}</a></div>`,
          );
        }
        break;
      }
      case 'localPdfEmbed': {
        const src = typeof node.attrs?.src === 'string' ? node.attrs.src : '';
        if (src) {
          parts.push(
            `<div class="embed-card"><strong>PDF Lokal:</strong> ${escapeHtml(src)}</div>`,
          );
        }
        break;
      }
      default: {
        if (Array.isArray(node.content)) {
          parts.push(await renderBlockNodesHtml(node.content));
        }
      }
    }
  }
  return parts.join('\n');
}

async function renderNoteToPrintHtml(doc: NoteDocument): Promise<string> {
  const katexCss = getKatexPrintCss();
  const bodyHtml = await renderBlockNodesHtml(doc.content.content);
  const titleHtml = escapeHtml(doc.meta.title || 'Catatan');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${titleHtml}</title>
  <style>
    ${katexCss}
    @page {
      size: A4;
      margin: 16mm 18mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111827;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
      font-size: 10.5pt;
      line-height: 1.62;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .doc-root {
      width: 100%;
    }
    h1.doc-title {
      font-size: 22pt;
      font-weight: 700;
      line-height: 1.25;
      margin: 0 0 14px 0;
      padding-bottom: 10px;
      border-bottom: 1px solid #e5e7eb;
      color: #0f172a;
    }
    h1 { font-size: 17pt; font-weight: 700; margin: 18px 0 8px; line-height: 1.3; page-break-after: avoid; }
    h2 { font-size: 13.5pt; font-weight: 600; margin: 15px 0 6px; line-height: 1.35; page-break-after: avoid; }
    h3 { font-size: 11.5pt; font-weight: 600; margin: 12px 0 5px; line-height: 1.35; page-break-after: avoid; }
    p { margin: 0 0 8px; }
    ul, ol { margin: 4px 0 10px; padding-left: 22px; }
    li { margin: 2px 0; }
    li > p { margin: 0 0 4px; }
    ul.task-list { list-style: none; padding-left: 2px; }
    li.task-item { display: flex; align-items: flex-start; gap: 7px; margin: 3px 0; }
    .task-box { font-size: 11pt; line-height: 1.4; color: #2563eb; flex-shrink: 0; }
    .task-body { flex: 1; min-width: 0; }
    blockquote {
      margin: 10px 0;
      padding: 6px 12px;
      border-left: 3px solid #cbd5e1;
      color: #374151;
      background: #f8fafc;
    }
    blockquote.pdf-quote {
      border-left-color: #2563eb;
      background: #eff6ff;
      padding: 8px 14px;
    }
    blockquote.pdf-quote footer {
      margin-top: 4px;
      font-size: 8.5pt;
      color: #475569;
    }
    code.inline-code {
      font-family: 'Cascadia Code', Consolas, 'JetBrains Mono', monospace;
      font-size: 9pt;
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 3px;
      color: #0f172a;
    }
    .code-wrap {
      margin: 10px 0;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      border-radius: 4px;
      overflow: hidden;
      page-break-inside: avoid;
    }
    .code-lang {
      padding: 3px 10px;
      font-family: Consolas, monospace;
      font-size: 8pt;
      text-transform: uppercase;
      color: #64748b;
      border-bottom: 1px solid #e2e8f0;
      background: #f1f5f9;
    }
    pre {
      margin: 0;
      padding: 10px 12px;
      font-family: 'Cascadia Code', Consolas, 'JetBrains Mono', monospace;
      font-size: 8.8pt;
      line-height: 1.5;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      color: #0f172a;
    }
    hr {
      border: none;
      border-top: 1px solid #e5e7eb;
      margin: 14px 0;
    }
    a {
      color: #2563eb;
      text-decoration: underline;
    }
    .wikilink {
      color: #1d4ed8;
      background: #eff6ff;
      padding: 0 4px;
      border-radius: 3px;
      font-weight: 500;
    }
    .yt-ts {
      font-family: Consolas, monospace;
      font-size: 8.5pt;
      color: #be123c;
      background: #ffe4e6;
      padding: 1px 4px;
      border-radius: 3px;
    }
    .math-block {
      margin: 10px 0;
      padding: 6px 0;
      text-align: center;
      overflow-x: visible;
      page-break-inside: avoid;
    }
    .math-inline .katex {
      font-size: 1em;
    }
    .db-card {
      margin: 12px 0;
      page-break-inside: avoid;
    }
    .db-title {
      font-size: 9.5pt;
      font-weight: 600;
      margin-bottom: 5px;
      color: #0f172a;
    }
    table.db-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 9pt;
    }
    table.db-table th,
    table.db-table td {
      border: 1px solid #cbd5e1;
      padding: 5px 7px;
      vertical-align: top;
      text-align: left;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    table.db-table th {
      background: #f1f5f9;
      font-weight: 600;
      color: #1e293b;
    }
    td.db-cell-center {
      text-align: center !important;
    }
    td.db-num {
      font-family: Consolas, monospace;
    }
    .db-pill {
      display: inline-block;
      padding: 1px 6px;
      border: 1px solid;
      border-radius: 3px;
      font-size: 8.2pt;
      font-weight: 500;
    }
    figure.image-figure {
      margin: 12px 0;
      page-break-inside: avoid;
      text-align: center;
    }
    figure.image-figure img {
      max-width: 100%;
      max-height: 220mm;
      height: auto;
      border: 1px solid #e2e8f0;
    }
    figure.image-figure figcaption {
      margin-top: 4px;
      font-size: 8.5pt;
      color: #64748b;
    }
    .embed-card {
      margin: 8px 0;
      padding: 8px 10px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      font-size: 9.2pt;
      overflow-wrap: anywhere;
    }
  </style>
</head>
<body>
  <main class="doc-root">
    <h1 class="doc-title">${titleHtml}</h1>
    ${bodyHtml}
  </main>
</body>
</html>`;
}

function renderInlineNodesMd(nodes: JSONContent[] | undefined): string {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';

  return nodes
    .map((node) => {
      if (node.type === 'text') {
        let out = node.text || '';
        const marks = Array.isArray(node.marks) ? node.marks : [];
        const hasCode = marks.some((m) => m.type === 'code');
        for (const mark of marks) {
          switch (mark.type) {
            case 'code':
              out = `\`${out}\``;
              break;
            case 'bold':
              out = `**${out}**`;
              break;
            case 'italic':
              out = `*${out}*`;
              break;
            case 'strike':
              out = `~~${out}~~`;
              break;
            case 'underline':
              out = hasCode ? out : `<u>${out}</u>`;
              break;
            case 'link': {
              const href =
                typeof mark.attrs?.href === 'string' ? mark.attrs.href : '';
              out = href ? `[${out}](${href})` : out;
              break;
            }
          }
        }
        return out;
      }

      if (node.type === 'hardBreak') return '  \n';

      if (node.type === 'mathInline') {
        const latex = typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
        return `$${latex}$`;
      }

      if (node.type === 'wikilink') {
        const label =
          typeof node.attrs?.label === 'string' && node.attrs.label
            ? node.attrs.label
            : typeof node.attrs?.target === 'string'
              ? node.attrs.target
              : 'Catatan';
        return `[[${label}]]`;
      }

      if (node.type === 'youtubeTimestamp') {
        const sec = Number(node.attrs?.seconds || 0);
        return `[${formatTimestampLabel(sec)}]`;
      }

      if (Array.isArray(node.content)) {
        return renderInlineNodesMd(node.content);
      }

      return '';
    })
    .join('');
}

function escapeMdCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function renderDatabaseMd(db: DatabaseData): string {
  const lines: string[] = [];
  if (db.title?.trim()) {
    lines.push(`**${db.title.trim()}**`, '');
  }
  if (db.columns.length === 0) return '';

  const headerRow = `| ${db.columns.map((c) => escapeMdCell(c.name || 'Column')).join(' | ')} |`;
  const sepRow = `| ${db.columns.map(() => '---').join(' | ')} |`;
  lines.push(headerRow, sepRow);

  db.rows.forEach((row, rIdx) => {
    const cells = db.columns.map((col, cIdx) => {
      const raw = row.cells[col.id];
      if (col.type === 'checkbox') {
        return raw ? '[x]' : '[ ]';
      }
      const ev = evaluateDatabaseCell(db.rows, db.columns, rIdx, cIdx);
      return escapeMdCell(ev.display || '');
    });
    lines.push(`| ${cells.join(' | ')} |`);
  });

  return lines.join('\n');
}

function renderBlockNodesMd(
  nodes: JSONContent[] | undefined,
  indent = '',
): string {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';

  const blocks: string[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case 'heading': {
        const level = Math.min(6, Math.max(1, Number(node.attrs?.level || 1)));
        const text = renderInlineNodesMd(node.content).trim();
        blocks.push(`${'#'.repeat(level)} ${text}`);
        break;
      }
      case 'paragraph': {
        const text = renderInlineNodesMd(node.content);
        if (text.trim() !== '') {
          blocks.push(text);
        }
        break;
      }
      case 'bulletList': {
        const items = (node.content || []).map((item) => {
          const itemBlocks = renderBlockNodesMd(item.content, `${indent}  `);
          const lines = itemBlocks.split('\n');
          if (lines.length === 0) return `${indent}- `;
          return `${indent}- ${lines[0]}${lines.slice(1).length ? `\n${lines.slice(1).join('\n')}` : ''}`;
        });
        blocks.push(items.join('\n'));
        break;
      }
      case 'orderedList': {
        let num = Number(node.attrs?.start || 1);
        const items = (node.content || []).map((item) => {
          const prefix = `${indent}${num}. `;
          num += 1;
          const itemBlocks = renderBlockNodesMd(
            item.content,
            `${indent}${' '.repeat(prefix.length - indent.length)}`,
          );
          const lines = itemBlocks.split('\n');
          return `${prefix}${lines[0] || ''}${lines.slice(1).length ? `\n${lines.slice(1).join('\n')}` : ''}`;
        });
        blocks.push(items.join('\n'));
        break;
      }
      case 'taskList': {
        const items = (node.content || []).map((item) => {
          const checked = Boolean(item.attrs?.checked);
          const itemBlocks = renderBlockNodesMd(item.content, `${indent}  `);
          const lines = itemBlocks.split('\n');
          return `${indent}- [${checked ? 'x' : ' '}] ${lines[0] || ''}${lines.slice(1).length ? `\n${lines.slice(1).join('\n')}` : ''}`;
        });
        blocks.push(items.join('\n'));
        break;
      }
      case 'blockquote': {
        const inner = renderBlockNodesMd(node.content);
        const quoted = inner
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        blocks.push(quoted);
        break;
      }
      case 'codeBlock': {
        const lang =
          typeof node.attrs?.language === 'string' ? node.attrs.language : '';
        const codeText = Array.isArray(node.content)
          ? node.content.map((c) => c.text || '').join('')
          : '';
        blocks.push(`\`\`\`${lang}\n${codeText}\n\`\`\``);
        break;
      }
      case 'horizontalRule': {
        blocks.push('---');
        break;
      }
      case 'mathBlock': {
        const latex = typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
        blocks.push(`$$\n${latex}\n$$`);
        break;
      }
      case 'databaseBlock': {
        const db = node.attrs?.data as DatabaseData | undefined;
        if (db && Array.isArray(db.columns) && Array.isArray(db.rows)) {
          const tableMd = renderDatabaseMd(db);
          if (tableMd) blocks.push(tableMd);
        }
        break;
      }
      case 'localImageEmbed': {
        const src = typeof node.attrs?.src === 'string' ? node.attrs.src : '';
        const caption =
          typeof node.attrs?.caption === 'string' ? node.attrs.caption : '';
        if (src) {
          blocks.push(`![${caption || 'image'}](${src})`);
        }
        break;
      }
      case 'pdfQuote': {
        const quote = typeof node.attrs?.quote === 'string' ? node.attrs.quote : '';
        const filePath =
          typeof node.attrs?.filePath === 'string' ? node.attrs.filePath : '';
        const page = Number(node.attrs?.pageNumber || 1);
        const fileName = filePath.split('/').pop() || filePath || 'PDF';
        const qLines = quote
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        blocks.push(`${qLines}\n>\n> — *${fileName} (Halaman ${page})*`);
        break;
      }
      case 'youtubeEmbed': {
        const url = typeof node.attrs?.url === 'string' ? node.attrs.url : '';
        if (url) blocks.push(`[YouTube Video](${url})`);
        break;
      }
      case 'googleDriveEmbed': {
        const url = typeof node.attrs?.url === 'string' ? node.attrs.url : '';
        if (url) blocks.push(`[Google Drive File](${url})`);
        break;
      }
      case 'localPdfEmbed': {
        const src = typeof node.attrs?.src === 'string' ? node.attrs.src : '';
        if (src) blocks.push(`[PDF Lokal: ${src}](${src})`);
        break;
      }
      default: {
        if (Array.isArray(node.content)) {
          const nested = renderBlockNodesMd(node.content, indent);
          if (nested) blocks.push(nested);
        }
      }
    }
  }
  return blocks.join('\n\n');
}

function renderNoteToMarkdown(doc: NoteDocument): string {
  const title = doc.meta.title?.trim() || 'Catatan';
  const body = renderBlockNodesMd(doc.content.content).trim();
  return body ? `# ${title}\n\n${body}\n` : `# ${title}\n`;
}

export async function exportNoteToPdf(
  win: BrowserWindow | null,
  relPath: string,
  rawNoteJson?: string,
): Promise<ExportResult> {
  const lang = getAppLanguage();
  const note = await loadNoteForExport(relPath, rawNoteJson);
  const defaultName = `${sanitizeExportStem(note.meta.title)}.pdf`;

  const saveOptions: Electron.SaveDialogOptions = {
    title: lang === 'en' ? 'Export Note to PDF' : 'Export Catatan ke PDF',
    defaultPath: defaultName,
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
  };

  const result = win
    ? await dialog.showSaveDialog(win, saveOptions)
    : await dialog.showSaveDialog(saveOptions);

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  const html = await renderNoteToPrintHtml(note);
  const tempHtmlPath = path.join(
    os.tmpdir(),
    `nobsidian-export-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.html`,
  );

  let printWin: BrowserWindow | null = null;
  try {
    await fsp.writeFile(tempHtmlPath, html, 'utf-8');

    printWin = new BrowserWindow({
      show: false,
      width: 794,
      height: 1123,
      backgroundColor: '#ffffff',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    await printWin.loadFile(tempHtmlPath);
    await printWin.webContents.executeJavaScript(`
      Promise.all([
        document.fonts ? document.fonts.ready : Promise.resolve(),
        Promise.all(
          Array.from(document.images || []).map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise((res) => {
                  img.addEventListener('load', res, { once: true });
                  img.addEventListener('error', res, { once: true });
                }),
          ),
        ),
      ])
    `);

    const pdfBuffer = await printWin.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      preferCSSPageSize: true,
    });

    await fsp.writeFile(result.filePath, pdfBuffer);
    return { canceled: false, filePath: result.filePath };
  } finally {
    if (printWin && !printWin.isDestroyed()) {
      printWin.destroy();
    }
    try {
      await fsp.unlink(tempHtmlPath);
    } catch {
      // Ignore temp file cleanup errors
    }
  }
}

export async function exportNoteToMarkdown(
  win: BrowserWindow | null,
  relPath: string,
  rawNoteJson?: string,
): Promise<ExportResult> {
  const lang = getAppLanguage();
  const note = await loadNoteForExport(relPath, rawNoteJson);
  const defaultName = `${sanitizeExportStem(note.meta.title)}.md`;

  const saveOptions: Electron.SaveDialogOptions = {
    title: lang === 'en' ? 'Export Note to Markdown' : 'Export Catatan ke Markdown',
    defaultPath: defaultName,
    filters: [{ name: 'Markdown File', extensions: ['md'] }],
  };

  const result = win
    ? await dialog.showSaveDialog(win, saveOptions)
    : await dialog.showSaveDialog(saveOptions);

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  const markdown = renderNoteToMarkdown(note);
  await fsp.writeFile(result.filePath, markdown, 'utf-8');
  return { canceled: false, filePath: result.filePath };
}
