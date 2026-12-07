import { useCallback, useEffect, useRef, useState } from 'react';
import { Excalidraw } from '@excalidraw/excalidraw';
import { CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { type CanvasDocument, parseCanvasJson } from '../../lib/canvasUtils';
import { getBaseName } from '../../lib/vaultUrl';
import { tGlobal, useTranslation } from '../../store/useLanguageStore';
import { useThemeStore } from '../../store/useThemeStore';
import { useUiStore } from '../../store/useUiStore';

interface CanvasViewerProps {
  filePath: string;
}

export function CanvasViewer({ filePath }: CanvasViewerProps) {
  const { t } = useTranslation();
  const theme = useThemeStore((s) => s.theme);
  const showToast = useUiStore((s) => s.showToast);

  const [initialDoc, setInitialDoc] = useState<CanvasDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');

  const latestPayloadRef = useRef<CanvasDocument | null>(null);
  const lastSavedSignatureRef = useRef<string>('');
  const saveTimerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);

  const persistNow = useCallback(async () => {
    const payload = latestPayloadRef.current;
    if (!payload) return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const serialized = JSON.stringify(payload, null, 2);
    if (serialized === lastSavedSignatureRef.current) {
      dirtyRef.current = false;
      setSaveStatus('saved');
      return;
    }

    setSaveStatus('saving');
    try {
      await window.nobsidian.writeFile(filePath, serialized);
      lastSavedSignatureRef.current = serialized;
      dirtyRef.current = false;
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('dirty');
      showToast(
        err instanceof Error ? err.message : tGlobal('canvas.saveError'),
        'error',
      );
    }
  }, [filePath, showToast]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    dirtyRef.current = false;

    async function load() {
      try {
        const raw = await window.nobsidian.readFile(filePath);
        if (cancelled) return;
        const parsed = parseCanvasJson(raw);
        latestPayloadRef.current = parsed;
        lastSavedSignatureRef.current = JSON.stringify(parsed, null, 2);
        setInitialDoc(parsed);
        setSaveStatus('saved');
      } catch (err) {
        if (!cancelled) {
          showToast(
            err instanceof Error ? err.message : tGlobal('canvas.openError'),
            'error',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (dirtyRef.current) {
        void persistNow();
      }
    };
  }, [filePath, persistNow, showToast]);

  const handleSceneChange = (
    elements: readonly unknown[],
    appState: Record<string, unknown>,
    files: Record<string, unknown>,
  ) => {
    const serializableAppState: Record<string, unknown> = {
      viewBackgroundColor: appState.viewBackgroundColor,
      gridSize: appState.gridSize,
      currentItemStrokeColor: appState.currentItemStrokeColor,
      currentItemBackgroundColor: appState.currentItemBackgroundColor,
    };

    const nextDoc: CanvasDocument = {
      schemaVersion: 1,
      type: 'nobsidian-canvas',
      elements: [...elements],
      appState: serializableAppState,
      files: { ...files },
    };

    const signature = JSON.stringify(nextDoc, null, 2);
    if (signature === lastSavedSignatureRef.current) return;

    latestPayloadRef.current = nextDoc;
    dirtyRef.current = true;
    setSaveStatus('dirty');

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void persistNow();
    }, 600);
  };

  if (loading || !initialDoc) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--bg-primary)] text-sm text-[var(--text-muted)]">
        {t('canvas.loading')}
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-none bg-[var(--bg-primary)]">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 text-[11px] text-[var(--text-muted)]">
        <span className="truncate font-medium text-[var(--text-secondary)]">
          {t('canvas.headerPrefix')} — {getBaseName(filePath)}
        </span>
        <span className="inline-flex items-center gap-1">
          {saveStatus === 'saving' ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin text-sky-500" />
              <span>{t('common.saving')}</span>
            </>
          ) : saveStatus === 'dirty' ? (
            <>
              <Clock className="h-3 w-3 text-amber-500" />
              <span>{t('common.unsaved')}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              <span>{t('common.saved')}</span>
            </>
          )}
        </span>
      </div>

      <div className="relative min-h-0 flex-1 w-full rounded-none">
        <Excalidraw
          theme={theme === 'dark' ? 'dark' : 'light'}
          initialData={{
            elements: initialDoc.elements as never,
            appState: initialDoc.appState as never,
            files: initialDoc.files as never,
          }}
          onChange={(elements, appState, files) =>
            handleSceneChange(
              elements,
              appState as unknown as Record<string, unknown>,
              files as unknown as Record<string, unknown>,
            )
          }
        />
      </div>
    </div>
  );
}
