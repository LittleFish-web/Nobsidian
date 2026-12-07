import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { GripVertical } from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';

interface BlockInfo {
  index: number;
  pos: number;
  endPos: number;
  dom: HTMLElement;
  rect: DOMRect;
}

interface HoveredBlock {
  index: number;
  pos: number;
  endPos: number;
  top: number;
  height: number;
}

interface DropLineState {
  insertPos: number;
  top: number;
}

interface BlockDragHandleProps {
  editor: Editor | null;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

function collectTopLevelBlocks(editor: Editor): BlockInfo[] {
  const doc = editor.state.doc;
  const view = editor.view;
  const blocks: BlockInfo[] = [];

  doc.forEach((node, offset, index) => {
    const domNode = view.nodeDOM(offset);
    if (domNode instanceof HTMLElement) {
      blocks.push({
        index,
        pos: offset,
        endPos: offset + node.nodeSize,
        dom: domNode,
        rect: domNode.getBoundingClientRect(),
      });
    }
  });

  return blocks;
}

export function BlockDragHandle({ editor, containerRef }: BlockDragHandleProps) {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState<HoveredBlock | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dropLine, setDropLine] = useState<DropLineState | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);

  const draggingBlockRef = useRef<{
    index: number;
    pos: number;
    endPos: number;
    dom: HTMLElement;
  } | null>(null);
  const dropLineRef = useRef<DropLineState | null>(null);

  dropLineRef.current = dropLine;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !editor) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (draggingBlockRef.current) return;

      const blocks = collectTopLevelBlocks(editor);
      if (blocks.length === 0) {
        setHovered(null);
        return;
      }

      const matched = blocks.find(
        (b) => e.clientY >= b.rect.top - 6 && e.clientY <= b.rect.bottom + 6,
      );

      if (!matched) {
        setHovered(null);
        return;
      }

      const containerRect = container.getBoundingClientRect();
      setHovered({
        index: matched.index,
        pos: matched.pos,
        endPos: matched.endPos,
        top: matched.rect.top - containerRect.top,
        height: matched.rect.height,
      });
    };

    const handleMouseLeave = (e: MouseEvent) => {
      if (draggingBlockRef.current) return;
      if (!container.contains(e.relatedTarget as Node | null)) {
        setHovered(null);
      }
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [editor, containerRef]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!editor || !hovered || !containerRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const blocks = collectTopLevelBlocks(editor);
    const source = blocks.find((b) => b.index === hovered.index);
    if (!source) return;

    source.dom.setAttribute('data-block-dragging', 'true');
    draggingBlockRef.current = {
      index: source.index,
      pos: source.pos,
      endPos: source.endPos,
      dom: source.dom,
    };
    setDraggingIndex(source.index);
    setGhostPos({ x: e.clientX, y: e.clientY });

    const onPointerMove = (ev: PointerEvent) => {
      const container = containerRef.current;
      const activeDrag = draggingBlockRef.current;
      if (!container || !activeDrag || !editor) return;

      setGhostPos({ x: ev.clientX, y: ev.clientY });

      const currentBlocks = collectTopLevelBlocks(editor);
      if (currentBlocks.length === 0) return;

      const containerRect = container.getBoundingClientRect();
      let chosen: DropLineState | null = null;

      for (const b of currentBlocks) {
        const midY = b.rect.top + b.rect.height / 2;
        if (ev.clientY < midY) {
          chosen = {
            insertPos: b.pos,
            top: b.rect.top - containerRect.top - 2,
          };
          break;
        }
      }

      if (!chosen) {
        const last = currentBlocks[currentBlocks.length - 1];
        chosen = {
          insertPos: last.endPos,
          top: last.rect.bottom - containerRect.top + 2,
        };
      }

      setDropLine(chosen);
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      const activeDrag = draggingBlockRef.current;
      const finalDrop = dropLineRef.current;

      if (activeDrag) {
        activeDrag.dom.removeAttribute('data-block-dragging');
      }

      if (editor && activeDrag && finalDrop) {
        const { pos: from, endPos: to } = activeDrag;
        const { insertPos } = finalDrop;

        if (insertPos !== from && insertPos !== to) {
          const { state, view } = editor;
          const node = state.doc.nodeAt(from);
          if (node) {
            const tr = state.tr;
            tr.delete(from, to);
            const mappedInsertPos = tr.mapping.map(insertPos);
            tr.insert(mappedInsertPos, node);
            view.dispatch(tr.scrollIntoView());
          }
        }
      }

      draggingBlockRef.current = null;
      setDraggingIndex(null);
      setDropLine(null);
      setGhostPos(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return (
    <>
      {hovered && draggingIndex === null && (
        <button
          type="button"
          onPointerDown={handlePointerDown}
          title={t('drag.moveTooltip')}
          style={{
            top: Math.max(0, hovered.top + Math.min(4, hovered.height * 0.15)),
          }}
          className="absolute left-1.5 z-20 flex h-6 w-6 cursor-grab items-center justify-center rounded-md text-[var(--text-muted)] opacity-75 transition-all duration-150 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] hover:opacity-100 active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}

      {draggingIndex !== null && dropLine && (
        <div
          style={{ top: dropLine.top }}
          className="pointer-events-none absolute left-8 right-6 z-30 flex items-center transition-all duration-150"
        >
          <span className="h-2 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
          <div className="h-[2.5px] flex-1 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
        </div>
      )}

      {draggingIndex !== null && ghostPos && (
        <div
          style={{
            left: ghostPos.x + 14,
            top: ghostPos.y - 12,
          }}
          className="pointer-events-none fixed z-50 flex items-center gap-1.5 rounded-none border border-[var(--accent)]/50 bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] shadow-lg"
        >
          <GripVertical className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>{t('drag.movingLabel')}</span>
        </div>
      )}
    </>
  );
}
