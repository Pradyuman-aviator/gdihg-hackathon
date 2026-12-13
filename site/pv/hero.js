// Page-view countdown, snow, scroll parallax and the living wordmark (logo.js).
import { onFrame, onLite, reduced, state, kick } from './scroll.js';
import { setText } from './fx.js';
import { initLogo } from './logo.js';

// ---------- Countdown ----------
function countdown(el) {
  const { starts: startDate, ends: endDate } = document.getElementById('hero').dataset;
  const starts = Date.parse(startDate), ends = Date.parse(endDate);
  if (Number.isNaN(starts)) { el.remove(); return; }
  const units = [['days', 86400], ['hours', 3600], ['min', 60], ['sec', 1]];
  el.innerHTML = units.map(([l]) => `<div class="pv-unit"><b><span>00</span></b><small>${l}</small></div>`).join('');
  const spans = [...el.querySelectorAll('b span')];
  el.addEventListener('animationend', e => { if (e.animationName === 'pv-flip') e.target.classList.remove('flip'); });
  const tick = () => {
    const now = Date.now();
    if (now >= starts) {
      el.innerHTML = `<p class="pv-live">${!Number.isNaN(ends) && now >= ends ? 'That’s a wrap. Thanks for building with us!' : '● Hacking is live right now'}</p>`;
      return;
    }
    let s = Math.floor((starts - now) / 1000);
    units.forEach(([, size], i) => {
      const v = String(i === 0 ? Math.floor(s / size) : Math.floor(s / size) % (i === 1 ? 24 : 60)).padStart(2, '0');
      if (spans[i].textContent !== v) {
        setText(spans[i], v);
        if (!reduced) spans[i].classList.add('flip');
      }
    });
    setTimeout(tick, 1000 - (now % 1000));
  };
  tick();
}

export function initHero(root) {
  const hero = root.querySelector('.pv-hero');
  if (!hero) return;
  countdown(hero.querySelector('.pv-count'));
  initAurora(hero);
  initParallax(hero);
  initSnow(hero);
  initLogo(hero);
}

// The moving aurora (pv.css, .pv-sky-art) waits until the page has loaded and
// is idle, so it never competes with the hero artwork. Both of its images are
// decoded before the class goes on, so sky and curtains appear in the same
// frame; at rest they match the artwork. Reduced motion keeps the baked aurora.
function initAurora(hero) {
  if (reduced || !hero.querySelector('.pv-sky-art')) return;
  const start = () => {
    const base = matchMedia('(max-aspect-ratio: 4/5)').matches ? 'assets/hero-aurora-mobile' : 'assets/hero-aurora';
    Promise.all([`${base}-sky.webp`, `${base}.webp`].map(src => {
      const img = new Image();
      img.src = src;
      return img.decode();
    })).then(() => hero.classList.add('pv-sky-aurora-on'), () => {});
  };
  const idle = () => (window.requestIdleCallback || (f => setTimeout(f, 300)))(start, { timeout: 3000 });
  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true });
}

function makeFlakeSprite(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(12, 12, 0.5, 12, 12, 11.5);
  grad.addColorStop(0, `rgba(${rgb}, 1)`);
  grad.addColorStop(0.38, `rgba(${rgb}, 0.72)`);
  grad.addColorStop(0.75, `rgba(${rgb}, 0.18)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 24, 24);
  return c;
}

function initSnow(hero) {
  const bg = hero.querySelector('.pv-hero-bg');
  if (!bg || reduced) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'pv-hero-snow';
  canvas.setAttribute('aria-hidden', 'true');
  // Sibling outside .pv-hero-bg so per-frame snow draws never re-apply .pv-hero-bg's CSS mask.
  bg.after(canvas);

  const ctx = canvas.getContext('2d');
  const sprites = [
    makeFlakeSprite('246, 250, 255'),
    makeFlakeSprite('214, 240, 255'),
    makeFlakeSprite('209, 250, 229'),
  ];
  let w = 0, h = 0, dpr = 1;

  const flakes = [];
  const mobile = matchMedia('(max-width: 760px)').matches;
  function spawn(f, randomPos = false) {
    const depth = 0.32 + Math.random() * 0.68;
    f.depth = depth;
    f.size = (mobile ? 2.8 : 3.2) + depth * (mobile ? 5.2 : 6.4);
    f.vy = 18 + depth * 32;
    f.phase = Math.random() * Math.PI * 2;
    f.freq = 0.7 + Math.random() * 1.35;
    f.sway = 10 + (1 - depth) * 14 + Math.random() * 10;
    f.alpha = 0.28 + depth * 0.62;
    f.sprite = sprites[Math.random() < 0.18 ? 2 : Math.random() < 0.45 ? 1 : 0];
    if (randomPos) {
      f.x = Math.random() * (w + 80) - 40;
      f.y = Math.random() * (h + 40) - 20;
    } else if (Math.random() < 0.38) {
      // Enter from the windward left edge for continuous sideways drift.
      f.x = -f.size - Math.random() * 40;
      f.y = Math.random() * h * 0.88;
    } else {
      f.x = Math.random() * (w + 60) - 40;
      f.y = -f.size - Math.random() * 24;
    }
    return f;
  }

  function resize() {
    const rect = bg.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    // Soft glowing dots stay crisp at 1x resolution with 2.25x fewer fill pixels than 1.5x.
    dpr = 1;
    canvas.width = w;
    canvas.height = h;
    const targetCount = mobile
      ? Math.min(44, Math.max(26, Math.round((w * h) / 14000)))
      : Math.min(82, Math.max(46, Math.round((w * h) / 19000)));
    while (flakes.length < targetCount) flakes.push(spawn({}, true));
    if (flakes.length > targetCount) flakes.length = targetCount;
  }

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(bg);

  // The secret ending (ending.js) holds the snow still while it plays.
  let still = false;
  (window.__pv ??= {}).snow = { pause(on) { still = !!on; if (!still) kick(); } };
  let elapsed = 0;
  const stop = onFrame(dt => {
    if (still || document.hidden || state.y > h + 80) return false;
    elapsed += dt;
    // Smooth, organic mountain wind gusts blowing left-to-right with gentle swirl.
    const gust = 46 + Math.sin(elapsed * 0.42) * 26 + Math.sin(elapsed * 1.12) * 11;
    const scrollLift = state.vy * 0.04;

    ctx.clearRect(0, 0, w, h);
    const fadeStart = h * 0.7;
    const fadeSpan = Math.max(1, h - fadeStart);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const wave = Math.sin(elapsed * f.freq + f.phase);
      const vx = gust * (0.42 + f.depth * 0.85) + wave * f.sway;
      const vy = f.vy + Math.cos(elapsed * (f.freq * 0.8) + f.phase) * 7 - scrollLift * f.depth;
      f.x += vx * dt;
      f.y += vy * dt;

      if (f.y > h + f.size || f.x > w + f.size + 40 || f.x < -f.size - 80 || f.y < -f.size - 60) {
        spawn(f, false);
        continue;
      }

      const twinkle = 0.78 + Math.sin(elapsed * 2.1 + f.phase) * 0.22;
      const edgeFade = f.y > fadeStart ? Math.max(0, 1 - (f.y - fadeStart) / fadeSpan) : 1;
      ctx.globalAlpha = f.alpha * twinkle * edgeFade;
      const half = f.size * 0.5;
      ctx.drawImage(f.sprite, f.x - half, f.y - half, f.size, f.size);
    }
    ctx.globalAlpha = 1;
    return true;
  });

  onLite(() => {
    stop();
    ro.disconnect();
    canvas.remove();
  });
}

function initParallax(hero) {
  // Scrolling away zooms gently into the scene while keeping the background rock-steady on cursor moves.
  const media = hero.querySelector('.pv-hero-media');
  const inner = hero.querySelector('.pv-hero-inner');
  const cue = hero.querySelector('.pv-cue');
  if (reduced) return;
  const dim = document.createElement('i');
  dim.className = 'pv-hero-dim';
  dim.setAttribute('aria-hidden', 'true');
  media.append(dim);
  let shown = -1, k = 0, heroH = hero.offsetHeight;
  addEventListener('resize', () => { heroH = hero.offsetHeight; });
  onFrame(dt => {
    if (state.y > heroH * 1.2 && shown > 0.99) return false;
    const target = Math.min(1, Math.max(0, state.y / Math.max(1, heroH)));
    k += (target - k) * Math.min(1, dt * 10);
    if (Math.abs(k - shown) <= 0.0005 || k > 1.01) return Math.abs(target - k) > 0.001;
    shown = k;
    media.style.transform = `scale(${(1 + k * 0.14).toFixed(4)})`;
    dim.style.opacity = (k * 0.28).toFixed(3);
    inner.style.transform = `translate3d(0, ${k * -8}vh, 0) scale(${1 - k * 0.06})`;
    inner.style.opacity = String(Math.max(0, 1 - k * 1.45));
    if (cue) cue.style.opacity = String(Math.max(0, 1 - k * 5));
    return Math.abs(target - k) > 0.0005;
  });
}
