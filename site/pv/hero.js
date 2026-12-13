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

// The parallax pose of .pv-hero-inner as initParallax last wrote it. The
// settled snow maps falling flakes into the inner's own coordinates with it,
// so it never reads the moving boxes back from the layout.
const pose = { s: 1, ty: 0, alpha: 1 };

function initSnow(hero) {
  const bg = hero.querySelector('.pv-hero-bg');
  if (!bg) return;
  const piles = initPiles(hero);
  if (reduced) return;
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
  let w = 0, h = 0, dpr = 1, lite = false;

  // Flakes fall under gravity G against linear air drag. Drag pulls a flake's
  // velocity towards the air's; at rest relative to the air the two balance at
  // the flake's terminal speed vt, so drag = G / vt and a flake takes about
  // vt / G seconds (0.1–0.4 s) to catch up with a gust. Nearer (bigger) flakes
  // fall faster, as before.
  const G = 140;
  const flakes = [];
  const mobile = matchMedia('(max-width: 760px)').matches;
  function spawn(f, randomPos = false) {
    const depth = 0.32 + Math.random() * 0.68;
    f.depth = depth;
    f.size = (mobile ? 2.8 : 3.2) + depth * (mobile ? 5.2 : 6.4);
    f.vt = 18 + depth * 32;
    f.drag = G / f.vt;
    f.phase = Math.random() * Math.PI * 2;
    f.freq = 0.7 + Math.random() * 1.35;
    f.sway = 10 + (1 - depth) * 14 + Math.random() * 10;
    f.alpha = 0.28 + depth * 0.62;
    f.sprite = sprites[Math.random() < 0.18 ? 2 : Math.random() < 0.45 ? 1 : 0];
    // Only the nearer flakes share the boxes' plane and settle on them; the
    // far ones keep falling behind.
    f.lands = depth > 0.6;
    f.vx = 40 * (0.42 + depth * 0.85);
    f.vy = f.vt;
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
    let targetCount = mobile
      ? Math.min(44, Math.max(26, Math.round((w * h) / 14000)))
      : Math.min(82, Math.max(46, Math.round((w * h) / 19000)));
    // Lite mode keeps the snow (and the piles) with half the flakes.
    if (lite) targetCount = Math.round(targetCount / 2);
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
    const catching = piles.catching();

    ctx.clearRect(0, 0, w, h);
    const fadeStart = h * 0.7;
    const fadeSpan = Math.max(1, h - fadeStart);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      // The air a flake falls through: the gust (scaled with depth for
      // parallax) plus its own flutter, sideways and a little up and down.
      const airX = gust * (0.42 + f.depth * 0.85) + Math.sin(elapsed * f.freq + f.phase) * f.sway;
      const airY = Math.cos(elapsed * (f.freq * 0.8) + f.phase) * 7;
      const e = Math.min(1, f.drag * dt);
      f.vx += (airX - f.vx) * e;
      f.vy += (airY + f.vt - f.vy) * e;
      const py = f.y;
      f.x += f.vx * dt;
      f.y += (f.vy - scrollLift * f.depth) * dt;

      if (f.y > h + f.size || f.x > w + f.size + 40 || f.x < -f.size - 80 || f.y < -f.size - 60) {
        spawn(f, false);
        continue;
      }
      if (catching && f.lands && piles.land(f.x, py, f.y, f.size)) {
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
    piles.frame(dt, gust);
    return true;
  });

  onLite(() => { lite = true; resize(); });
}

// ---------- Settled snow ----------
// Snow settles on the top edge of each countdown box and both buttons. Each
// edge is a 1D height map of 3 px bins. Every frame a bin gains fine snow
// (too small to draw as flakes) and the drawn flakes that land on it, melts
// in proportion to its height, and may not stand more than REPOSE above a
// neighbour: the excess slides over (angle of repose), and off the ends as
// small falling chunks. Gain and melt balance near 8 px (capped at 9), so
// piles build up over half a minute and then hold steady, never growing forever.
//
// The piles draw on one small canvas inside .pv-hero-inner, above the boxes
// and buttons. Living inside the inner, the canvas rides its parallax
// transform and fade on the compositor, so a scrolling hero never redraws
// the piles. Positions are read from the layout only when something resizes
// (offsetLeft/Top, which ignore transforms), never per frame. Falling flakes
// are in hero coordinates and are mapped into the inner with `pose`.
const BIN = 3, MAX_T = 8, MAX_BINS = 720, MAX_CHUNKS = 38;
const REPOSE = 1;       // px a bin may stand above its 3 px neighbour (about 18°)
const MELT = 0.06;      // share of a bin's height lost per second
const FALLOUT = 0.48;   // px of fine snow per bin per second; settles near FALLOUT / MELT = 8 px
const CLUMP = 0.9;      // fine snow lands in clumps of this height (plus half on each side)
const SPILL = 10;       // px·bins that slide off an end before a chunk drops
const FALL = 84;        // canvas room below the lowest box for chunks to fall through
const CHUNK_G = 600, CHUNK_VT = 300;

function initPiles(hero) {
  const inner = hero.querySelector('.pv-hero-inner');
  const count = hero.querySelector('.pv-count');
  const cta = hero.querySelector('.pv-hero-cta');
  if (!inner || !count) return { catching: () => false, land: () => false, frame() {} };
  const canvas = document.createElement('canvas');
  canvas.className = 'pv-hero-pile';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = canvas.height = 1;
  inner.append(canvas);
  const ctx = canvas.getContext('2d');
  const wrap = cta?.querySelector('.pv-devfolio-wrap');
  const ghost = cta?.querySelector('.pv-btn-ghost');

  // Targets (boxes and buttons) and their bins, in typed arrays: nothing is
  // allocated while the snow runs.
  const els = [];
  const tx0 = new Float32Array(MAX_T), tTop = new Float32Array(MAX_T), tHold = new Float32Array(MAX_T);
  const tSpill = new Float32Array(MAX_T * 2), tAcc = new Float32Array(MAX_T);
  const tB0 = new Uint16Array(MAX_T), tN = new Uint16Array(MAX_T);
  const tDirty = new Uint8Array(MAX_T);   // pile needs drawing: 1 on the next pass, 2 now
  const hgt = new Float32Array(MAX_BINS), old = new Float32Array(MAX_BINS);
  const shown = new Uint8Array(MAX_BINS);
  const cx = new Float32Array(MAX_CHUNKS), cy = new Float32Array(MAX_CHUNKS);
  const cvx = new Float32Array(MAX_CHUNKS), cvy = new Float32Array(MAX_CHUNKS);
  const cw = new Float32Array(MAX_CHUNKS), ch = new Float32Array(MAX_CHUNKS);
  const csrc = new Int8Array(MAX_CHUNKS);
  let nT = 0, nBins = 0, nC = 0, cap = 8, measured = false;
  let ix = 0, iy = 0, ox = 0, oy = 0, heroLeft = 0, iw = 0;
  let bandY = 0, canvasH = 1, hitTop = 0, hitBottom = 0;
  // Hero → inner coordinates for this frame: lx = hx * a + bx, ly = hy * a + by.
  let a = 1, bx = 0, by = 0;
  let hoverHost = null;

  const devfolioButton = () => wrap.classList.contains('is-sdk-ready')
    ? wrap.querySelector('iframe') || wrap.querySelector('.apply-button')
    : wrap.querySelector('.pv-devfolio-fallback');

  function measure() {
    iw = inner.offsetWidth;
    if (!iw) return;
    ix = inner.offsetLeft; iy = inner.offsetTop;
    ox = iw / 2; oy = inner.offsetHeight / 2;
    heroLeft = hero.getBoundingClientRect().left;
    cap = iw < 700 ? 8 : 9;
    const list = [...count.querySelectorAll('.pv-unit, .pv-live')];
    if (wrap) list.push(devfolioButton());
    if (ghost) list.push(ghost);
    // Keep the snow already on an element, stretched to its new width.
    const prevEls = els.slice(), prevB0 = tB0.slice(), prevN = tN.slice();
    old.set(hgt.subarray(0, nBins));
    nT = 0; nBins = 0;
    let top = Infinity, lowTop = -Infinity, bottom = -Infinity;
    for (const el of list) {
      const w = el?.offsetWidth;
      if (!w || nT === MAX_T) continue;
      let x = 0, y = 0;
      for (let e = el; e && e !== inner; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
      // Rounded corners shed their snow: start the pile a little way in.
      const inset = Math.min(10, (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) * 0.45);
      const n = Math.min(Math.floor((w - inset * 2) / BIN), MAX_BINS - nBins);
      if (n < 4) continue;
      const t = nT++;
      els[t] = el;
      tx0[t] = Math.round(x + (w - n * BIN) / 2);
      tTop[t] = y; tB0[t] = nBins; tN[t] = n;
      tSpill[t * 2] = tSpill[t * 2 + 1] = 0;
      tHold[t] = hoverHost && hoverHost.contains(el) ? Infinity : 0;
      const p = prevEls.indexOf(el);
      for (let i = 0; i < n; i++) {
        // A light dusting to start with.
        hgt[nBins + i] = p < 0 ? 0.6 + Math.random() * 1.4 : old[prevB0[p] + Math.floor(i * prevN[p] / n)];
      }
      nBins += n;
      top = Math.min(top, y); lowTop = Math.max(lowTop, y);
      bottom = Math.max(bottom, y + el.offsetHeight);
    }
    els.length = nT;
    measured = nT > 0;
    if (!measured) { canvas.width = canvas.height = 1; return; }
    hitTop = top - cap - 4; hitBottom = lowTop + 2;
    bandY = Math.floor(top - cap - 12);
    canvasH = Math.ceil(bottom + FALL - bandY);
    if (canvas.width !== iw || canvas.height !== canvasH) {
      canvas.width = iw; canvas.height = canvasH;
      canvas.style.width = `${iw}px`; canvas.style.height = `${canvasH}px`;
    }
    canvas.style.top = `${bandY}px`;
    a = 1 / pose.s; bx = ox - (ix + ox) * a; by = oy - (iy + oy + pose.ty) * a;
    if (reduced) settle(); else step(0);
    drawAll();
  }

  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; measure(); });
  };
  const ro = new ResizeObserver(schedule);
  for (const el of [hero, inner, count, cta, ghost, wrap, wrap?.querySelector('.pv-devfolio-fallback'), wrap?.querySelector('.apply-button')]) {
    if (el) ro.observe(el);
  }
  addEventListener('resize', schedule);
  // The countdown turns into a "live" note; the Devfolio SDK swaps its button in.
  const mo = new MutationObserver(schedule);
  mo.observe(count, { childList: true });
  if (wrap) mo.observe(wrap, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  // Reduced motion: small still caps, shaped like a settled pile.
  function settle() {
    for (let t = 0; t < nT; t++) {
      const n = tN[t], b0 = tB0[t];
      for (let i = 0; i < n; i++) {
        const edge = Math.min(i, n - 1 - i);
        hgt[b0 + i] = Math.min(cap * 0.55, REPOSE * edge + 1) + ((i * 7 + t * 3) % 5 === 0 ? 1 : 0);
        shown[b0 + i] = hgt[b0 + i] + 0.35 | 0;
      }
    }
  }

  function deposit(t, i, amount) {
    hgt[i] += amount;
    if (i > tB0[t]) hgt[i - 1] += amount * 0.5;
    if (i < tB0[t] + tN[t] - 1) hgt[i + 1] += amount * 0.5;
  }

  function chunk(x, y, w, hh, vx, vy, src) {
    if (nC === MAX_CHUNKS) return;
    cx[nC] = x; cy[nC] = y; cw[nC] = w; ch[nC] = hh; cvx[nC] = vx; cvy[nC] = vy; csrc[nC] = src;
    nC++;
  }

  function relax(i) {
    const d = hgt[i] - hgt[i + 1];
    if (d > REPOSE) { const m = (d - REPOSE) * 0.5; hgt[i] -= m; hgt[i + 1] += m; }
    else if (d < -REPOSE) { const m = (-d - REPOSE) * 0.5; hgt[i] += m; hgt[i + 1] -= m; }
  }

  function step(dt) {
    const melt = 1 - MELT * dt;
    for (let t = 0; t < nT; t++) {
      const b0 = tB0[t], b1 = b0 + tN[t];
      // A hovered or just-tapped button holds no snow.
      const held = tHold[t] > 0;
      if (held && tHold[t] !== Infinity) tHold[t] -= dt;
      for (let i = b0; i < b1; i++) hgt[i] *= melt;
      // Fine snow lands in small clumps on random bins, which keeps the
      // surface lumpy instead of a flat slab.
      if (!held) {
        tAcc[t] += FALLOUT * dt * tN[t];
        while (tAcc[t] >= CLUMP * 2) {
          tAcc[t] -= CLUMP * 2;
          deposit(t, b0 + (Math.random() * tN[t] | 0), CLUMP);
        }
      }
      // Two sweeps, one each way, so slides travel in both directions.
      for (let i = b0; i < b1 - 1; i++) relax(i);
      for (let i = b1 - 2; i >= b0; i--) relax(i);
      // Past each end is a drop: what stands higher than REPOSE slides off.
      if (hgt[b0] > REPOSE) { tSpill[t * 2] += hgt[b0] - REPOSE; hgt[b0] = REPOSE; }
      if (hgt[b1 - 1] > REPOSE) { tSpill[t * 2 + 1] += hgt[b1 - 1] - REPOSE; hgt[b1 - 1] = REPOSE; }
      if (tSpill[t * 2] > SPILL) {
        tSpill[t * 2] -= SPILL;
        chunk(tx0[t] - 3, tTop[t] - 3, 3, 3, -10 - Math.random() * 18, 6, t);
      }
      if (tSpill[t * 2 + 1] > SPILL) {
        tSpill[t * 2 + 1] -= SPILL;
        chunk(tx0[t] + tN[t] * BIN, tTop[t] - 3, 3, 3, 10 + Math.random() * 18, 6, t);
      }
      for (let i = b0; i < b1; i++) {
        if (hgt[i] > cap) hgt[i] = cap;
        // Whole pixels with a little hysteresis, so a bin hovering at a
        // boundary does not flicker (or redraw) every frame.
        const v = hgt[i], q = shown[i];
        if (v > q + 0.8 || v < q - 0.5) { shown[i] = v + 0.35 | 0; tDirty[t] ||= 1; }
      }
    }
  }

  // Chunks follow the flakes' model with a much higher terminal speed. One that
  // falls onto another box's pile joins it.
  function stepChunks(dt, gust) {
    const e = Math.min(1, (CHUNK_G / CHUNK_VT) * dt), air = gust * 0.3;
    const floor = bandY + canvasH;
    for (let j = 0; j < nC; j++) {
      cvx[j] += (air - cvx[j]) * e;
      cvy[j] += (CHUNK_VT - cvy[j]) * e;
      const pb = cy[j] + ch[j];
      cx[j] += cvx[j] * dt;
      cy[j] += cvy[j] * dt;
      let gone = cy[j] > floor || cx[j] < -12 || cx[j] > iw + 12;
      if (!gone && cvy[j] > 0) {
        const mid = cx[j] + cw[j] * 0.5, b = cy[j] + ch[j];
        for (let t = 0; t < nT; t++) {
          if (t === csrc[j] || mid < tx0[t] || mid >= tx0[t] + tN[t] * BIN) continue;
          const i = tB0[t] + ((mid - tx0[t]) / BIN | 0), surf = tTop[t] - hgt[i];
          if (pb <= surf && b >= surf) {
            if (tHold[t] <= 0) deposit(t, i, cw[j] * ch[j] / (BIN * 2));
            gone = true;
            break;
          }
        }
      }
      if (gone) {
        nC--;
        cx[j] = cx[nC]; cy[j] = cy[nC]; cw[j] = cw[nC]; ch[j] = ch[nC];
        cvx[j] = cvx[nC]; cvy[j] = cvy[nC]; csrc[j] = csrc[nC];
        j--;
      }
    }
  }

  // Knocks a pile off: it breaks into blocks that pop up and away from the pointer.
  function knock(t, px) {
    const b0 = tB0[t], n = tN[t];
    const per = Math.max(3, Math.ceil(n / Math.max(1, MAX_CHUNKS - nC)));
    for (let i = 0; i < n; i += per) {
      const m = Math.min(per, n - i);
      let sum = 0;
      for (let k = 0; k < m; k++) { sum += hgt[b0 + i + k]; hgt[b0 + i + k] = 0; }
      const hh = sum / m;
      if (hh < 0.8) continue;
      const x = tx0[t] + i * BIN, w = m * BIN;
      const away = Math.max(-1, Math.min(1, (x + w / 2 - px) / 80));
      chunk(x, tTop[t] - hh, w, Math.max(2, Math.round(hh)), away * 70 + (Math.random() - 0.5) * 40,
        -50 - Math.random() * 110, t);
    }
    tSpill[t * 2] = tSpill[t * 2 + 1] = 0;
    tDirty[t] = 2;
  }

  function hit(host, clientX, hold) {
    if (!measured) return;
    if (hold === Infinity) hoverHost = host;
    const px = (clientX - heroLeft) * a + bx;
    for (let t = 0; t < nT; t++) {
      if (!host.contains(els[t])) continue;
      tHold[t] = hold;
      knock(t, px);
    }
    kick();
  }
  if (!reduced) {
    for (const host of [wrap, ghost]) {
      if (!host) continue;
      // Hover with a mouse, or a tap. Neither cancels the event, so the link still opens.
      host.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hit(host, e.clientX, Infinity); });
      host.addEventListener('pointerleave', e => {
        if (e.pointerType !== 'mouse') return;
        if (hoverHost === host) hoverHost = null;
        for (let t = 0; t < nT; t++) if (host.contains(els[t])) tHold[t] = 0.8;
      });
      host.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') hit(host, e.clientX, 1.5); }, { passive: true });
    }
    if (wrap) {
      // A click or tap inside the cross-origin iframe focuses it and blurs the window.
      addEventListener('blur', () => {
        if (document.activeElement && wrap.contains(document.activeElement)) {
          const r = wrap.getBoundingClientRect();
          hit(wrap, r.left + r.width * 0.5, 1.5);
        }
      });
    }
  }

  // Drawing. A pile is redrawn only inside its own rectangle, and at most ten
  // times a second: snow lands somewhere on most frames, but each change is a
  // pixel of height. Chunks are erased and redrawn by their own rectangles every
  // frame, and a pile a chunk passed over is redrawn at once.
  const px = new Int16Array(MAX_CHUNKS), py = new Int16Array(MAX_CHUNKS);
  const pw = new Int16Array(MAX_CHUNKS), ph = new Int16Array(MAX_CHUNKS);
  let nP = 0, sinceDraw = 0;

  // Runs of equal height draw as one rectangle. part 0: the body; 1: its
  // blue-shaded lower part; 2: the white top row.
  function runs(t, base, part) {
    const b0 = tB0[t], end = b0 + tN[t];
    let i = b0;
    while (i < end) {
      const q = shown[i];
      let j = i + 1;
      while (j < end && shown[j] === q) j++;
      if (q) {
        const x = tx0[t] + (i - b0) * BIN, w = (j - i) * BIN;
        if (part === 0) ctx.fillRect(x, base - q, w, q);
        else if (part === 2) ctx.fillRect(x, base - q, w, 1);
        else { const s = q * 0.4 | 0; if (s) ctx.fillRect(x, base - s, w, s); }
      }
      i = j;
    }
  }

  function drawPile(t) {
    tDirty[t] = 0;
    const base = tTop[t] - bandY + 1;   // one pixel into the box's top border, so the cap sits on it
    ctx.clearRect(tx0[t], base - cap - 1, tN[t] * BIN, cap + 3);
    const b0 = tB0[t], end = b0 + tN[t];
    let f = b0, l = end - 1;
    while (f < end && !shown[f]) f++;
    if (f === end) return;
    while (l > f && !shown[l]) l--;
    // A faint blue shadow on the box just under the pile.
    ctx.fillStyle = 'rgba(125, 175, 235, 0.3)';
    ctx.fillRect(tx0[t] + (f - b0) * BIN, base, (l - f + 1) * BIN, 2);
    ctx.fillStyle = '#e8f2fc';
    runs(t, base, 0);
    ctx.fillStyle = '#b4cdee';
    runs(t, base, 1);
    ctx.fillStyle = '#ffffff';
    runs(t, base, 2);
  }

  function drawAll() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    nP = 0;
    for (let t = 0; t < nT; t++) drawPile(t);
    drawChunks();
  }

  function drawChunks() {
    // Chunks fade over the last stretch of the canvas.
    const fadeY = canvasH - 36;
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? '#bcd5f0' : '#f4f9ff';
      for (let j = 0; j < nC; j++) {
        const y = Math.round(cy[j] - bandY), x = Math.round(cx[j]);
        const w = Math.round(cw[j]), hh = Math.round(ch[j]);
        ctx.globalAlpha = y > fadeY ? Math.max(0, 1 - (y - fadeY) / 36) : 1;
        if (pass) ctx.fillRect(x, y + hh - 1, w, 1);
        else {
          ctx.fillRect(x, y, w, hh);
          px[j] = x; py[j] = y; pw[j] = w; ph[j] = hh;
        }
      }
    }
    ctx.globalAlpha = 1;
    nP = nC;
  }

  function draw(dt) {
    // Erase last frame's chunks; a pile under one needs redrawing now.
    for (let j = 0; j < nP; j++) {
      // Chunks are whole-pixel rectangles, so their own rectangle erases them.
      const x = px[j], y = py[j], w = pw[j], hh = ph[j];
      ctx.clearRect(x, y, w, hh);
      for (let t = 0; t < nT; t++) {
        const base = tTop[t] - bandY + 1;
        if (x < tx0[t] + tN[t] * BIN && x + w > tx0[t] && y < base + 2 && y + hh > base - cap - 1) tDirty[t] = 2;
      }
    }
    sinceDraw += dt;
    const pass = sinceDraw >= 0.1;
    if (pass) sinceDraw = 0;
    for (let t = 0; t < nT; t++) if (tDirty[t] === 2 || (pass && tDirty[t])) drawPile(t);
    drawChunks();
  }

  return {
    // Sets up this frame's hero → inner mapping. False while the boxes are
    // mostly faded out (or not measured yet): flakes then fall past.
    catching() {
      if (!measured || pose.alpha < 0.35) return false;
      a = 1 / pose.s;
      bx = ox - (ix + ox) * a;
      by = oy - (iy + oy + pose.ty) * a;
      return true;
    },
    // A flake moved from y0 to y1 at x (hero coordinates) this frame. Lands it
    // if it crossed a pile's surface, and reports whether it did.
    land(x, y0, y1, size) {
      const ly = y1 * a + by;
      if (ly < hitTop || ly > hitBottom) return false;
      const lx = x * a + bx, lp = y0 * a + by;
      for (let t = 0; t < nT; t++) {
        if (lx < tx0[t] || lx >= tx0[t] + tN[t] * BIN || tHold[t] > 0) continue;
        const i = tB0[t] + ((lx - tx0[t]) / BIN | 0), surf = tTop[t] - hgt[i];
        if (lp > surf || ly < surf) continue;
        deposit(t, i, 0.3 + size * 0.09);
        return true;
      }
      return false;
    },
    frame(dt, gust) {
      // Faded out with the boxes: nothing to see, so nothing to do.
      if (!measured || pose.alpha < 0.01) return;
      step(dt);
      if (nC) stepChunks(dt, gust);
      draw(dt);
    },
  };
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
  // The lift is 8vh, written in px from the cached viewport height so the
  // settled snow can apply the very same transform to falling flakes.
  let shown = -1, k = 0, heroH = hero.offsetHeight, vh = innerHeight;
  addEventListener('resize', () => { heroH = hero.offsetHeight; vh = innerHeight; });
  onFrame(dt => {
    if (state.y > heroH * 1.2 && shown > 0.99) return false;
    const target = Math.min(1, Math.max(0, state.y / Math.max(1, heroH)));
    k += (target - k) * Math.min(1, dt * 10);
    if (Math.abs(k - shown) <= 0.0005 || k > 1.01) return Math.abs(target - k) > 0.001;
    shown = k;
    pose.s = 1 - k * 0.06;
    pose.ty = k * -0.08 * vh;
    pose.alpha = Math.max(0, 1 - k * 1.45);
    media.style.transform = `scale(${(1 + k * 0.14).toFixed(4)})`;
    dim.style.opacity = (k * 0.28).toFixed(3);
    inner.style.transform = `translate3d(0, ${pose.ty.toFixed(2)}px, 0) scale(${pose.s})`;
    inner.style.opacity = String(pose.alpha);
    if (cue) cue.style.opacity = String(Math.max(0, 1 - k * 5));
    return Math.abs(target - k) > 0.0005;
  });
}
