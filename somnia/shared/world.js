import { initializeWorld as initializeLegacy } from './world-legacy.js';
import { initializeOrigin } from './origin.js';

/*
 * Renderer coordinator for Ephemera.
 * Legacy renderer handles the prologue and Movements II-V plus epilogue.
 * Origin renderer handles Movement I only.
 *
 * A fresh canvas is created when changing renderer engines because a canvas
 * cannot safely be reused by a second WebGLRenderer after the first context
 * has been disposed.
 */
export function initializeWorld(initialCanvas, onPause = () => {}) {
  let canvas = initialCanvas;
  let engine = null;
  let engineName = null;
  let currentIndex = 0;
  let destroyed = false;

  function freshCanvas() {
    const replacement = canvas.cloneNode(false);
    replacement.width = Math.max(1, canvas.clientWidth || window.innerWidth);
    replacement.height = Math.max(1, canvas.clientHeight || window.innerHeight);
    canvas.replaceWith(replacement);
    canvas = replacement;
  }

  function disposeEngine() {
    if (!engine) return;
    try { engine.setPaused?.(true); } catch {}
    try { engine.destroy?.(); } catch (error) {
      console.warn('Ephemera renderer cleanup:', error);
    }
    engine = null;
    engineName = null;
  }

  function createEngine(name, index) {
    const init = name === 'origin' ? initializeOrigin : initializeLegacy;
    try {
      engine = init(canvas, onPause);
      engineName = name;
      engine?.setScene?.(index);
      engine?.setPaused?.(false);
      return true;
    } catch (error) {
      console.error(`Ephemera ${name} renderer failed:`, error);
      disposeEngine();
      return false;
    }
  }

  function select(index) {
    if (destroyed) return;
    currentIndex = Math.max(0, Math.min(6, Number(index) || 0));
    const wanted = currentIndex === 1 ? 'origin' : 'legacy';

    if (engine && engineName === wanted) {
      engine.setScene?.(currentIndex);
      return;
    }

    disposeEngine();
    // Do not reuse a canvas after a WebGL renderer has owned it.
    freshCanvas();

    if (!createEngine(wanted, currentIndex)) {
      // Fail visibly in the console, but keep the experience navigable by
      // falling back to the original Build 01 renderer.
      freshCanvas();
      if (!createEngine('legacy', currentIndex)) {
        const message = document.createElement('div');
        message.className = 'world-render-error';
        message.textContent = 'The 3D environment could not start. Please refresh the experience.';
        canvas.parentElement?.appendChild(message);
      }
    }
  }

  // Start with the original renderer so the prologue remains available.
  if (!createEngine('legacy', 0)) {
    throw new Error('The original Ephemera renderer could not initialise.');
  }

  return {
    setScene(index) { select(index); },
    setPaused(value) { engine?.setPaused?.(value); },
    destroy() {
      destroyed = true;
      disposeEngine();
    }
  };
}
