// Draws the End Dimension footer (EndWorld.js) on a canvas the page has
// transferred here, so creating its WebGL context, linking its shaders,
// uploading its textures and drawing its frames never block the page while
// it scrolls. EndDimensionScene.js sends the canvas and then its size, the
// scroll progress, the pointer, visibility and lite mode.
import { createEndWorld } from './EndWorld.js';

let world = null, visible = false, hidden = false;
let running = false, scheduled = false, last = 0;
const raf = self.requestAnimationFrame
  ? cb => self.requestAnimationFrame(cb)
  : cb => setTimeout(() => cb(performance.now()), 16);

// Frames run while the footer is near the viewport and the tab is shown,
// with the same 50 ms cap on a frame's time step as the page's loop.
function loop(now) {
  scheduled = false;
  if (!running) return;
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  world.frame(dt);
  scheduled = true;
  raf(loop);
}

function wake() {
  running = Boolean(world) && visible && !hidden;
  if (!running || scheduled) return;
  last = 0;
  scheduled = true;
  raf(loop);
}

self.onmessage = ({ data: { type, value } }) => {
  if (type === 'init') {
    try {
      world = createEndWorld(value.canvas, {
        ...value.options,
        onReady: () => postMessage({ type: 'ready' }),
        onStats: stats => postMessage({ type: 'stats', value: stats }),
      });
    } catch (err) {
      postMessage({ type: 'error', value: String(err?.message || err) });
    }
    return;
  }
  if (!world) return;
  if (type === 'resize') world.resize(value[0], value[1]);
  else if (type === 'progress') world.setProgress(value);
  else if (type === 'portalActive') world.setPortalActive?.(value);
  else if (type === 'pointer') world.setPointer(value[0], value[1]);
  else if (type === 'skin') world.setSkinBitmap?.(value);
  else if (type === 'lite') world.forceLite();
  else if (type === 'visible') { visible = value; wake(); }
  else if (type === 'hidden') { hidden = value; wake(); }
};
