import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph2D, { type ForceGraphMethods } from 'react-force-graph-2d';
import { Hash, RefreshCw, RotateCcw } from 'lucide-react';
import { stripKnownExtension } from '../../lib/vaultUrl';
import { useThemeStore } from '../../store/useThemeStore';
import { useTranslation } from '../../store/useLanguageStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { GraphData, GraphLink, GraphNode, GraphNodeKind } from '../../types/graph';
import type { FileNode, GraphNoteMeta } from '../../types/vault';

export function GraphView() {
  const { t } = useTranslation();
  const vault = useVaultStore((s) => s.vault);
  const tree = useVaultStore((s) => s.tree);
  const noteRevision = useVaultStore((s) => s.noteRevision);
  const theme = useThemeStore((s) => s.theme);
  const splitEnabled = useWorkspaceStore((s) => s.splitEnabled);
  const openFile = useWorkspaceStore((s) => s.openFile);
  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);

  const [showMedia, setShowMedia] = useState(true);
  const [showFolderLinks, setShowFolderLinks] = useState(true);
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [noteIndex, setNoteIndex] = useState<GraphNoteMeta[]>([]);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  const containerRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods | undefined>(undefined);

  const loadGraphIndex = useCallback(async () => {
    if (!vault) return;
    try {
      const index = await window.nobsidian.readGraphIndex();
      setNoteIndex(index);
    } catch {
      setNoteIndex([]);
    }
  }, [vault]);

  useEffect(() => {
    void loadGraphIndex();
  }, [loadGraphIndex, tree, noteRevision]);

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const meta of noteIndex) {
      if (Array.isArray(meta.tags)) {
        for (const t of meta.tags) {
          if (t) tagSet.add(t);
        }
      }
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [noteIndex]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setDimensions({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const graphData = useMemo<GraphData>(() => {
    const nodeMap = new Map<string, GraphNode>();
    const links: GraphLink[] = [];
    const linkDedupe = new Set<string>();

    const vaultRootId = 'vault:__root__';
    if (showFolderLinks) {
      nodeMap.set(vaultRootId, {
        id: vaultRootId,
        label: vault?.name || 'Vault',
        kind: 'vault',
        degree: 0,
      });
    }

    const addLink = (source: string, target: string, kind: GraphLink['kind']) => {
      const key = `${kind}:${source}->${target}`;
      if (linkDedupe.has(key) || source === target) return;
      linkDedupe.add(key);
      links.push({ source, target, kind });
      const sNode = nodeMap.get(source);
      const tNode = nodeMap.get(target);
      if (sNode) sNode.degree += 1;
      if (tNode) tNode.degree += 1;
    };

    const notePathByLookup = new Map<string, string>();

    const noteMetaByPath = new Map<string, GraphNoteMeta>();
    for (const meta of noteIndex) {
      noteMetaByPath.set(meta.path, meta);
    }

    function walkTree(items: FileNode[], parentId: string | null) {
      for (const item of items) {
        if (item.kind === 'folder') {
          const folderId = `folder:${item.path}`;
          if (showFolderLinks) {
            nodeMap.set(folderId, {
              id: folderId,
              label: item.name,
              kind: 'folder',
              filePath: item.path,
              fileKind: 'folder',
              degree: 0,
            });
            if (parentId) {
              addLink(parentId, folderId, 'hierarchy');
            }
          }
          if (item.children) {
            walkTree(item.children, showFolderLinks ? folderId : null);
          }
          continue;
        }

        if (selectedTag) {
          if (item.kind !== 'note') continue;
          const meta = noteMetaByPath.get(item.path);
          if (!meta || !Array.isArray(meta.tags) || !meta.tags.includes(selectedTag)) {
            continue;
          }
        }

        const isMedia = item.kind === 'pdf' || item.kind === 'image';
        if (isMedia && !showMedia) continue;

        const graphKind: GraphNodeKind = isMedia
          ? 'media'
          : item.kind === 'canvas'
            ? 'canvas'
            : 'note';

        const nodeId = `file:${item.path}`;
        const label =
          item.kind === 'note' || item.kind === 'canvas'
            ? stripKnownExtension(item.name)
            : item.name;

        nodeMap.set(nodeId, {
          id: nodeId,
          label,
          kind: graphKind,
          filePath: item.path,
          fileKind: item.kind,
          degree: 0,
        });

        if (item.kind === 'note') {
          notePathByLookup.set(item.path.toLowerCase(), nodeId);
          notePathByLookup.set(
            item.path.replace(/\.note\.json$/i, '').toLowerCase(),
            nodeId,
          );
          notePathByLookup.set(stripKnownExtension(item.name).toLowerCase(), nodeId);
        }

        if (showFolderLinks && parentId) {
          addLink(parentId, nodeId, 'hierarchy');
        }
      }
    }

    walkTree(tree, showFolderLinks ? vaultRootId : null);

    // Add wikilink edges and refine note labels with meta.title
    for (const meta of noteIndex) {
      const sourceId = `file:${meta.path}`;
      const existingNode = nodeMap.get(sourceId);
      if (existingNode && meta.title) {
        existingNode.label = meta.title;
        notePathByLookup.set(meta.title.toLowerCase(), sourceId);
      }
    }

    for (const meta of noteIndex) {
      const sourceId = `file:${meta.path}`;
      if (!nodeMap.has(sourceId)) continue;
      for (const rawTarget of meta.links) {
        const clean = rawTarget.trim().replace(/\.note\.json$/i, '').toLowerCase();
        if (!clean) continue;
        const targetId = notePathByLookup.get(clean);
        if (targetId && nodeMap.has(targetId)) {
          addLink(sourceId, targetId, 'wikilink');
        }
      }
    }

    return {
      nodes: Array.from(nodeMap.values()),
      links,
    };
  }, [tree, noteIndex, showMedia, showFolderLinks, selectedTag, vault]);

  const neighborsByNode = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const link of graphData.links) {
      const s = typeof link.source === 'string' ? link.source : link.source.id;
      const t = typeof link.target === 'string' ? link.target : link.target.id;
      if (!map.has(s)) map.set(s, new Set());
      if (!map.has(t)) map.set(t, new Set());
      map.get(s)!.add(t);
      map.get(t)!.add(s);
    }
    return map;
  }, [graphData.links]);

  const colors = useMemo(() => {
    const isDark = theme === 'dark';
    return {
      bg: isDark ? '#191919' : '#FFFFFF',
      vault: isDark ? '#f59e0b' : '#d97706',
      folder: isDark ? '#fbbf24' : '#f59e0b',
      note: isDark ? '#38bdf8' : '#0284c7',
      media: isDark ? '#34d399' : '#059669',
      canvas: isDark ? '#a78bfa' : '#7c3aed',
      label: isDark ? '#e6e6e4' : '#37352f',
      mutedLabel: isDark ? 'rgba(230,230,228,0.28)' : 'rgba(55,53,47,0.28)',
      hierarchyLink: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(55,53,47,0.15)',
      wikilink: isDark ? 'rgba(56,189,248,0.55)' : 'rgba(2,132,199,0.55)',
      highlightLink: isDark ? '#38bdf8' : '#0284c7',
      dimLink: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
    };
  }, [theme]);

  const getNodeColor = (kind: GraphNodeKind): string => {
    switch (kind) {
      case 'vault':
        return colors.vault;
      case 'folder':
        return colors.folder;
      case 'note':
        return colors.note;
      case 'media':
        return colors.media;
      case 'canvas':
        return colors.canvas;
    }
  };

  const getNodeRadius = (node: GraphNode): number => {
    switch (node.kind) {
      case 'vault':
        return 9;
      case 'folder':
        return 6.5;
      case 'note':
        return Math.min(7.5, 4.2 + node.degree * 0.35);
      case 'canvas':
        return 4.5;
      case 'media':
        return 3.5;
    }
  };

  const isHighlighted = (nodeId: string): boolean => {
    if (!hoveredNodeId) return true;
    if (nodeId === hoveredNodeId) return true;
    return neighborsByNode.get(hoveredNodeId)?.has(nodeId) ?? false;
  };

  const handleNodeClick = (nodeObj: object) => {
    const node = nodeObj as GraphNode;
    if (!node.filePath || !node.fileKind) return;
    if (node.fileKind === 'folder') {
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        fgRef.current?.centerAt(node.x, node.y, 450);
        fgRef.current?.zoom(2.2, 450);
      }
      return;
    }
    if (splitEnabled) {
      openInOppositePane(node.filePath, node.fileKind);
    } else {
      openFile(node.filePath, node.fileKind);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[var(--bg-primary)]"
    >
      {/* Floating Controls Overlay */}
      <div className="absolute left-4 top-4 z-10 flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/90 p-3 text-xs shadow-lg backdrop-blur-md">
        <div className="flex items-center justify-between gap-4">
          <span className="font-semibold text-[var(--text-primary)]">
            {t('graph.title')}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void loadGraphIndex()}
              title={t('graph.refreshTooltip')}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fgRef.current?.zoomToFit(400, 40)}
              title={t('graph.resetZoomTooltip')}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={showMedia}
            onChange={(e) => setShowMedia(e.target.checked)}
            className="accent-[var(--accent)]"
          />
          <span>{t('graph.showMedia')}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={showFolderLinks}
            onChange={(e) => setShowFolderLinks(e.target.checked)}
            className="accent-[var(--accent)]"
          />
          <span>{t('graph.showFolders')}</span>
        </label>

        {/* Tag Filter */}
        <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] pt-2">
          <Hash className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            aria-label="Filter berdasarkan tag"
            className="min-w-0 flex-1 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          >
            <option value="">{t('graph.allTags')}</option>
            {availableTags.map((tag) => (
              <option key={tag} value={tag}>
                #{tag}
              </option>
            ))}
          </select>
        </div>

        {/* Legend */}
        <div className="mt-1 flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> {t('graph.legendFolder')}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> {t('graph.legendNote')}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> {t('graph.legendMedia')}
          </span>
        </div>

        <div className="text-[11px] text-[var(--text-muted)]">
          {t('graph.stats', { nodes: graphData.nodes.length, links: graphData.links.length })}
        </div>
      </div>

      {graphData.nodes.length === 0 ? (
        <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
          {t('graph.empty')}
        </div>
      ) : (
        <ForceGraph2D
          ref={fgRef}
          width={dimensions.width}
          height={dimensions.height}
          graphData={graphData}
          backgroundColor={colors.bg}
          nodeRelSize={1}
          linkDirectionalArrowLength={(linkObj) =>
            (linkObj as GraphLink).kind === 'wikilink' ? 3.5 : 0
          }
          linkDirectionalArrowRelPos={1}
          linkWidth={(linkObj) => {
            const link = linkObj as GraphLink;
            const s = typeof link.source === 'string' ? link.source : link.source.id;
            const t = typeof link.target === 'string' ? link.target : link.target.id;
            if (hoveredNodeId && (s === hoveredNodeId || t === hoveredNodeId)) {
              return 2;
            }
            return link.kind === 'wikilink' ? 1.4 : 0.9;
          }}
          linkColor={(linkObj) => {
            const link = linkObj as GraphLink;
            const s = typeof link.source === 'string' ? link.source : link.source.id;
            const t = typeof link.target === 'string' ? link.target : link.target.id;
            if (hoveredNodeId) {
              return s === hoveredNodeId || t === hoveredNodeId
                ? colors.highlightLink
                : colors.dimLink;
            }
            return link.kind === 'wikilink' ? colors.wikilink : colors.hierarchyLink;
          }}
          onNodeHover={(nodeObj) => {
            const node = nodeObj as GraphNode | null;
            setHoveredNodeId(node ? node.id : null);
          }}
          onNodeClick={handleNodeClick}
          nodeCanvasObject={(nodeObj, ctx, globalScale) => {
            const node = nodeObj as GraphNode;
            const x = node.x ?? 0;
            const y = node.y ?? 0;
            const radius = getNodeRadius(node);
            const highlighted = isHighlighted(node.id);
            const isHovered = hoveredNodeId === node.id;
            const baseColor = getNodeColor(node.kind);

            ctx.save();
            ctx.globalAlpha = highlighted ? 1 : 0.16;

            if (isHovered) {
              ctx.beginPath();
              ctx.arc(x, y, radius + 3.5, 0, Math.PI * 2);
              ctx.fillStyle = colors.highlightLink;
              ctx.globalAlpha = 0.28;
              ctx.fill();
              ctx.globalAlpha = 1;
            }

            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fillStyle = baseColor;
            ctx.fill();

            if (globalScale >= 0.75 || isHovered || (hoveredNodeId && highlighted)) {
              const fontSize = Math.max(10 / globalScale, 3.2);
              ctx.font = `${isHovered ? '600 ' : ''}${fontSize}px Inter, sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'top';
              ctx.fillStyle = highlighted ? colors.label : colors.mutedLabel;
              ctx.fillText(node.label, x, y + radius + 3 / globalScale);
            }

            ctx.restore();
          }}
        />
      )}
    </div>
  );
}
