import { useEffect, useRef } from 'react';
import {
  Columns2,
  FileCode2,
  FilePlus2,
  FileText,
  FolderPlus,
  LayoutTemplate,
  Pencil,
  Shapes,
  Trash2,
} from 'lucide-react';
import { exportNoteFile } from '../../lib/exportClient';
import { getParentDir } from '../../lib/vaultUrl';
import { useTranslation } from '../../store/useLanguageStore';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

export function ContextMenu() {
  const { t } = useTranslation();
  const contextMenu = useUiStore((s) => s.contextMenu);
  const closeContextMenu = useUiStore((s) => s.closeContextMenu);
  const openPrompt = useUiStore((s) => s.openPrompt);
  const openTemplateModal = useUiStore((s) => s.openTemplateModal);
  const showToast = useUiStore((s) => s.showToast);

  const createNote = useVaultStore((s) => s.createNote);
  const createCanvas = useVaultStore((s) => s.createCanvas);
  const createFolder = useVaultStore((s) => s.createFolder);
  const renameItem = useVaultStore((s) => s.renameItem);
  const deleteItem = useVaultStore((s) => s.deleteItem);

  const openFile = useWorkspaceStore((s) => s.openFile);
  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeContextMenu();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeContextMenu();
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [contextMenu, closeContextMenu]);

  if (!contextMenu) return null;

  const { node } = contextMenu;
  const targetDir = node
    ? node.kind === 'folder'
      ? node.path
      : getParentDir(node.path)
    : '';

  const clampedX = Math.min(contextMenu.x, window.innerWidth - 230);
  const clampedY = Math.min(contextMenu.y, window.innerHeight - 280);

  const handleNewNote = () => {
    openPrompt({
      mode: 'input',
      title: t('context.newNoteTitle'),
      description: targetDir
        ? t('context.locationFolder', { dir: targetDir })
        : t('context.locationRoot'),
      placeholder: t('context.noteTitlePlaceholder'),
      confirmLabel: t('context.createNoteBtn'),
      onConfirm: async (val) => {
        const createdPath = await createNote(val, targetDir);
        openFile(createdPath, 'note');
      },
    });
  };

  const handleNewCanvas = () => {
    openPrompt({
      mode: 'input',
      title: t('context.newCanvasTitle'),
      description: targetDir
        ? t('context.locationFolder', { dir: targetDir })
        : t('context.locationRoot'),
      placeholder: t('context.canvasPlaceholder'),
      confirmLabel: t('context.createCanvasBtn'),
      onConfirm: async (val) => {
        const createdPath = await createCanvas(val, targetDir);
        openFile(createdPath, 'canvas');
      },
    });
  };

  const handleNewFolder = () => {
    openPrompt({
      mode: 'input',
      title: t('context.newFolderTitle'),
      description: targetDir
        ? t('context.insideFolder', { dir: targetDir })
        : t('context.insideRoot'),
      placeholder: t('context.folderPlaceholder'),
      confirmLabel: t('context.createFolderBtn'),
      onConfirm: async (val) => {
        await createFolder(val, targetDir);
      },
    });
  };

  const handleRename = () => {
    if (!node) return;
    const initial =
      node.kind === 'note'
        ? node.name.replace(/\.note\.json$/i, '')
        : node.kind === 'canvas'
          ? node.name.replace(/\.canvas\.json$/i, '')
          : node.name;
    openPrompt({
      mode: 'input',
      title:
        node.kind === 'folder'
          ? t('context.renameTitleFolder')
          : t('context.renameTitleFile'),
      initialValue: initial,
      placeholder: t('context.newNamePlaceholder'),
      confirmLabel: t('context.saveNameBtn'),
      onConfirm: async (val) => {
        try {
          await renameItem(node.path, val);
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : t('context.renameError'),
            'error',
          );
        }
      },
    });
  };

  const handleDelete = () => {
    if (!node) return;
    openPrompt({
      mode: 'confirm',
      title: t('context.deleteTitle', { name: node.name }),
      description:
        node.kind === 'folder'
          ? t('context.deleteFolderDesc')
          : t('context.deleteFileDesc'),
      confirmLabel: t('common.delete'),
      danger: true,
      onConfirm: async () => {
        await deleteItem(node.path);
        showToast(t('context.deletedToast', { name: node.name }), 'info');
      },
    });
  };

  return (
    <div
      ref={menuRef}
      style={{ top: clampedY, left: clampedX }}
      className="fixed z-50 w-56 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 shadow-xl text-sm"
    >
      <button
        type="button"
        onClick={handleNewNote}
        className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--bg-hover)]"
      >
        <FilePlus2 className="h-4 w-4 text-[var(--text-secondary)]" />
        <span>{t('context.menuNewNote')}</span>
      </button>
      <button
        type="button"
        onClick={handleNewCanvas}
        className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--bg-hover)]"
      >
        <Shapes className="h-4 w-4 text-violet-500" />
        <span>{t('context.menuNewCanvas')}</span>
      </button>
      <button
        type="button"
        onClick={() => openTemplateModal(targetDir)}
        className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--bg-hover)]"
      >
        <LayoutTemplate className="h-4 w-4 text-[var(--text-secondary)]" />
        <span>{t('context.menuFromTemplate')}</span>
      </button>
      <button
        type="button"
        onClick={handleNewFolder}
        className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--bg-hover)]"
      >
        <FolderPlus className="h-4 w-4 text-[var(--text-secondary)]" />
        <span>{t('context.menuNewFolder')}</span>
      </button>

      {node && node.kind !== 'folder' && (
        <>
          <div className="my-1 border-t border-[var(--border-subtle)]" />
          <button
            type="button"
            onClick={() => {
              openInOppositePane(node.path, node.kind);
              closeContextMenu();
            }}
            className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--bg-hover)]"
          >
            <Columns2 className="h-4 w-4 text-[var(--text-secondary)]" />
            <span>{t('common.splitView')}</span>
          </button>
          {node.kind === 'note' && (
            <>
              <button
                type="button"
                onClick={() => {
                  const targetPath = node.path;
                  closeContextMenu();
                  void exportNoteFile('pdf', targetPath);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--bg-hover)]"
              >
                <FileText className="h-4 w-4 text-rose-500" />
                <span>{t('context.menuExportPdf')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetPath = node.path;
                  closeContextMenu();
                  void exportNoteFile('md', targetPath);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--bg-hover)]"
              >
                <FileCode2 className="h-4 w-4 text-sky-500" />
                <span>{t('context.menuExportMd')}</span>
              </button>
            </>
          )}
        </>
      )}

      {node && (
        <>
          <div className="my-1 border-t border-[var(--border-subtle)]" />
          <button
            type="button"
            onClick={handleRename}
            className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--bg-hover)]"
          >
            <Pencil className="h-4 w-4 text-[var(--text-secondary)]" />
            <span>{t('context.menuRename')}</span>
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-rose-500 hover:bg-rose-500/10"
          >
            <Trash2 className="h-4 w-4" />
            <span>{t('context.menuDelete')}</span>
          </button>
        </>
      )}
    </div>
  );
}
