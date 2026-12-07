export const CANVAS_SCHEMA_VERSION = 1 as const;

export interface CanvasDocument {
  schemaVersion: typeof CANVAS_SCHEMA_VERSION;
  type: 'nobsidian-canvas';
  elements: unknown[];
  appState: Record<string, unknown>;
  files: Record<string, unknown>;
}

export function createEmptyCanvasDocument(): CanvasDocument {
  return {
    schemaVersion: CANVAS_SCHEMA_VERSION,
    type: 'nobsidian-canvas',
    elements: [],
    appState: {},
    files: {},
  };
}

export function parseCanvasJson(raw: string): CanvasDocument {
  try {
    const parsed = JSON.parse(raw) as Partial<CanvasDocument>;
    return {
      schemaVersion: CANVAS_SCHEMA_VERSION,
      type: 'nobsidian-canvas',
      elements: Array.isArray(parsed.elements) ? parsed.elements : [],
      appState:
        parsed.appState && typeof parsed.appState === 'object' ? parsed.appState : {},
      files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {},
    };
  } catch {
    return createEmptyCanvasDocument();
  }
}
