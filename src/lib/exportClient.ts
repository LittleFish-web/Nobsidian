import { tGlobal } from '../store/useLanguageStore';
import { useOutlineStore } from '../store/useOutlineStore';
import { useUiStore } from '../store/useUiStore';
import type { NoteDocument } from '../types/note';

export async function exportNoteFile(
  format: 'pdf' | 'md',
  relPath: string,
  liveDoc?: NoteDocument | null,
): Promise<boolean> {
  const showToast = useUiStore.getState().showToast;

  try {
    const resolvedDoc =
      liveDoc ?? useOutlineStore.getState().getLiveDocForPath(relPath);
    const rawJson = resolvedDoc ? JSON.stringify(resolvedDoc) : undefined;

    const result =
      format === 'pdf'
        ? await window.nobsidian.exportNotePdf(relPath, rawJson)
        : await window.nobsidian.exportNoteMarkdown(relPath, rawJson);

    if (result.canceled) {
      return false;
    }

    const fileName = result.filePath.split(/[\\/]/).pop() || result.filePath;
    showToast(
      tGlobal('export.success', { name: fileName }),
      'success',
      {
        label: tGlobal('common.openFolder'),
        onClick: () => {
          void window.nobsidian.showItemInFolder(result.filePath);
        },
      },
    );
    return true;
  } catch (err) {
    showToast(
      err instanceof Error ? err.message : tGlobal('export.failed'),
      'error',
    );
    return false;
  }
}
