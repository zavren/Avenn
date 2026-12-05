import { initializeWorld as initializeLegacy } from './world-legacy.js';
import { initializeOrigin } from './origin.js';

/*
 * Movement renderer lifecycle fix.
 * Each movement engine owns its WebGLRenderer. When switching between the
 * legacy sequence renderer and Origin, give the new renderer a fresh canvas
 * rather than trying to attach a second WebGL context to the old canvas.
 */
export function initializeWorld(canvas, onPause = () => {}) {
  let activeCanvas = canvas;
  let active = null;
  let mode = null;

  function switchTo(index) {
    const wanted = index === 1 ? 'origin' : 'legacy';

    if (wanted === mode && active) {
      active.setScene?.(index);
      return;
    }

    if (active) {
      try { active.destroy?.(); } catch (error) {
        console.warn('Previous movement renderer cleanup failed:', error);
      }

      // A disposed Three.js renderer may still retain its WebGL context.
      // Replacing the canvas guarantees a clean context for the next engine.
      const replacement = activeCanvas.cloneNode(false);
      replacement.width = activeCanvas.width;
      replacement.height = activeCanvas.height;
      activeCanvas.replaceWith(replacement);
      activeCanvas = replacement;
      active = null;
    }

    mode = wanted;
    try {
      active = wanted === 'origin'
        ? initializeOrigin(activeCanvas, onPause)
        : initializeLegacy(activeCanvas, onPause);
      active?.setScene?.(index);
      active?.setPaused?.(false);
    } catch (error) {
      mode = null;
      console.error('Could not initialise movement:', error);
      throw error;
    }
  }

  // Start with the prologue renderer. Movement I is selected when index 1
  // is requested by the experience navigation.
  switchTo(0);

  return {
    setScene(index) {
      const safeIndex = Math.max(0, Math.min(6, Number(index) || 0));
      switchTo(safeIndex);
    },
    setPaused(value) {
      active?.setPaused?.(value);
    },
    destroy() {
      try { active?.destroy?.(); } catch (error) {
        console.warn('Movement renderer cleanup failed:', error);
      }
      active = null;
      mode = null;
    }
  };
}
