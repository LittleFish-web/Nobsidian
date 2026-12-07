import { useEffect, useMemo, useRef, useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import katex from 'katex';
import { Pencil, Sigma, Trash2 } from 'lucide-react';
import { createMountedMathfield } from '../../lib/mathliveSetup';
import { useTranslation } from '../../store/useLanguageStore';

export function MathBlockView({
  node,
  editor,
  getPos,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const { t } = useTranslation();
  const latex = typeof node.attrs.latex === 'string' ? node.attrs.latex : '';
  const [editing, setEditing] = useState(latex === '');
  const hostRef = useRef<HTMLDivElement>(null);
  const latestLatexRef = useRef(latex);

  latestLatexRef.current = latex;

  const renderedHtml = useMemo(() => {
    if (!latex.trim()) return '';
    try {
      return katex.renderToString(latex, {
        displayMode: true,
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
      'nobsidian-math-block-field',
    );

    let exiting = false;

    const readFieldValue = (): string => {
      try {
        return typeof mf.value === 'string' ? mf.value : latestLatexRef.current;
      } catch {
        return latestLatexRef.current;
      }
    };

    const focusParagraphBelow = () => {
      if (!editor || editor.isDestroyed) return;
      try {
        const pos = typeof getPos === 'function' ? getPos() : undefined;
        if (typeof pos !== 'number') {
          editor.chain().focus('end').run();
          return;
        }
        const afterPos = pos + node.nodeSize;
        const nodeAfter = editor.state.doc.nodeAt(afterPos);
        window.requestAnimationFrame(() => {
          if (editor.isDestroyed) return;
          if (nodeAfter && nodeAfter.isTextblock) {
            editor.chain().focus().setTextSelection(afterPos + 1).run();
          } else {
            editor
              .chain()
              .focus()
              .insertContentAt(afterPos, { type: 'paragraph' })
              .setTextSelection(afterPos + 1)
              .run();
          }
        });
      } catch {
        // Ignore stale pos
      }
    };

    const finishEditing = (moveAfter = false) => {
      if (exiting) return;
      exiting = true;
      const finalValue = readFieldValue().trim();
      if (finalValue !== latestLatexRef.current) {
        latestLatexRef.current = finalValue;
        updateAttributes({ latex: finalValue });
      }
      setEditing(false);

      if (moveAfter) {
        focusParagraphBelow();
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
        if (editor && !editor.isDestroyed && typeof getPos === 'function') {
          const pos = getPos();
          finishEditing(false);
          if (typeof pos === 'number') {
            window.requestAnimationFrame(() => {
              if (!editor.isDestroyed) {
                editor.chain().focus().setTextSelection(Math.max(0, pos)).run();
              }
            });
          }
        } else {
          finishEditing(false);
        }
      } else {
        finishEditing(true);
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      // Bubble phase: let MathLive handle Backspace, Delete, Shift+Arrows, Ctrl+A first,
      // then stop propagation so ProseMirror never intercepts them.
      ev.stopPropagation();
      if (
        ev.key === 'Escape' ||
        ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter')
      ) {
        ev.preventDefault();
        finishEditing(true);
      }
    };

    const onBlur = () => {
      finishEditing(false);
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
      host.innerHTML = '';
    };
  }, [editing]);

  return (
    <NodeViewWrapper className="my-4" draggable={false}>
      <div
        draggable={false}
        className={`group relative overflow-hidden border transition-colors ${
          editing || selected
            ? 'border-[var(--accent)]/60 bg-[var(--bg-primary)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 hover:border-[var(--border-strong)]'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3 py-1 text-[11px] text-[var(--text-muted)] select-none">
          <span className="inline-flex items-center gap-1.5">
            <Sigma className="h-3.5 w-3.5 text-indigo-500" />
            <span className="font-medium text-[var(--text-secondary)]">{t('math.title')}</span>
            {editing && (
              <span className="hidden sm:inline">
                {t('math.hint')}
              </span>
            )}
          </span>
          <div className="flex items-center gap-1">
            {!editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                title={t('math.editTooltip')}
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Pencil className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={deleteNode}
              title={t('math.deleteTooltip')}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div
          onClick={() => {
            if (!editing) setEditing(true);
          }}
          className={`flex min-h-[60px] items-center justify-center overflow-x-auto bg-[var(--bg-primary)] px-4 py-4 ${
            editing ? 'cursor-text' : 'cursor-pointer'
          }`}
        >
          {editing ? (
            <div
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
              className="flex w-full justify-center select-text"
            />
          ) : renderedHtml ? (
            <div
              className="text-base text-[var(--text-primary)]"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              {t('math.emptyPrompt')}
            </span>
          )}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
