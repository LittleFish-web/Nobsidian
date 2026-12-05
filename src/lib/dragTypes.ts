import type { FileKind } from '../types/vault';
import type { PaneId } from '../types/workspace';

export const DRAG_MIME_FILE = 'application/x-nobsidian-file';
export const DRAG_MIME_TREE_NODE = 'application/x-nobsidian-tree-node';

export type DraggedFilePayload =
  | {
      viewType: 'file';
      path: string;
      kind: FileKind;
      name: string;
      sourcePaneId?: PaneId;
    }
  | {
      viewType: 'graph';
      name: string;
      sourcePaneId: PaneId;
    };

export interface DraggedTreeNodePayload {
  path: string;
  kind: FileKind;
  name: string;
}

interface ActiveDragState {
  file: DraggedFilePayload | null;
  treeNode: DraggedTreeNodePayload | null;
}

let activeDrag: ActiveDragState = {
  file: null,
  treeNode: null,
};

export function setActiveDrag(next: Partial<ActiveDragState>): void {
  activeDrag = {
    file: next.file ?? null,
    treeNode: next.treeNode ?? null,
  };
}

export function getActiveDrag(): ActiveDragState {
  return activeDrag;
}

export function clearActiveDrag(): void {
  activeDrag = { file: null, treeNode: null };
}

export function hasFileDragType(e: React.DragEvent): boolean {
  if (activeDrag.file) return true;
  return Array.from(e.dataTransfer?.types || []).includes(DRAG_MIME_FILE);
}

export function hasTreeDragType(e: React.DragEvent): boolean {
  if (activeDrag.treeNode) return true;
  return Array.from(e.dataTransfer?.types || []).includes(DRAG_MIME_TREE_NODE);
}

export function parseDraggedFile(e: React.DragEvent): DraggedFilePayload | null {
  try {
    const raw = e.dataTransfer?.getData(DRAG_MIME_FILE);
    if (raw) {
      return JSON.parse(raw) as DraggedFilePayload;
    }
  } catch {
    // Fallback to activeDrag below
  }
  return activeDrag.file;
}

export function parseDraggedTreeNode(e: React.DragEvent): DraggedTreeNodePayload | null {
  try {
    const raw = e.dataTransfer?.getData(DRAG_MIME_TREE_NODE);
    if (raw) {
      return JSON.parse(raw) as DraggedTreeNodePayload;
    }
  } catch {
    // Fallback to activeDrag below
  }
  return activeDrag.treeNode;
}
