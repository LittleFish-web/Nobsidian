import { useEffect, useMemo, useRef, useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import katex from 'katex';
import {
  createMountedMathfield,
  type MathfieldElement,
} from '../../lib/mathliveSetup';

export function MathInlineView({
  node,
  editor,
  getPos,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const latex = typeof node.attrs.latex === 'string' ? node.attrs.latex : '';
  const [editing, setEditing] = useState(latex === '');
  const hostRef = useRef<HTMLSpanElement>(null);
  const mfRef = useRef<MathfieldElement | null>(null);
  const latestLatexRef = useRef(latex);

  latestLatexRef.current = latex;

  const renderedHtml = useMemo(() => {
    if (!latex.trim()) return '';
    try {
      return katex.renderToString(latex, {
        displayMode: false,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return '';
    }
  }, [latex]);

  useEffect(() => {
    if (!editing || !hostRef.current) return;

    const host = hostRef.current;
    const mf = createMountedMathfield(
      host,
      latestLatexRef.current,
      'nobsidian-math-inline-field',
    );
    mfRef.current = mf;

    let exiting = false;

    const readFieldValue = (): string => {
      try {
        return typeof mf.value === 'string' ? mf.value : latestLatexRef.current;
      } catch {
        return latestLatexRef.current;
      }
    };

    const finishEditing = (moveCursor?: 'before' | 'after') => {
      if (exiting) return;
      exiting = true;
      const finalValue = readFieldValue().trim();

      if (!finalValue) {
        try {
          deleteNode();
          editor?.commands.focus();
        } catch {
          // Ignore if node already removed
        }
        return;
      }

      if (finalValue !== latestLatexRef.current) {
        latestLatexRef.current = finalValue;
        updateAttributes({ latex: finalValue });
      }
      setEditing(false);

      if (moveCursor && editor && typeof getPos === 'function') {
        try {
          const pos = getPos();
          if (typeof pos === 'number') {
            const targetPos = moveCursor === 'after' ? pos + node.nodeSize : pos;
            window.requestAnimationFrame(() => {
              if (!editor.isDestroyed) {
                editor.chain().focus().setTextSelection(targetPos).run();
              }
            });
          }
        } catch {
          // Ignore stale pos
        }
      }
    };

    const syncValue = () => {
      const next = readFieldValue();
      if (next !== latestLatexRef.current) {
        latestLatexRef.current = next;
        updateAttributes({ latex: next });
      }
    };

    const onMoveOut = (ev: Event) => {
      const detail = (ev as CustomEvent<{ direction?: string }>).detail;
      ev.preventDefault();
      if (detail?.direction === 'backward' || detail?.direction === 'upward') {
        finishEditing('before');
      } else {
        finishEditing('after');
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      // Bubble phase: allow MathLive to handle Backspace, Delete, Shift+Arrows, Ctrl+A first,
      // then prevent ProseMirror from receiving them.
      ev.stopPropagation();
      if (ev.key === 'Escape') {
        ev.preventDefault();
        finishEditing('after');
      } else if (ev.key === 'Enter' && mf.mode !== 'latex') {
        ev.preventDefault();
        finishEditing('after');
      }
    };

    const onBlur = () => {
      finishEditing();
    };

    mf.addEventListener('input', syncValue);
    mf.addEventListener('change', syncValue);
    mf.addEventListener('move-out', onMoveOut);
    mf.addEventListener('keydown', onKeyDown, false);
    mf.addEventListener('blur', onBlur);

    const focusId = window.requestAnimationFrame(() => {
      if (mf.isConnected) {
        try {
          mf.focus();
        } catch {
          // Ignore focus error
        }
      }
    });

    return () => {
      window.cancelAnimationFrame(focusId);
      mf.removeEventListener('input', syncValue);
      mf.removeEventListener('change', syncValue);
      mf.removeEventListener('move-out', onMoveOut);
      mf.removeEventListener('keydown', onKeyDown, false);
      mf.removeEventListener('blur', onBlur);
      mfRef.current = null;
      host.innerHTML = '';
    };
  }, [editing]);

  return (
    <NodeViewWrapper
      as="span"
      draggable={false}
      className="inline-flex items-baseline align-baseline"
    >
      {editing ? (
        <span
          ref={hostRef}
          data-math-editor="true"
          draggable={false}
          onDragStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          className="inline-flex items-center rounded bg-[var(--accent-soft)] px-1 py-0.5 ring-1 ring-[var(--accent)]/60 select-text"
        />
      ) : (
        <span
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setEditing(true);
          }}
          title="Klik untuk edit rumus (MS Word WYSIWYG)"
          className={`inline-flex cursor-pointer items-center rounded px-1 py-0.5 transition-colors ${
            selected
              ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/60'
              : 'hover:bg-[var(--bg-hover)]'
          }`}
        >
          {renderedHtml ? (
            <span
              className="katex-inline-wrap"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          ) : (
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {latex || 'rumus'}
            </span>
          )}
        </span>
      )}
    </NodeViewWrapper>
  );
}
