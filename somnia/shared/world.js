import { initializeWorld as initializeLegacy } from './world-legacy.js';
import { initializeOrigin } from './origin.js';

// Keep the already assembled later movements intact while replacing only Origin.
export function initializeWorld(canvas, onPause = () => {}) {
  let active = null;
  let mode = null;
  let requested = 0;
  function switchTo(next) {
    const wanted = next === 1 ? 'origin' : 'legacy';
    if (wanted === mode) { active?.setScene?.(next); return; }
    active?.destroy?.();
    mode = wanted;
    active = wanted === 'origin' ? initializeOrigin(canvas, onPause) : initializeLegacy(canvas, onPause);
    active?.setScene?.(next);
    active?.setPaused?.(false);
  }
  switchTo(0);
  return {
    setScene(index) { requested = index; switchTo(index); },
    setPaused(value) { active?.setPaused?.(value); },
    destroy() { active?.destroy?.(); active = null; mode = null; }
  };
}
