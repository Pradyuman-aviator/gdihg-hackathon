// Live canvas effects for the Treasure Vault prizes stage:
// breathing golden skylight rays, twinkling ore/gem glints, and rising treasure
// embers & enchantment motes. Pauses when off-screen and tears down under lite
// or reduced-motion mode.
import { onFrame, onLite, reduced, state } from './scroll.js';

function makeGlowSprite(coreRgb, haloRgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 28;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(14, 14, 0.5, 14, 14, 13.5);
  grad.addColorStop(0, `rgba(${coreRgb}, 1)`);
  grad.addColorStop(0.28, `rgba(${haloRgb}, 0.85)`);
  grad.addColorStop(0.62, `rgba(${haloRgb}, 0.25)`);
  grad.addColorStop(1, `rgba(${haloRgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 28, 28);
  return c;
}

const ORE_GLINTS = [
  // Left wall ores & chest highlights
  { x: 0.06, y: 0.34, kind: 'gold', phase: 0.2 },
  { x: 0.09, y: 0.43, kind: 'diamond', phase: 1.5 },
  { x: 0.05, y: 0.56, kind: 'emerald', phase: 2.7 },
  { x: 0.14, y: 0.78, kind: 'gold', phase: 3.4 },
  { x: 0.24, y: 0.82, kind: 'emerald', phase: 4.1 },
  // Right wall ores & chest highlights
  { x: 0.94, y: 0.36, kind: 'gold', phase: 0.9 },
  { x: 0.91, y: 0.48, kind: 'diamond', phase: 2.1 },
  { x: 0.93, y: 0.62, kind: 'emerald', phase: 3.8 },
  { x: 0.84, y: 0.79, kind: 'gold', phase: 4.9 },
  { x: 0.76, y: 0.83, kind: 'diamond', phase: 5.5 },
];

export function initAwardsFx(sec) {
  const canvas = sec?.querySelector('.pv-awards-fx');
  if (!canvas || reduced) {
    canvas?.remove();
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sprites = {
    gold: makeGlowSprite('255, 250, 210', '255, 198, 64'),
    emerald: makeGlowSprite('220, 255, 236', '52, 211, 153'),
    diamond: makeGlowSprite('224, 252, 255', '79, 209, 197'),
    amethyst: makeGlowSprite('248, 224, 255', '192, 132, 252'),
    nether: makeGlowSprite('255, 216, 150', '255, 92, 28'),
    sulfur: makeGlowSprite('246, 255, 175', '190, 242, 36'),
    sift: makeGlowSprite('255, 226, 244', '236, 72, 153'),
  };

  let w = 0, h = 0, visible = false, t = 0, acc = 0;
  const mobile = matchMedia('(max-width: 760px)').matches;
  const particles = [];

  function spawnParticle(p, randomY = false) {
    const depth = 0.25 + Math.random() * 0.75;
    const roll = Math.random();
    const kind = roll < 0.28 ? 'gold' : roll < 0.44 ? 'amethyst' : roll < 0.58 ? 'nether' : roll < 0.72 ? 'emerald' : roll < 0.84 ? 'diamond' : roll < 0.92 ? 'sift' : 'sulfur';

    p.depth = depth;
    p.sprite = sprites[kind];
    p.size = (mobile ? 5.5 : 7) + depth * (mobile ? 8 : 11);
    p.alpha = 0.34 + depth * 0.54;
    p.phase = Math.random() * Math.PI * 2;
    p.freq = 0.8 + Math.random() * 1.4;
    p.vy = -(16 + depth * 32);
    p.vx = (Math.random() - 0.5) * 18;
    p.sway = 12 + (1 - depth) * 16;

    if (randomY) {
      p.x = Math.random() * w;
      p.y = Math.random() * h;
    } else if (Math.random() < 0.58) {
      // Rise from the left/right treasure chest steps or central dais.
      const sideRoll = Math.random();
      p.x = sideRoll < 0.38
        ? w * (0.06 + Math.random() * 0.24)
        : sideRoll < 0.76
          ? w * (0.7 + Math.random() * 0.24)
          : w * (0.36 + Math.random() * 0.28);
      p.y = h * (0.72 + Math.random() * 0.3);
    } else {
      p.x = Math.random() * w;
      p.y = h + p.size + Math.random() * 30;
    }
    return p;
  }

  let beamGrad = null;
  const size = () => {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    canvas.width = w;
    canvas.height = h;
    const cx = w * 0.5;
    beamGrad = ctx.createLinearGradient(cx, 0, cx, h * 0.85);
    beamGrad.addColorStop(0, 'rgba(255, 224, 130, 0.12)');
    beamGrad.addColorStop(0.45, 'rgba(110, 231, 183, 0.055)');
    beamGrad.addColorStop(1, 'rgba(255, 209, 102, 0)');
    const target = mobile ? 18 : 54;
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

  function drawSkylightBeam() {
    if (!beamGrad) return;
    const pulse = 0.78 + Math.sin(t * 1.5) * 0.22;
    const cx = w * 0.5;
    const topW = Math.max(90, w * 0.11);
    const botW = Math.max(240, w * 0.36);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = pulse;
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(cx - topW, 0);
    ctx.lineTo(cx + topW, 0);
    ctx.lineTo(cx + botW, h * 0.85);
    ctx.lineTo(cx - botW, h * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawOreGlints() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ORE_GLINTS.length; i++) {
      const g = ORE_GLINTS[i];
      const wave = Math.max(0, Math.sin(t * 2.1 + g.phase));
      if (wave < 0.35) continue;
      const k = (wave - 0.35) / 0.65;
      const gx = g.x * w;
      const gy = g.y * h;
      const s = (mobile ? 11 : 15) * (0.65 + k * 0.55);
      ctx.globalAlpha = 0.45 * k;
      ctx.drawImage(sprites[g.kind], gx - s * 0.5, gy - s * 0.5, s, s);
    }
    ctx.restore();
  }

  function drawParticles(dt) {
    const scrollBoost = state.vy * 0.035;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const wave = Math.sin(t * p.freq + p.phase);
      p.x += (p.vx + wave * p.sway) * dt;
      p.y += (p.vy - scrollBoost * p.depth) * dt;

      if (p.y < -p.size - 20 || p.y > h + p.size + 50 || p.x < -p.size - 30 || p.x > w + p.size + 30) {
        spawnParticle(p, false);
        continue;
      }

      const flicker = 0.68 + Math.sin(t * 3.1 + p.phase) * 0.32;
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
    drawSkylightBeam();
    drawOreGlints();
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
