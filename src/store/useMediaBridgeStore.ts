import type { JSONContent } from '@tiptap/react';
import { create } from 'zustand';
import type { PdfQuoteMeta } from '../types/note';
import type { PaneId } from '../types/workspace';
import { useWorkspaceStore } from './useWorkspaceStore';

interface PdfJumpRequest {
  filePath: string;
  pageNumber: number;
  nonce: number;
}

interface NoteInsertRequest {
  targetNotePath: string;
  nodes: JSONContent[];
  nonce: number;
}

interface YouTubeSeekRequest {
  videoId: string;
  seconds: number;
  nonce: number;
}

interface MediaBridgeState {
  pdfJumpRequest: PdfJumpRequest | null;
  noteInsertRequest: NoteInsertRequest | null;
  youtubeSeekRequest: YouTubeSeekRequest | null;

  jumpToPdfPage: (filePath: string, pageNumber: number) => void;
  clearPdfJumpRequest: () => void;

  insertPdfQuoteIntoOpenNote: (meta: PdfQuoteMeta) => boolean;
  clearNoteInsertRequest: () => void;

  seekYouTubeVideo: (videoId: string, seconds: number) => void;
  clearYouTubeSeekRequest: () => void;
}

export const useMediaBridgeStore = create<MediaBridgeState>((set) => ({
  pdfJumpRequest: null,
  noteInsertRequest: null,
  youtubeSeekRequest: null,

  jumpToPdfPage: (filePath, pageNumber) => {
    const ws = useWorkspaceStore.getState();
    const { panes, splitEnabled, activePane } = ws;

    let targetPane: PaneId | null = null;
    if (panes.left.type === 'file' && panes.left.path === filePath) {
      targetPane = 'left';
    } else if (
      splitEnabled &&
      panes.right.type === 'file' &&
      panes.right.path === filePath
    ) {
      targetPane = 'right';
    }

    if (targetPane) {
      ws.setActivePane(targetPane);
    } else if (splitEnabled) {
      const opposite: PaneId = activePane === 'left' ? 'right' : 'left';
      ws.openFile(filePath, 'pdf', opposite);
    } else {
      ws.openInOppositePane(filePath, 'pdf');
    }

    set({
      pdfJumpRequest: {
        filePath,
        pageNumber,
        nonce: Date.now() + Math.random(),
      },
    });
  },

  clearPdfJumpRequest: () => set({ pdfJumpRequest: null }),

  insertPdfQuoteIntoOpenNote: (meta) => {
    const ws = useWorkspaceStore.getState();
    const { panes, splitEnabled, activePane } = ws;

    const opposite: PaneId = activePane === 'left' ? 'right' : 'left';
    const candidatePanes: PaneId[] = splitEnabled
      ? [opposite, activePane]
      : [activePane];

    let targetNotePath: string | null = null;
    for (const paneId of candidatePanes) {
      const view = panes[paneId];
      if (view.type === 'file' && view.kind === 'note') {
        targetNotePath = view.path;
        break;
      }
    }

    if (!targetNotePath) {
      return false;
    }

    set({
      noteInsertRequest: {
        targetNotePath,
        nodes: [
          {
            type: 'pdfQuote',
            attrs: {
              filePath: meta.filePath,
              pageNumber: meta.pageNumber,
              quote: meta.quote,
            },
          },
          { type: 'paragraph' },
        ],
        nonce: Date.now() + Math.random(),
      },
    });
    return true;
  },

  clearNoteInsertRequest: () => set({ noteInsertRequest: null }),

  seekYouTubeVideo: (videoId, seconds) => {
    set({
      youtubeSeekRequest: {
        videoId,
        seconds,
        nonce: Date.now() + Math.random(),
      },
    });
  },

  clearYouTubeSeekRequest: () => set({ youtubeSeekRequest: null }),
}));
