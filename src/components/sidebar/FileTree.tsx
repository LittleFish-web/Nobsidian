import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  clearActiveDrag,
  DRAG_MIME_FILE,
  DRAG_MIME_TREE_NODE,
  getActiveDrag,
  hasTreeDragType,
  parseDraggedTreeNode,
  setActiveDrag,
} from '../../lib/dragTypes';
import { stripKnownExtension } from '../../lib/vaultUrl';
import { useTranslation } from '../../store/useLanguageStore';
import { useUiStore } from '../../store/useUiStore';
import { type DropNodePosition, useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { FileNode } from '../../types/vault';
import { FileKindIcon } from './FileKindIcon';

interface TreeDropIndicator {
  targetPath: string;
  position: DropNodePosition;
}

interface FileTreeNodeProps {
  node: FileNode;
  depth: number;
  draggingPath: string | null;
  dropIndicator: TreeDropIndicator | null;
  onDragStartNode: (path: string) => void;
  onDragEndNode: () => void;
  onUpdateDropIndicator: (indicator: TreeDropIndicator | null) => void;
  onDropOnNode: (targetPath: string, position: DropNodePosition, e: React.DragEvent) => void;
}

function FileTreeNode({
  node,
  depth,
  draggingPath,
  dropIndicator,
  onDragStartNode,
  onDragEndNode,
  onUpdateDropIndicator,
  onDropOnNode,
}: FileTreeNodeProps) {
  const { t } = useTranslation();
  const expandedFolders = useVaultStore((s) => s.expandedFolders);
  const toggleFolder = useVaultStore((s) => s.toggleFolder);
  const expandFolder = useVaultStore((s) => s.expandFolder);
  const trashFileItem = useVaultStore((s) => s.trashFileItem);

  const activePane = useWorkspaceStore((s) => s.activePane);
  const panes = useWorkspaceStore((s) => s.panes);
  const openFile = useWorkspaceStore((s) => s.openFile);
  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);

  const openContextMenu = useUiStore((s) => s.openContextMenu);
  const showToast = useUiStore((s) => s.showToast);

  const hoverExpandTimerRef = useRef<number | null>(null);
  const middleDownRef = useRef(false);
  const deletingRef = useRef(false);

  const isFolder = node.kind === 'folder';
  const isExpanded = Boolean(expandedFolders[node.path]);
  const activeView = panes[activePane];
  const isSelected =
    !isFolder && activeView.type === 'file' && activeView.path === node.path;

  const isDragging = draggingPath === node.path;
  const isDropBefore =
    dropIndicator?.targetPath === node.path && dropIndicator.position === 'before';
  const isDropAfter =
    dropIndicator?.targetPath === node.path && dropIndicator.position === 'after';
  const isDropInside =
    dropIndicator?.targetPath === node.path && dropIndicator.position === 'inside';

  const displayName =
    node.kind === 'note' || node.kind === 'canvas'
      ? stripKnownExtension(node.name)
      : node.name;

  useEffect(() => {
    if (!isDropInside && hoverExpandTimerRef.current !== null) {
      window.clearTimeout(hoverExpandTimerRef.current);
      hoverExpandTimerRef.current = null;
    }
  }, [isDropInside]);

  useEffect(() => {
    return () => {
      if (hoverExpandTimerRef.current !== null) {
        window.clearTimeout(hoverExpandTimerRef.current);
      }
    };
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    if (isFolder) {
      toggleFolder(node.path);
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      openInOppositePane(node.path, node.kind);
    } else {
      openFile(node.path, node.kind);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openContextMenu({ x: e.clientX, y: e.clientY, node });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    middleDownRef.current = !isFolder;
  };

  const handleMouseLeave = () => {
    middleDownRef.current = false;
  };

  const handleAuxClick = (e: React.MouseEvent) => {
    if (e.button !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    const shouldTrash = middleDownRef.current && !isFolder && !deletingRef.current;
    middleDownRef.current = false;
    if (!shouldTrash) return;

    deletingRef.current = true;
    void trashFileItem(node.path)
      .then(() => {
        showToast(t('fileTree.movedToTrash', { name: displayName }), 'info');
      })
      .catch((err) => {
        showToast(
          err instanceof Error ? err.message : t('fileTree.trashError'),
          'error',
        );
      })
      .finally(() => {
        deletingRef.current = false;
      });
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = 'move';
    const treePayload = { path: node.path, kind: node.kind, name: displayName };
    e.dataTransfer.setData(DRAG_MIME_TREE_NODE, JSON.stringify(treePayload));

    if (!isFolder) {
      const filePayload = {
        viewType: 'file' as const,
        path: node.path,
        kind: node.kind,
        name: displayName,
      };
      e.dataTransfer.setData(DRAG_MIME_FILE, JSON.stringify(filePayload));
      setActiveDrag({ treeNode: treePayload, file: filePayload });
    } else {
      setActiveDrag({ treeNode: treePayload, file: null });
    }

    onDragStartNode(node.path);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!hasTreeDragType(e)) return;
    const dragged = getActiveDrag().treeNode;
    if (
      dragged &&
      (dragged.path === node.path || node.path.startsWith(`${dragged.path}/`))
    ) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const ratio = (e.clientY - rect.top) / Math.max(1, rect.height);

    let position: DropNodePosition;
    if (isFolder) {
      if (ratio < 0.25) position = 'before';
      else if (ratio > 0.75) position = 'after';
      else position = 'inside';
    } else {
      position = ratio < 0.5 ? 'before' : 'after';
    }

    if (
      dropIndicator?.targetPath !== node.path ||
      dropIndicator.position !== position
    ) {
      onUpdateDropIndicator({ targetPath: node.path, position });
    }

    if (isFolder && position === 'inside' && !isExpanded) {
      if (hoverExpandTimerRef.current === null) {
        hoverExpandTimerRef.current = window.setTimeout(() => {
          hoverExpandTimerRef.current = null;
          expandFolder(node.path);
        }, 480);
      }
    } else if (hoverExpandTimerRef.current !== null) {
      window.clearTimeout(hoverExpandTimerRef.current);
      hoverExpandTimerRef.current = null;
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!hasTreeDragType(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (hoverExpandTimerRef.current !== null) {
      window.clearTimeout(hoverExpandTimerRef.current);
      hoverExpandTimerRef.current = null;
    }

    const pos =
      dropIndicator?.targetPath === node.path
        ? dropIndicator.position
        : isFolder
          ? 'inside'
          : 'after';
    onDropOnNode(node.path, pos, e);
  };

  return (
    <div className="relative">
      {isDropBefore && (
        <div
          style={{ left: `${depth * 14 + 10}px` }}
          className="pointer-events-none absolute -top-[1.5px] right-1.5 z-10 flex items-center"
        >
          <span className="h-2 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
          <div className="h-[2.5px] flex-1 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
        </div>
      )}

      <button
        type="button"
        draggable
        onClick={handleClick}
        onMouseDown={handleMouseDown}
        onMouseLeave={handleMouseLeave}
        onAuxClick={handleAuxClick}
        onContextMenu={handleContextMenu}
        onDragStart={handleDragStart}
        onDragEnd={onDragEndNode}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        title={node.path}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        className={`group flex w-full items-center gap-1.5 rounded-lg pr-2 py-1 text-left text-[13px] transition-all duration-150 ${
          isDragging
            ? 'scale-[0.98] bg-[var(--bg-active)] opacity-45 ring-1 ring-[var(--accent)]/40 shadow-sm'
            : isDropInside
              ? 'scale-[1.01] bg-[var(--accent-soft)] text-[var(--text-primary)] ring-1 ring-[var(--accent)]/60'
              : isSelected
                ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-medium'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
        } ${isDropBefore ? 'translate-y-[2px]' : isDropAfter ? '-translate-y-[2px]' : ''}`}
      >
        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
          {isFolder ? (
            <ChevronRight
              className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform duration-200 ${
                isExpanded ? 'rotate-90' : ''
              }`}
            />
          ) : null}
        </span>
        <FileKindIcon
          kind={node.kind}
          open={isFolder && isExpanded}
          className="h-4 w-4 shrink-0"
        />
        <span className="truncate">{displayName}</span>
        {node.kind === 'pdf' && (
          <span className="ml-auto rounded px-1 text-[10px] font-medium uppercase tracking-wide text-rose-500/80">
            PDF
          </span>
        )}
        {node.kind === 'canvas' && (
          <span className="ml-auto rounded px-1 text-[10px] font-medium uppercase tracking-wide text-violet-500/80">
            Canvas
          </span>
        )}
      </button>

      {isDropAfter && (
        <div
          style={{ left: `${depth * 14 + 10}px` }}
          className="pointer-events-none absolute -bottom-[1.5px] right-1.5 z-10 flex items-center"
        >
          <span className="h-2 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
          <div className="h-[2.5px] flex-1 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
        </div>
      )}

      {isFolder && node.children && (
        <div
          className="nobsidian-collapsible"
          data-open={isExpanded ? 'true' : 'false'}
          aria-hidden={!isExpanded}
        >
          <div className="nobsidian-collapsible-inner">
            {node.children.length === 0 ? (
              <div
                style={{ paddingLeft: `${(depth + 1) * 14 + 26}px` }}
                className="py-1 text-xs italic text-[var(--text-muted)]"
              >
                {t('fileTree.emptyFolder')}
              </div>
            ) : (
              node.children.map((child) => (
                <FileTreeNode
                  key={child.path}
                  node={child}
                  depth={depth + 1}
                  draggingPath={draggingPath}
                  dropIndicator={dropIndicator}
                  onDragStartNode={onDragStartNode}
                  onDragEndNode={onDragEndNode}
                  onUpdateDropIndicator={onUpdateDropIndicator}
                  onDropOnNode={onDropOnNode}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function FileTree() {
  const { t } = useTranslation();
  const tree = useVaultStore((s) => s.tree);
  const reorderOrMoveNode = useVaultStore((s) => s.reorderOrMoveNode);
  const openContextMenu = useUiStore((s) => s.openContextMenu);
  const showToast = useUiStore((s) => s.showToast);

  const [draggingPath, setDraggingPath] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<TreeDropIndicator | null>(null);
  const [rootDropActive, setRootDropActive] = useState(false);

  const clearDragState = () => {
    setDraggingPath(null);
    setDropIndicator(null);
    setRootDropActive(false);
    clearActiveDrag();
  };

  useEffect(() => {
    const handleGlobalEnd = () => {
      clearDragState();
    };
    window.addEventListener('dragend', handleGlobalEnd);
    window.addEventListener('drop', handleGlobalEnd);
    return () => {
      window.removeEventListener('dragend', handleGlobalEnd);
      window.removeEventListener('drop', handleGlobalEnd);
    };
  }, []);

  const handleEmptyContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    openContextMenu({ x: e.clientX, y: e.clientY, node: null });
  };

  const handleDropOnNode = (
    targetPath: string,
    position: DropNodePosition,
    e: React.DragEvent,
  ) => {
    const dragged = parseDraggedTreeNode(e);
    clearDragState();
    if (!dragged) return;
    void reorderOrMoveNode(dragged.path, targetPath, position).catch((err) => {
      showToast(
        err instanceof Error ? err.message : t('fileTree.moveError'),
        'error',
      );
    });
  };

  const handleRootDragOver = (e: React.DragEvent) => {
    if (!hasTreeDragType(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropIndicator(null);
    setRootDropActive(true);
  };

  const handleRootDrop = (e: React.DragEvent) => {
    if (!hasTreeDragType(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const dragged = parseDraggedTreeNode(e);
    clearDragState();
    if (!dragged) return;
    void reorderOrMoveNode(dragged.path, null, 'inside').catch((err) => {
      showToast(
        err instanceof Error ? err.message : t('fileTree.moveRootError'),
        'error',
      );
    });
  };

  return (
    <div
      onContextMenu={handleEmptyContextMenu}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setDropIndicator(null);
          setRootDropActive(false);
        }
      }}
      className="flex flex-1 flex-col overflow-y-auto px-2 py-2"
    >
      {tree.length === 0 ? (
        <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
          {t('fileTree.emptyVault')}
        </div>
      ) : (
        <div className="space-y-0.5">
          {tree.map((node) => (
            <FileTreeNode
              key={node.path}
              node={node}
              depth={0}
              draggingPath={draggingPath}
              dropIndicator={dropIndicator}
              onDragStartNode={setDraggingPath}
              onDragEndNode={clearDragState}
              onUpdateDropIndicator={(indicator) => {
                setRootDropActive(false);
                setDropIndicator(indicator);
              }}
              onDropOnNode={handleDropOnNode}
            />
          ))}
        </div>
      )}

      {/* Root drop zone at bottom so nested items can be dragged back to root */}
      <div
        onDragOver={handleRootDragOver}
        onDrop={handleRootDrop}
        className={`mt-2 min-h-[44px] flex-1 rounded-lg transition-all duration-150 ${
          rootDropActive
            ? 'border border-dashed border-[var(--accent)]/70 bg-[var(--accent-soft)]'
            : ''
        }`}
      />
    </div>
  );
}
