// Animated falling Minecraft-style cherry blossom petals for the Sponsors section.
// Renders pixel-art square/rectangular petals onto a dedicated <canvas> layer,
// scales count with section width, caps DPR at 2, pauses off-screen via
// IntersectionObserver, respects prefers-reduced-motion, and exposes cleanup.

export const CHERRY_PETAL_CONFIG = {
  minCount: 28,
  maxCount: 70,
  widthPerPetal: 20,
  minSpeed: 24,
  maxSpeed: 56,
  speedScale: 1,
  minSize: 5,
  maxSize: 10,
  colors: ['#ffc2dd', '#ffadd0', '#f58bb8', '#ffd9e8'],
};

const MAX_DT = 0.05;
const MAX_DPR = 2;

export function initCherryPetals(section, options = {}) {
  const canvas = section?.querySelector('.pv-cherry-petals');
  if (!section || !canvas) return () => {};

  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const cfg = {
    ...CHERRY_PETAL_CONFIG,
    ...options,
    colors: options.colors?.length ? options.colors : CHERRY_PETAL_CONFIG.colors,
  };

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isMobile = () => window.innerWidth <= 760;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let visible = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime = 0;
  let elapsed = 0;
  let frameAcc = 0;
  const petals = [];

  const rand = (min, max) => min + Math.random() * (max - min);

  function targetCountForWidth(w) {
    if (isMobile()) return Math.round(Math.min(22, Math.max(12, w / 24)));
    return Math.round(Math.min(cfg.maxCount, Math.max(cfg.minCount, w / cfg.widthPerPetal)));
  }

  function resetPetal(petal, randomY = false) {
    const baseSize = rand(cfg.minSize, cfg.maxSize);
    const isRect = Math.random() < 0.65;
    petal.w = Math.max(3, Math.round(baseSize));
    petal.h = isRect ? Math.max(3, Math.round(baseSize * rand(0.55, 0.8))) : petal.w;
    petal.x = rand(0, Math.max(1, width));
    petal.y = randomY ? rand(-20, Math.max(1, height)) : -petal.h - rand(4, 36);
    petal.vy = rand(cfg.minSpeed, cfg.maxSpeed) * cfg.speedScale;
    petal.vx = rand(-10, 12);
    petal.swayAmp = rand(10, 26);
    petal.swayFreq = rand(0.8, 1.8);
    petal.phase = rand(0, Math.PI * 2);
    petal.angle = rand(0, Math.PI * 2);
    petal.rotSpeed = rand(-1.15, 1.15);
    petal.alpha = rand(0.62, 0.95);
    petal.color = cfg.colors[(Math.random() * cfg.colors.length) | 0];
    return petal;
  }

  function syncCount() {
    const target = targetCountForWidth(width);
    while (petals.length < target) petals.push(resetPetal({}, true));
    if (petals.length > target) petals.length = target;
  }

  function resize() {
    if (destroyed) return;
    const rect = section.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(rect.width));
    const nextH = Math.max(1, Math.round(rect.height));
    const nextDpr = isMobile() ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);

    if (nextW === width && nextH === height && nextDpr === dpr) return;

    width = nextW;
    height = nextH;
    dpr = nextDpr;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    syncCount();
    if (motionQuery.matches) drawFrame(0);
  }

  function drawFrame(dt) {
    ctx.clearRect(0, 0, width, height);
    elapsed += dt;

    const fadeBand = Math.min(96, height * 0.12);

    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      if (dt > 0) {
        const sway = Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;
        p.x += (p.vx + sway) * dt;
        p.y += p.vy * dt;
        p.angle += p.rotSpeed * dt;

        if (p.y - p.h > height + 16) {
          resetPetal(p, false);
          continue;
        }
        if (p.x < -24) p.x = width + 18;
        else if (p.x > width + 24) p.x = -18;
      }

      // Softly fade petals near top/bottom edges so section transitions stay seamless.
      let edgeAlpha = 1;
      if (fadeBand > 0) {
        if (p.y < fadeBand) edgeAlpha = Math.max(0, p.y / fadeBand);
        else if (p.y > height - fadeBand) edgeAlpha = Math.max(0, (height - p.y) / fadeBand);
      }

      const alpha = p.alpha * edgeAlpha;
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      ctx.restore();
    }
  }

  function stopLoop() {
    if (!rafId) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function tick(now) {
    rafId = 0;
    if (destroyed || !visible || document.hidden || motionQuery.matches) return;
    const rawDt = Math.min(MAX_DT, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (isMobile()) {
      frameAcc += rawDt;
      if (frameAcc < 1 / 24) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      drawFrame(Math.min(frameAcc, MAX_DT));
      frameAcc = 0;
    } else {
      drawFrame(rawDt);
    }
    rafId = requestAnimationFrame(tick);
  }

  function syncLoop() {
    if (destroyed) return;
    if (motionQuery.matches) {
      stopLoop();
      drawFrame(0);
      return;
    }
    if (visible && !document.hidden) {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    } else {
      stopLoop();
    }
  }

  resize();

  const onResize = () => resize();
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', syncLoop);

  const onMotionChange = () => syncLoop();
  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', onMotionChange);
  } else if (typeof motionQuery.addListener === 'function') {
    motionQuery.addListener(onMotionChange);
  }

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(resize);
    ro.observe(section);
  }

  const io = new IntersectionObserver(
    entries => {
      visible = Boolean(entries[0]?.isIntersecting);
      syncLoop();
    },
    { rootMargin: '120px 0px' },
  );
  io.observe(section);

  return function destroy() {
    if (destroyed) return;
    destroyed = true;
    stopLoop();
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', syncLoop);
    if (typeof motionQuery.removeEventListener === 'function') {
      motionQuery.removeEventListener('change', onMotionChange);
    } else if (typeof motionQuery.removeListener === 'function') {
      motionQuery.removeListener(onMotionChange);
    }
    ro?.disconnect();
    io.disconnect();
  };
}
