// Live canvas effects for the Stronghold Guild Hall team stage:
// twilight arch stars, warm lantern embers near the alcoves, and subtle
// powered-rail sparks. Pauses off-screen and tears down under lite or reduced motion.
import { onFrame, onLite, reduced, state } from './scroll.js';

function makeGlowSprite(coreRgb, haloRgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(12, 12, 0.5, 12, 12, 11.5);
  grad.addColorStop(0, `rgba(${coreRgb}, 1)`);
  grad.addColorStop(0.3, `rgba(${haloRgb}, 0.85)`);
  grad.addColorStop(0.65, `rgba(${haloRgb}, 0.22)`);
  grad.addColorStop(1, `rgba(${haloRgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 24, 24);
  return c;
}

const ARCH_STARS = [
  { x: 0.42, y: 0.24, phase: 0.3 },
  { x: 0.48, y: 0.19, phase: 1.4 },
  { x: 0.55, y: 0.22, phase: 2.6 },
  { x: 0.61, y: 0.28, phase: 3.9 },
  { x: 0.38, y: 0.32, phase: 4.8 },
  { x: 0.52, y: 0.31, phase: 5.7 },
];

export function initCrewFx(sec) {
  const canvas = sec?.querySelector('.pv-crew-fx');
  if (!canvas || reduced) {
    canvas?.remove();
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sprites = {
    lantern: makeGlowSprite('255, 246, 200', '245, 158, 11'),
    twilight: makeGlowSprite('240, 238, 255', '167, 139, 250'),
    emerald: makeGlowSprite('220, 255, 236', '52, 211, 153'),
    redstone: makeGlowSprite('255, 210, 210', '239, 68, 68'),
  };

  let w = 0, h = 0, visible = false, t = 0, acc = 0;
  const mobile = matchMedia('(max-width: 760px)').matches;
  const particles = [];

  function spawnParticle(p, randomY = false) {
    const depth = 0.25 + Math.random() * 0.75;
    const roll = Math.random();
    const kind = roll < 0.48 ? 'lantern' : roll < 0.78 ? 'twilight' : roll < 0.9 ? 'emerald' : 'redstone';

    p.depth = depth;
    p.sprite = sprites[kind];
    p.size = (mobile ? 5 : 6.5) + depth * (mobile ? 7 : 10);
    p.alpha = 0.3 + depth * 0.5;
    p.phase = Math.random() * Math.PI * 2;
    p.freq = 0.75 + Math.random() * 1.25;
    p.vy = -(12 + depth * 26);
    p.vx = (Math.random() - 0.5) * 16;
    p.sway = 10 + (1 - depth) * 14;

    if (randomY) {
      p.x = Math.random() * w;
      p.y = Math.random() * h;
    } else if (kind === 'lantern' || kind === 'emerald') {
      // Drift from the left and right Guild Hall alcoves.
      p.x = Math.random() < 0.5 ? w * (0.04 + Math.random() * 0.22) : w * (0.74 + Math.random() * 0.22);
      p.y = h * (0.55 + Math.random() * 0.45);
    } else {
      p.x = Math.random() * w;
      p.y = h + p.size + Math.random() * 24;
    }
    return p;
  }

  const size = () => {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    canvas.width = w;
    canvas.height = h;
    const target = mobile ? 14 : 40;
    while (particles.length < target) particles.push(spawnParticle({}, true));
    if (particles.length > target) particles.length = target;
  };

  size();
  const ro = new ResizeObserver(size);
  ro.observe(canvas);

  const io = new IntersectionObserver(entries => {
    visible = Boolean(entries[0]?.isIntersecting);
  }, { rootMargin: '200px 0px' });
  io.observe(sec);

  function drawStars() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ARCH_STARS.length; i++) {
      const s = ARCH_STARS[i];
      const pulse = Math.max(0, Math.sin(t * 1.7 + s.phase));
      if (pulse < 0.25) continue;
      const sz = (mobile ? 8 : 11) * (0.7 + pulse * 0.45);
      ctx.globalAlpha = 0.42 * pulse;
      ctx.drawImage(sprites.twilight, s.x * w - sz * 0.5, s.y * h - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  function drawParticles(dt) {
    const scrollBoost = state.vy * 0.03;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const wave = Math.sin(t * p.freq + p.phase);
      p.x += (p.vx + wave * p.sway) * dt;
      p.y += (p.vy - scrollBoost * p.depth) * dt;

      if (p.y < -p.size - 20 || p.y > h + p.size + 40 || p.x < -p.size - 30 || p.x > w + p.size + 30) {
        spawnParticle(p, false);
        continue;
      }

      const flicker = 0.65 + Math.sin(t * 2.8 + p.phase) * 0.35;
      ctx.globalAlpha = p.alpha * flicker;
      const half = p.size * 0.5;
      ctx.drawImage(p.sprite, p.x - half, p.y - half, p.size, p.size);
    }
    ctx.restore();
  }

  const stop = onFrame(dt => {
    if (!visible || document.hidden || Math.abs(state.vy) > 450) return false;
    acc += dt;
    if (acc < (mobile ? 1 / 24 : 1 / 30)) return true;
    const step = acc;
    acc = 0;
    t += step;
    ctx.clearRect(0, 0, w, h);
    drawStars();
    drawParticles(step);
    return true;
  });

  onLite(() => {
    stop();
    io.disconnect();
    ro.disconnect();
    canvas.remove();
  });
}
