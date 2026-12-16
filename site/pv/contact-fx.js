// Live canvas effects for the Nether Portal contact/registration stage:
// glowing fiery lava embers, swirling purple Nether portal particles,
// portal vortex shimmer + forked lightning arcs, and flowing cliff lavafalls.
// Pauses when off-screen and tears down cleanly under lite or reduced-motion mode.
import { onFrame, onLite, reduced, state } from './scroll.js';

const LAVA_FALLS = [
  { x0: 0.055, x1: 0.165, y0: 0.29, y1: 0.94 },
  { x0: 0.855, x1: 0.965, y0: 0.22, y1: 0.94 },
];

function makeGlowSprite(coreRgb, haloRgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 28;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(14, 14, 0.5, 14, 14, 13.5);
  grad.addColorStop(0, `rgba(${coreRgb}, 1)`);
  grad.addColorStop(0.28, `rgba(${haloRgb}, 0.86)`);
  grad.addColorStop(0.62, `rgba(${haloRgb}, 0.28)`);
  grad.addColorStop(1, `rgba(${haloRgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 28, 28);
  return c;
}

export function initContactFx(sec) {
  const canvas = sec?.querySelector('.pv-contact-fx');
  const img = sec?.querySelector('.pv-contact-img');
  if (!canvas || reduced) {
    canvas?.remove();
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sprites = {
    goldFire: makeGlowSprite('255, 248, 196', '255, 178, 56'),
    lavaFire: makeGlowSprite('255, 224, 130', '255, 94, 20'),
    portalLight: makeGlowSprite('250, 232, 255', '192, 132, 252'),
    portalMagenta: makeGlowSprite('253, 214, 255', '217, 70, 239'),
    soulTeal: makeGlowSprite('224, 255, 248', '45, 212, 191'),
  };

  let w = 0, h = 0, visible = false, t = 0, acc = 0;
  const imgRect = { x: 0, y: 0, w: 1, h: 1 };

  const measureImg = () => {
    const natW = img?.naturalWidth || 1600;
    const natH = img?.naturalHeight || 900;
    const scale = Math.max(w / natW, h / natH);
    const rw = natW * scale;
    const rh = natH * scale;
    imgRect.w = rw;
    imgRect.h = rh;
    imgRect.x = (w - rw) * 0.5;
    imgRect.y = (h - rh) * 0.24;
  };

  // Drifting ambient fiery lava embers & glowing Nether portal particles across the full stage.
  const particles = [];
  const mobile = matchMedia('(max-width: 760px)').matches;

  function spawnParticle(p, randomPos = false) {
    const depth = 0.28 + Math.random() * 0.72;
    const kindRoll = Math.random();
    const isPortal = kindRoll < 0.44;
    const isSoul = !isPortal && kindRoll > 0.91;

    p.depth = depth;
    p.isPortal = isPortal;
    p.size = (mobile ? 6 : 7.5) + depth * (mobile ? 9 : 13);
    p.alpha = 0.36 + depth * 0.56;
    p.phase = Math.random() * Math.PI * 2;
    p.freq = 0.9 + Math.random() * 1.5;

    if (isSoul) {
      p.sprite = sprites.soulTeal;
      p.vy = -(16 + depth * 28);
      p.vx = (Math.random() - 0.5) * 24;
      p.sway = 14 + Math.random() * 14;
    } else if (isPortal) {
      p.sprite = Math.random() < 0.55 ? sprites.portalLight : sprites.portalMagenta;
      p.vy = -(18 + depth * 36);
      p.vx = (Math.random() - 0.5) * 34;
      p.sway = 18 + Math.random() * 20;
    } else {
      p.sprite = Math.random() < 0.45 ? sprites.goldFire : sprites.lavaFire;
      p.vy = -(28 + depth * 54);
      p.vx = (Math.random() - 0.5) * 26;
      p.sway = 16 + (1 - depth) * 18;
    }

    if (randomPos) {
      p.x = Math.random() * w;
      p.y = Math.random() * h;
    } else if (isPortal) {
      // Half of portal particles emanate around the portal column; others drift stage-wide.
      const cx = imgRect.x + 0.486 * imgRect.w;
      const cy = imgRect.y + 0.34 * imgRect.h;
      if (Math.random() < 0.55) {
        p.x = cx + (Math.random() - 0.5) * Math.max(260, w * 0.42);
        p.y = cy + (Math.random() - 0.25) * h * 0.55;
      } else {
        p.x = Math.random() * w;
        p.y = h + p.size;
      }
    } else {
      // Fire embers rise from the bottom lava pools & side lavafalls.
      if (Math.random() < 0.48) {
        p.x = Math.random() < 0.5 ? Math.random() * (w * 0.26) : w - Math.random() * (w * 0.26);
        p.y = h * (0.55 + Math.random() * 0.48);
      } else {
        p.x = Math.random() * w;
        p.y = h + p.size + Math.random() * 40;
      }
    }
    return p;
  }

  const size = () => {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    canvas.width = w;
    canvas.height = h;
    measureImg();
    const targetCount = mobile ? 42 : 76;
    while (particles.length < targetCount) particles.push(spawnParticle({}, true));
    if (particles.length > targetCount) particles.length = targetCount;
  };

  size();
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  img?.addEventListener('load', measureImg, { once: true });

  const io = new IntersectionObserver(entries => {
    visible = Boolean(entries[0]?.isIntersecting);
  }, { rootMargin: '180px 0px' });
  io.observe(sec);

  // Flowing molten ribbons down both cliffs.
  const lavaDrops = Array.from({ length: 28 }, (_, i) => ({
    side: i % 2,
    u: ((i * 29) % 100) / 100,
    v: ((i * 41) % 100) / 100,
    speed: 0.16 + (i % 4) * 0.05,
    len: 12 + (i % 4) * 7,
    w: 2 + (i % 3),
  }));

  const bolt = { life: 0, max: 0.34, xFrac: 0.5, seed: 1 };
  const toCanvas = (nx, ny) => [imgRect.x + nx * imgRect.w, imgRect.y + ny * imgRect.h];

  const portalGlow = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(245, 208, 254, 0.36)');
    grad.addColorStop(0.45, 'rgba(192, 132, 252, 0.24)');
    grad.addColorStop(1, 'rgba(107, 47, 209, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return c;
  })();

  const drawPortalVortexAndLightning = dt => {
    const cx = imgRect.x + 0.486 * imgRect.w;
    const cy = imgRect.y + 0.335 * imgRect.h;
    const pw = 0.095 * imgRect.w;
    const ph = 0.275 * imgRect.h;

    const pulse = 0.72 + Math.sin(t * 2.6) * 0.28;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.drawImage(portalGlow, cx - pw * 1.15, cy - ph * 0.92, pw * 2.3, ph * 1.84);
    ctx.restore();

    bolt.life -= dt;
    if (bolt.life <= -0.38 && Math.random() < dt * 2.2) {
      bolt.life = bolt.max;
      bolt.xFrac = 0.28 + Math.random() * 0.44;
      bolt.seed = Math.random() * 100;
    }
    if (bolt.life > 0) {
      const k = bolt.life / bolt.max;
      ctx.save();
      ctx.beginPath();
      let bx = cx + (bolt.xFrac - 0.5) * pw * 0.75;
      const topY = cy - ph * 0.46;
      const segs = 7;
      ctx.moveTo(bx, topY);
      for (let s = 1; s <= segs; s++) {
        bx += Math.sin(bolt.seed + s * 4.7) * 10;
        ctx.lineTo(bx, topY + (ph * 0.9 * s) / segs);
      }
      ctx.strokeStyle = `rgba(217, 70, 239, ${(0.36 * k).toFixed(3)})`;
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = `rgba(250, 232, 255, ${(0.88 * k).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
  };

  const drawLavaStreams = dt => {
    for (let i = 0; i < lavaDrops.length; i++) {
      const d = lavaDrops[i];
      const f = LAVA_FALLS[d.side];
      d.v += d.speed * dt;
      if (d.v > 1) d.v -= 1;
      const [x, y] = toCanvas(f.x0 + d.u * (f.x1 - f.x0), f.y0 + d.v * (f.y1 - f.y0));
      const fade = Math.sin(d.v * Math.PI);
      if (fade <= 0.05) continue;
      ctx.fillStyle = `rgba(255, 228, 128, ${(0.68 * fade).toFixed(3)})`;
      ctx.fillRect(Math.round(x), Math.round(y), d.w, d.len);
      ctx.fillStyle = `rgba(255, 115, 24, ${(0.48 * fade).toFixed(3)})`;
      ctx.fillRect(Math.round(x) - 1, Math.round(y + 2), d.w + 2, d.len + 5);
    }
  };

  const drawDriftingParticles = dt => {
    const scrollBoost = state.vy * 0.04;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const wave = Math.sin(t * p.freq + p.phase);
      const vx = p.vx + wave * p.sway;
      const vy = p.vy - scrollBoost * p.depth;
      p.x += vx * dt;
      p.y += vy * dt;

      if (p.y < -p.size - 20 || p.y > h + p.size + 60 || p.x < -p.size - 40 || p.x > w + p.size + 40) {
        spawnParticle(p, false);
        continue;
      }

      const flicker = 0.72 + Math.sin(t * 3.4 + p.phase) * 0.28;
      ctx.globalAlpha = p.alpha * flicker;
      const half = p.size * 0.5;
      ctx.drawImage(p.sprite, p.x - half, p.y - half, p.size, p.size);
    }
    ctx.restore();
  };

  const stop = onFrame(dt => {
    if (!visible || document.hidden || Math.abs(state.vy) > 450) return false;
    acc += dt;
    if (acc < (mobile ? 1 / 24 : 1 / 30)) return true;
    const step = acc;
    acc = 0;
    t += step;
    ctx.clearRect(0, 0, w, h);
    drawPortalVortexAndLightning(step);
    drawLavaStreams(step);
    drawDriftingParticles(step);
    return true;
  });

  onLite(() => {
    stop();
    io.disconnect();
    ro.disconnect();
    canvas.remove();
  });
}
