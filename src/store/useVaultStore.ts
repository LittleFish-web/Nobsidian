import { create } from 'zustand';
import {
  applyTemplatePlaceholders,
  createDailyNoteDocument,
  createEmptyNote,
  getLocalDateString,
  parseNoteJson,
} from '../lib/noteUtils';
import { createEmptyCanvasDocument } from '../lib/canvasUtils';
import {
  getBaseName,
  getParentDir,
  joinRelPath,
  sanitizeFileStem,
  stripKnownExtension,
} from '../lib/vaultUrl';
import { NOTE_SCHEMA_VERSION, type NoteDocument } from '../types/note';
import type { FileNode, VaultInfo } from '../types/vault';
import { useWorkspaceStore } from './useWorkspaceStore';

function flattenTree(nodes: FileNode[]): FileNode[] {
  const result: FileNode[] = [];
  for (const node of nodes) {
    result.push(node);
    if (node.children && node.children.length > 0) {
      result.push(...flattenTree(node.children));
    }
  }
  return result;
}

function getChildrenInDir(tree: FileNode[], dirPath: string): FileNode[] {
  if (!dirPath) return tree;
  const parts = dirPath.split('/').filter(Boolean);
  let current = tree;
  for (const part of parts) {
    const folder = current.find(
      (n) => n.kind === 'folder' && n.name === part,
    );
    if (!folder || !folder.children) return [];
    current = folder.children;
  }
  return current;
}

async function readVaultOrderSafe(): Promise<Record<string, string[]>> {
  try {
    return await window.nobsidian.readVaultOrder();
  } catch {
    return {};
  }
}

async function writeVaultOrderSafe(order: Record<string, string[]>): Promise<void> {
  await window.nobsidian.writeFile('.vault-order.json', JSON.stringify(order, null, 2));
}

export type DropNodePosition = 'before' | 'after' | 'inside';

interface VaultState {
  vault: VaultInfo | null;
  tree: FileNode[];
  flatItems: FileNode[];
  flatFiles: FileNode[];
  notes: FileNode[];
  templates: FileNode[];
  vaultOrder: Record<string, string[]>;
  expandedFolders: Record<string, boolean>;
  loading: boolean;
  initialized: boolean;
  error: string | null;
  noteRevision: number;
  externalUpdate: { relPath: string; nonce: number } | null;

  initVault: () => Promise<void>;
  notifyNoteSaved: () => void;
  notifyExternalNoteUpdate: (relPath: string) => void;
  selectVault: () => Promise<VaultInfo | null>;
  refreshTree: () => Promise<void>;
  toggleFolder: (folderPath: string) => void;
  expandFolder: (folderPath: string) => void;

  createNote: (title: string, parentDir?: string) => Promise<string>;
  createCanvas: (title: string, parentDir?: string) => Promise<string>;
  createFolder: (name: string, parentDir?: string) => Promise<string>;
  renameItem: (oldPath: string, newName: string) => Promise<string>;
  deleteItem: (targetPath: string) => Promise<void>;
  trashFileItem: (targetPath: string) => Promise<void>;
  reorderOrMoveNode: (
    sourcePath: string,
    targetPath: string | null,
    position: DropNodePosition,
  ) => Promise<void>;
  openOrCreateDailyNote: (targetPane?: 'left' | 'right') => Promise<string>;
  createNoteFromTemplate: (
    templatePath: string,
    title: string,
    parentDir?: string,
  ) => Promise<string>;
  seedStarterTemplates: () => Promise<void>;
  resolveNoteByWikilink: (target: string) => FileNode | null;
  ensureWikilinkNote: (target: string) => Promise<string>;
}

export const useVaultStore = create<VaultState>((set, get) => ({
  vault: null,
  tree: [],
  flatItems: [],
  flatFiles: [],
  notes: [],
  templates: [],
  vaultOrder: {},
  expandedFolders: { 'Daily Notes': true, _templates: false },
  loading: false,
  initialized: false,
  error: null,
  noteRevision: 0,
  externalUpdate: null,

  notifyNoteSaved: () => set((s) => ({ noteRevision: s.noteRevision + 1 })),
  notifyExternalNoteUpdate: (relPath) =>
    set((s) => ({
      noteRevision: s.noteRevision + 1,
      externalUpdate: { relPath, nonce: Date.now() },
    })),

  initVault: async () => {
    set({ loading: true, error: null });
    try {
      const vault = await window.nobsidian.getCurrentVault();
      set({ vault, initialized: true });
      if (vault) {
        await get().refreshTree();
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Gagal memuat Vault.',
        initialized: true,
      });
    } finally {
      set({ loading: false });
    }
  },

  selectVault: async () => {
    set({ loading: true, error: null });
    try {
      const selected = await window.nobsidian.selectVaultFolder();
      if (!selected) {
        return null;
      }
      useWorkspaceStore.getState().resetWorkspace();
      set({ vault: selected, expandedFolders: { 'Daily Notes': true } });
      await get().refreshTree();
      return selected;
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Gagal memilih Vault.',
      });
      return null;
    } finally {
      set({ loading: false });
    }
  },

  refreshTree: async () => {
    if (!get().vault) return;
    const [tree, vaultOrder] = await Promise.all([
      window.nobsidian.readDirTree(),
      readVaultOrderSafe(),
    ]);
    const flatItems = flattenTree(tree);
    const flatFiles = flatItems.filter((item) => item.kind !== 'folder');
    const notes = flatFiles.filter((item) => item.kind === 'note');
    const templates = notes.filter(
      (item) =>
        item.path.toLowerCase().startsWith('_templates/') ||
        item.path.toLowerCase() === '_templates',
    );
    set({ tree, flatItems, flatFiles, notes, templates, vaultOrder });
  },

  toggleFolder: (folderPath) => {
    set((state) => ({
      expandedFolders: {
        ...state.expandedFolders,
        [folderPath]: !state.expandedFolders[folderPath],
      },
    }));
  },

  expandFolder: (folderPath) => {
    if (!folderPath) return;
    const parts = folderPath.split('/').filter(Boolean);
    const updates: Record<string, boolean> = {};
    let current = '';
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      updates[current] = true;
    }
    set((state) => ({
      expandedFolders: { ...state.expandedFolders, ...updates },
    }));
  },

  createNote: async (title, parentDir = '') => {
    const cleanStem = sanitizeFileStem(stripKnownExtension(title)) || 'Catatan Baru';
    const existingPaths = new Set(get().flatItems.map((n) => n.path.toLowerCase()));

    let candidateStem = cleanStem;
    let counter = 1;
    let relPath = joinRelPath(parentDir, `${candidateStem}.note.json`);
    while (existingPaths.has(relPath.toLowerCase())) {
      candidateStem = `${cleanStem} ${counter}`;
      relPath = joinRelPath(parentDir, `${candidateStem}.note.json`);
      counter += 1;
    }

    const doc = createEmptyNote(title.trim() || candidateStem);
    await window.nobsidian.writeFile(relPath, JSON.stringify(doc, null, 2));
    if (parentDir) {
      get().expandFolder(parentDir);
    }
    await get().refreshTree();
    return relPath;
  },

  createCanvas: async (title, parentDir = '') => {
    const cleanStem = sanitizeFileStem(stripKnownExtension(title)) || 'Canvas Baru';
    const existingPaths = new Set(get().flatItems.map((n) => n.path.toLowerCase()));

    let candidateStem = cleanStem;
    let counter = 1;
    let relPath = joinRelPath(parentDir, `${candidateStem}.canvas.json`);
    while (existingPaths.has(relPath.toLowerCase())) {
      candidateStem = `${cleanStem} ${counter}`;
      relPath = joinRelPath(parentDir, `${candidateStem}.canvas.json`);
      counter += 1;
    }

    const doc = createEmptyCanvasDocument();
    await window.nobsidian.writeFile(relPath, JSON.stringify(doc, null, 2));
    if (parentDir) {
      get().expandFolder(parentDir);
    }
    await get().refreshTree();
    return relPath;
  },

  createFolder: async (name, parentDir = '') => {
    const cleanName = sanitizeFileStem(name) || 'Folder Baru';
    const relPath = joinRelPath(parentDir, cleanName);
    await window.nobsidian.createFolder(relPath);
    if (parentDir) {
      get().expandFolder(parentDir);
    }
    get().expandFolder(relPath);
    await get().refreshTree();
    return relPath;
  },

  renameItem: async (oldPath, newName) => {
    const item = get().flatItems.find((n) => n.path === oldPath);
    const parent = oldPath.includes('/')
      ? oldPath.slice(0, oldPath.lastIndexOf('/'))
      : '';
    const cleanInput = sanitizeFileStem(newName);
    if (!cleanInput) {
      throw new Error('Nama baru tidak boleh kosong.');
    }

    let finalName = cleanInput;
    if (item && item.kind !== 'folder') {
      const ext = item.extension || '';
      if (ext && !finalName.toLowerCase().endsWith(ext.toLowerCase())) {
        finalName = `${stripKnownExtension(finalName)}${ext}`;
      }
    }

    const newPath = joinRelPath(parent, finalName);
    await window.nobsidian.renamePath(oldPath, newPath);

    // Keep note internal title synced when renaming a note file
    if (item?.kind === 'note') {
      try {
        const raw = await window.nobsidian.readFile(newPath);
        const doc = parseNoteJson(raw, stripKnownExtension(finalName));
        doc.meta.title = stripKnownExtension(finalName);
        doc.meta.updatedAt = new Date().toISOString();
        await window.nobsidian.writeFile(newPath, JSON.stringify(doc, null, 2));
      } catch {
        // Non-fatal if JSON parse fails
      }
    }

    useWorkspaceStore.getState().handlePathRenamed(oldPath, newPath);

    // Keep .vault-order.json updated if custom order exists
    const nextOrder = { ...get().vaultOrder };
    let orderChanged = false;
    const oldName = getBaseName(oldPath);
    const newBase = getBaseName(newPath);
    if (Array.isArray(nextOrder[parent])) {
      nextOrder[parent] = nextOrder[parent].map((name) =>
        name === oldName ? newBase : name,
      );
      orderChanged = true;
    }
    if (item?.kind === 'folder') {
      for (const key of Object.keys(nextOrder)) {
        if (key === oldPath || key.startsWith(`${oldPath}/`)) {
          const updatedKey = `${newPath}${key.slice(oldPath.length)}`;
          nextOrder[updatedKey] = nextOrder[key];
          delete nextOrder[key];
          orderChanged = true;
        }
      }
    }
    if (orderChanged) {
      await writeVaultOrderSafe(nextOrder);
    }

    await get().refreshTree();
    return newPath;
  },

  deleteItem: async (targetPath) => {
    await window.nobsidian.deletePath(targetPath);
    useWorkspaceStore.getState().handlePathDeleted(targetPath);

    const nextOrder = { ...get().vaultOrder };
    let orderChanged = false;
    const parent = getParentDir(targetPath);
    const targetName = getBaseName(targetPath);
    if (Array.isArray(nextOrder[parent])) {
      nextOrder[parent] = nextOrder[parent].filter((name) => name !== targetName);
      orderChanged = true;
    }
    for (const key of Object.keys(nextOrder)) {
      if (key === targetPath || key.startsWith(`${targetPath}/`)) {
        delete nextOrder[key];
        orderChanged = true;
      }
    }
    if (orderChanged) {
      await writeVaultOrderSafe(nextOrder);
    }

    await get().refreshTree();
  },

  trashFileItem: async (targetPath) => {
    await window.nobsidian.trashFile(targetPath);
    useWorkspaceStore.getState().handlePathDeleted(targetPath);

    const nextOrder = { ...get().vaultOrder };
    let orderChanged = false;
    const parent = getParentDir(targetPath);
    const targetName = getBaseName(targetPath);
    if (Array.isArray(nextOrder[parent])) {
      const filtered = nextOrder[parent].filter((name) => name !== targetName);
      if (filtered.length !== nextOrder[parent].length) {
        nextOrder[parent] = filtered;
        orderChanged = true;
      }
    }
    if (orderChanged) {
      await writeVaultOrderSafe(nextOrder);
    }

    await get().refreshTree();
    get().notifyNoteSaved();
  },

  reorderOrMoveNode: async (sourcePath, targetPath, position) => {
    if (!sourcePath) return;
    if (targetPath && (sourcePath === targetPath || targetPath.startsWith(`${sourcePath}/`))) {
      return;
    }

    const sourceItem = get().flatItems.find((n) => n.path === sourcePath);
    if (!sourceItem) return;

    const sourceDir = getParentDir(sourcePath);
    const sourceName = getBaseName(sourcePath);

    const destDir =
      targetPath === null
        ? ''
        : position === 'inside'
          ? targetPath
          : getParentDir(targetPath);

    if (sourceDir === destDir && position === 'inside') {
      return;
    }

    const nextOrder: Record<string, string[]> = { ...get().vaultOrder };
    let movedPath = sourcePath;

    if (sourceDir !== destDir) {
      movedPath = joinRelPath(destDir, sourceName);
      await window.nobsidian.renamePath(sourcePath, movedPath);
      useWorkspaceStore.getState().handlePathRenamed(sourcePath, movedPath);

      // Remove from source directory's custom order
      if (Array.isArray(nextOrder[sourceDir])) {
        nextOrder[sourceDir] = nextOrder[sourceDir].filter((n) => n !== sourceName);
      }

      // Remap subfolder order keys if moving a folder
      if (sourceItem.kind === 'folder') {
        for (const key of Object.keys(nextOrder)) {
          if (key === sourcePath || key.startsWith(`${sourcePath}/`)) {
            const updatedKey = `${movedPath}${key.slice(sourcePath.length)}`;
            nextOrder[updatedKey] = nextOrder[key];
            delete nextOrder[key];
          }
        }
      }
    }

    // Build updated ordering for destination directory from current visible siblings
    const currentDestNames = getChildrenInDir(get().tree, destDir)
      .map((n) => n.name)
      .filter((n) => n !== sourceName);

    if (targetPath === null || position === 'inside') {
      nextOrder[destDir] = [...currentDestNames, sourceName];
    } else {
      const targetName = getBaseName(targetPath);
      const targetIdx = currentDestNames.indexOf(targetName);
      if (targetIdx === -1) {
        nextOrder[destDir] = [...currentDestNames, sourceName];
      } else {
        const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
        const updated = [...currentDestNames];
        updated.splice(insertIdx, 0, sourceName);
        nextOrder[destDir] = updated;
      }
    }

    await writeVaultOrderSafe(nextOrder);
    if (destDir) {
      get().expandFolder(destDir);
    }
    await get().refreshTree();
  },

  openOrCreateDailyNote: async (targetPane) => {
    const dateStr = getLocalDateString();
    const relPath = `Daily Notes/${dateStr}.note.json`;
    const exists = get().notes.some(
      (n) => n.path.toLowerCase() === relPath.toLowerCase(),
    );

    if (!exists) {
      const doc = createDailyNoteDocument(dateStr);
      await window.nobsidian.writeFile(relPath, JSON.stringify(doc, null, 2));
      get().expandFolder('Daily Notes');
      await get().refreshTree();
    }

    useWorkspaceStore.getState().openFile(relPath, 'note', targetPane);
    return relPath;
  },

  createNoteFromTemplate: async (templatePath, title, parentDir = '') => {
    const raw = await window.nobsidian.readFile(templatePath);
    const cleanTitle = title.trim() || 'Catatan dari Template';
    const templateDoc = parseNoteJson(raw, cleanTitle);
    const hydrated = applyTemplatePlaceholders(templateDoc, {
      title: cleanTitle,
      date: getLocalDateString(),
    });

    const cleanStem = sanitizeFileStem(stripKnownExtension(cleanTitle)) || 'Catatan Baru';
    const existingPaths = new Set(get().flatItems.map((n) => n.path.toLowerCase()));
    let candidateStem = cleanStem;
    let counter = 1;
    let relPath = joinRelPath(parentDir, `${candidateStem}.note.json`);
    while (existingPaths.has(relPath.toLowerCase())) {
      candidateStem = `${cleanStem} ${counter}`;
      relPath = joinRelPath(parentDir, `${candidateStem}.note.json`);
      counter += 1;
    }

    await window.nobsidian.writeFile(relPath, JSON.stringify(hydrated, null, 2));
    if (parentDir) {
      get().expandFolder(parentDir);
    }
    await get().refreshTree();
    return relPath;
  },

  seedStarterTemplates: async () => {
    const now = new Date().toISOString();
    const meetingNote: NoteDocument = {
      schemaVersion: NOTE_SCHEMA_VERSION,
      type: 'nobsidian-note',
      meta: {
        id: 'template-meeting',
        title: 'Template Catatan Rapat',
        createdAt: now,
        updatedAt: now,
        tags: ['template', 'meeting'],
      },
      links: [],
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: '{{title}} ({{date}})' }],
          },
          {
            type: 'heading',
            attrs: { level: 3 },
            content: [{ type: 'text', text: 'Agenda' }],
          },
          {
            type: 'bulletList',
            content: [
              {
                type: 'listItem',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Topik 1' }] }],
              },
            ],
          },
          {
            type: 'heading',
            attrs: { level: 3 },
            content: [{ type: 'text', text: 'Action Items' }],
          },
          {
            type: 'taskList',
            content: [
              {
                type: 'taskItem',
                attrs: { checked: false },
                content: [
                  { type: 'paragraph', content: [{ type: 'text', text: 'Tindak lanjut...' }] },
                ],
              },
            ],
          },
        ],
      },
    };

    const studyNote: NoteDocument = {
      schemaVersion: NOTE_SCHEMA_VERSION,
      type: 'nobsidian-note',
      meta: {
        id: 'template-study',
        title: 'Template Ringkasan Materi',
        createdAt: now,
        updatedAt: now,
        tags: ['template', 'study'],
      },
      links: [],
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Konsep Utama — {{title}}' }],
          },
          {
            type: 'blockquote',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Ringkasan singkat materi pada {{date}}.' }],
              },
            ],
          },
          {
            type: 'heading',
            attrs: { level: 3 },
            content: [{ type: 'text', text: 'Poin Penting' }],
          },
          { type: 'paragraph' },
        ],
      },
    };

    await window.nobsidian.createFolder('_templates');
    await window.nobsidian.writeFile(
      '_templates/Catatan Rapat.note.json',
      JSON.stringify(meetingNote, null, 2),
    );
    await window.nobsidian.writeFile(
      '_templates/Ringkasan Materi.note.json',
      JSON.stringify(studyNote, null, 2),
    );
    get().expandFolder('_templates');
    await get().refreshTree();
  },

  resolveNoteByWikilink: (target) => {
    const clean = target.trim().replace(/\.note\.json$/i, '').toLowerCase();
    if (!clean) return null;
    const notes = get().notes;

    // 1. Exact relative path match
    const byPath = notes.find(
      (n) =>
        n.path.toLowerCase() === clean ||
        n.path.toLowerCase() === `${clean}.note.json`,
    );
    if (byPath) return byPath;

    // 2. Basename match
    const byName = notes.find(
      (n) => stripKnownExtension(n.name).toLowerCase() === clean,
    );
    return byName || null;
  },

  ensureWikilinkNote: async (target) => {
    const existing = get().resolveNoteByWikilink(target);
    if (existing) return existing.path;
    return get().createNote(target);
  },
}));
