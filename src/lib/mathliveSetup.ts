import { MathfieldElement } from 'mathlive';
import 'mathlive/fonts.css';
import 'mathlive/static.css';

// Disable runtime audio and font fetches in offline/bundled Electron builds.
// mathlive/fonts.css statically bundles all KaTeX woff2 fonts for Vite.
try {
  MathfieldElement.soundsDirectory = null;
  MathfieldElement.fontsDirectory = null;
} catch {
  // Ignore if static setters are unavailable in a given environment
}

export { MathfieldElement };

const MATH_STOP_EVENTS = new Set([
  'keydown',
  'keyup',
  'keypress',
  'mousedown',
  'mousemove',
  'mouseup',
  'pointerdown',
  'pointermove',
  'pointerup',
  'selectstart',
  'beforeinput',
  'input',
  'compositionstart',
  'compositionupdate',
  'compositionend',
  'copy',
  'cut',
  'paste',
  'dragstart',
  'click',
  'dblclick',
]);

/**
 * Safely instantiates and mounts a <math-field> element BEFORE setting
 * options like `inlineShortcuts` (which throw if read/written pre-mount).
 */
export function createMountedMathfield(
  host: HTMLElement,
  initialLatex: string,
  className: string,
): MathfieldElement {
  host.innerHTML = '';
  const mf = new MathfieldElement();
  mf.className = className;
  mf.setAttribute('draggable', 'false');

  // Mount to DOM first so connectedCallback() initializes internal _mathfield
  host.appendChild(mf);

  if (mf.isConnected) {
    try {
      mf.readOnly = false;
      mf.value = initialLatex;
      mf.mathVirtualKeyboardPolicy = 'manual';
      mf.mathModeSpace = '\\,';
      mf.smartFence = true;
      mf.smartSuperscript = true;

      const baseShortcuts = mf.inlineShortcuts;
      mf.inlineShortcuts = {
        ...baseShortcuts,
        '<=': '\\le',
        '>=': '\\ge',
        '!=': '\\ne',
        '->': '\\to',
        '=>': '\\Rightarrow',
      };
    } catch {
      try {
        mf.readOnly = false;
        mf.value = initialLatex;
      } catch {
        // Ignore
      }
    }
  }

  return mf;
}

function isInsideMathEditor(el: HTMLElement | null): boolean {
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  if (tag === 'math-field') return true;
  if (el.getAttribute?.('data-math-editor') === 'true') return true;
  if (typeof el.closest === 'function') {
    if (el.closest('math-field') || el.closest('[data-math-editor="true"]')) {
      return true;
    }
  }
  return false;
}

export function isMathfieldEvent(event: Event): boolean {
  if (!MATH_STOP_EVENTS.has(event.type)) return false;

  const target = event.target as HTMLElement | null;
  if (isInsideMathEditor(target)) {
    return true;
  }

  if (typeof event.composedPath === 'function') {
    for (const item of event.composedPath()) {
      if (item instanceof HTMLElement && isInsideMathEditor(item)) {
        return true;
      }
    }
  }
  return false;
}
