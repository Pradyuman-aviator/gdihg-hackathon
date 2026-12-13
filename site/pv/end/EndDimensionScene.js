// The End Dimension footer on the page. The scene (EndWorld.js) draws in a
// worker on an OffscreenCanvas, so its start-up and its frames never block the
// page while it scrolls: creating a WebGL context, enabling its extensions and
// linking its shaders each wait for the GPU process, which is busy drawing the
// scroll, for up to a second after a jump down the page. This module measures
// the canvas and passes the worker its size, the scroll progress, the pointer,
// visibility and lite mode. Where a worker cannot draw WebGL (Safari before
// 17), the same scene runs on the page.
import { onFrame, onLite, reduced } from '../scroll.js';

const idleFrame = () => new Promise(resolve => (window.requestIdleCallback
  ? requestIdleCallback(resolve, { timeout: 300 })
  : setTimeout(resolve, 16)));

export function initEndDimensionScene(sec, { skinUrl = 'assets/me.png' } = {}) {
  const container = sec?.querySelector('.pv-void-stage');
  if (!container) return null;

  // Locate or mount single WebGL canvas cleanly behind HUD copy (.pv-void-over).
  let canvas = container.querySelector('.pv-end-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'pv-end-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    container.prepend(canvas);
  }

  const size = () => {
    const r = container.getBoundingClientRect();
    return [Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height))];
  };
  const [w, h] = size();
  const at = { w, h, p: null, visible: false, hidden: document.hidden, lite: false };
  // Absolute URLs: in a worker, relative URLs resolve against worker.js.
  const options = {
    skinUrl: new URL(skinUrl, location.href).href,
    nebulaUrl: new URL('assets/end-nebula-bg.jpg', location.href).href,
    width: w, height: h, dpr: devicePixelRatio || 1, reduced,
  };

  // The canvas stays transparent, over the nebula backdrop, until the first frame is drawn.
  canvas.style.opacity = '0';
  let lastStats = null, disposed = false, scene = null;
  const onReady = () => { canvas.style.opacity = ''; };
  const onStats = stats => { lastStats = stats; };
  // Bring a scene just started up to date.
  const start = s => {
    scene = s;
    s.resize(at.w, at.h);
    if (at.p !== null) s.setProgress(at.p);
    s.setVisible(at.visible);
    s.setHidden(at.hidden);
    if (at.lite) s.forceLite();
  };

  const onPage = async () => {
    const { createEndWorld } = await import('./EndWorld.js');
    if (disposed) return;
    let world;
    try {
      world = createEndWorld(canvas, { ...options, idle: idleFrame, onReady, onStats });
    } catch (err) {
      console.warn('End Dimension WebGL unavailable:', err);
      canvas.remove();
      return;
    }
    let visible = false, hidden = false;
    const stop = onFrame(dt => { if (visible && !hidden) world.frame(dt); });
    start({
      resize: world.resize,
      setProgress: world.setProgress,
      setPointer: world.setPointer,
      forceLite: world.forceLite,
      setVisible: v => { visible = v; },
      setHidden: v => { hidden = v; },
      dispose() { stop(); world.dispose(); },
    });
  };

  const inWorker = () => {
    let worker, offscreen;
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    } catch {
      return false;
    }
    try {
      offscreen = canvas.transferControlToOffscreen();
    } catch {
      worker.terminate();
      return false;
    }
    let drawn = false, failed = false;
    // The worker could not draw (no WebGL in workers, or no module workers):
    // the canvas now belongs to it, so the scene runs on the page on a fresh one.
    const fallBack = reason => {
      if (failed) return;
      failed = true;
      worker.terminate();
      if (disposed) return;
      console.warn('End Dimension worker unavailable, drawing on the page:', reason);
      scene = null;
      const fresh = canvas.cloneNode(false);
      canvas.replaceWith(fresh);
      canvas = fresh;
      onPage();
    };
    worker.onmessage = ({ data: { type, value } }) => {
      if (type === 'ready') { drawn = true; onReady(); }
      else if (type === 'stats') onStats(value);
      else if (type === 'error') fallBack(value);
    };
    worker.onerror = e => { if (!drawn) { e.preventDefault(); fallBack(e.message); } };
    worker.postMessage({ type: 'init', value: { canvas: offscreen, options } }, [offscreen]);
    const send = (type, value) => worker.postMessage({ type, value });
    start({
      resize: (w, h) => send('resize', [w, h]),
      setProgress: p => send('progress', p),
      setPointer: (x, y) => send('pointer', [x, y]),
      forceLite: () => send('lite'),
      setVisible: v => send('visible', v),
      setHidden: v => send('hidden', v),
      dispose: () => worker.terminate(),
    });
    return true;
  };

  if (!('transferControlToOffscreen' in canvas) || !inWorker()) onPage();

  const ro = new ResizeObserver(() => {
    [at.w, at.h] = size();
    scene?.resize(at.w, at.h);
  });
  ro.observe(container);

  // Frames are drawn only while the footer is near the viewport and the tab is shown.
  const io = new IntersectionObserver(entries => {
    at.visible = Boolean(entries[0]?.isIntersecting);
    scene?.setVisible(at.visible);
  }, { rootMargin: '200px 0px' });
  io.observe(sec);

  const onVisibility = () => {
    at.hidden = document.hidden;
    scene?.setHidden(at.hidden);
  };
  document.addEventListener('visibilitychange', onVisibility);

  // The camera drifts with the pointer on wide screens without reduced motion.
  const onPointerMove = e => {
    if (!at.visible || reduced || at.w < 760) return;
    scene?.setPointer((e.clientX / Math.max(1, innerWidth) - 0.5) * 2, (e.clientY / Math.max(1, innerHeight) - 0.5) * 2);
  };
  addEventListener('pointermove', onPointerMove, { passive: true });

  onLite(() => {
    at.lite = true;
    scene?.forceLite();
  });

  return {
    setProgress(p) {
      if (p === at.p) return;
      at.p = p;
      scene?.setProgress(p);
    },
    // The last figures the scene reported: frame rate, quality tier, draw calls.
    stats: () => lastStats,
    dispose() {
      disposed = true;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('pointermove', onPointerMove);
      scene?.dispose();
      scene = null;
    },
  };
}
