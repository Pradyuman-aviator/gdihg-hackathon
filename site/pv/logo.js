// The Living Mountain: the PeakHacks wordmark as a small world.
//
// Idle (CSS only, nothing runs per frame): the island levitates, snow drifts
// off the mountain, vines sway, the cyan underglow breathes and an aurora moves
// behind the peak. Every so often a diamond sparkle shows inside one letter; a
// setTimeout schedules it, and it stops while the logo is off screen or the
// tab is hidden. The decorations are added once the hero intro has settled.
// Pointer near the logo (fine pointers): the island leans towards it in 3D
// with the letters a little in front of the mountain, the underglow brightens
// and the cursor becomes a pickaxe. The lean eases in a shared onFrame
// callback that unregisters as soon as it settles.
// Hover: the letter under the pointer rises 8 px and its neighbours 3 px,
// shakes snow off its top, drops cubic debris, shows a faint cyan outline and
// tiny glowing cracks. A touch on a letter does the same while the finger is
// down; touches never block scrolling.
//
// Structure (index.html, inside h1.pv-wordmark): .pv-float (levitation) >
// .pv-tilt (lean) > .pv-island (socket svg, base image, glow, snow, vines) and
// .pv-front (the nine .pv-glyph letters). Each .pv-glyph sits on its letter's
// box; its .pv-glyph-face shows the same image clipped to the letter (polygon,
// evenodd for the counters in P and A). The base image has the letter faces
// masked out, so a moved or hidden letter leaves its socket, not a copy.
//
// API for mining and the ending: initLogo() returns it; also window.__pv.logo.
// Coordinates are viewBox units of the wordmark box: x 0..1480, y 0..493.3.
//   ready                  Promise that resolves once the letters are cut out.
//   letters[i]             { i, ch, d, el, face, box: { x0, y0, x1, y1 }, state: {} }
//                          el is the .pv-glyph (transform/opacity are free for
//                          animations: the rise lives on it only through the
//                          is-hot/is-near classes); face is the clipped image.
//   letterAt(cx, cy, exact) letter under a client point, or -1. Without exact,
//                          the band of letters counts, so gaps never flicker.
//   rect(i) / toClient(x, y) letter box / point in client px (letters at rest).
//   hover(i)               set the hovered letter, -1 for none.
//   hold(i, on)            freeze letter i: hover no longer changes its classes;
//                          on release they follow the hovered letter again.
//   crack(i, level)        0..3: tiny cracks, spreading, light leaking through.
//   emit(kind, at, n, o)   particles on the shared canvas. kind: 'snow',
//                          'debris', 'chip', 'spark' or 'shard' (stone from the
//                          image); at: a letter index or { x, y }; o overrides
//                          vx, vy, g, life, s (px, px/s at the desktop size).
//   spawn(p)               raw particle in canvas px, with an optional
//                          p.draw(ctx, p, alpha) for custom looks.
//   on(name, fn)           'hover' (i, prev), 'sparkle' (i); returns an unsubscribe.
//   canSparkle(i)          override to choose which letters may sparkle.
//   pixelArt(rows, palette, scale) CSS url() of crisp pixel art.
//   busy()                 true while the lean or particles hold a frame callback.
//   reduced, lite          motion settings in force.
//   down                   the pointer pressed on the logo, { id, type, x, y }, or null.
// Hold to mine and the relic hunt live in mine.js, loaded in a quiet moment
// after the cut or on the first press.
import { onFrame, onLite, reduced, whenQuiet } from './scroll.js';

const W = 1480, H = W / 3;
const DY = (H - 493) / 2;   // the svg's 493-unit viewBox sits centred in the box
const PAD = 10;             // room around each letter for its outline
const NS = 'http://www.w3.org/2000/svg';
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const small = matchMedia('(max-width: 760px)').matches;
const pc = v => `${(v * 100).toFixed(3)}%`;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];

// Rows of palette keys ('.' is clear) to a CSS url() of a crisp SVG.
export function pixelArt(rows, pal, scale = 1) {
  const runs = {};
  rows.forEach((row, y) => {
    for (let x = 0, n; x < row.length; x += n) {
      for (n = 1; row[x + n] === row[x]; n++);
      if (row[x] !== '.') (runs[row[x]] ??= []).push(`M${x} ${y}h${n}v1h-${n}z`);
    }
  });
  const w = rows[0].length, h = rows.length;
  const svg = `<svg xmlns="${NS}" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges">${
    Object.entries(runs).map(([k, d]) => `<path fill="${pal[k]}" d="${d.join('')}"/>`).join('')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const pickaxeArt = (scale = 1) => pixelArt(PICKAXE, { o: '#14171f', h: '#e9fcff', m: '#5fd3ea', d: '#23809a', w: '#b47a45', W: '#6b4322' }, scale);
const PICKAXE = [
  '......oooo......', '....oohhhho.....', '...ohhmmmmmo....', '..ohhmddooo.....',
  '.ohhmdoo........', '.ohmdoWo........', 'ohmdoowWo.......', 'ohmdo.owWo......',
  'ohmo...owWo.....', 'ohmo....owWo....', '.omo.....owWo...', '..o.......owWo..',
  '...........owWo.', '............owWo', '.............owo', '..............o.',
];
const VINE = ['..d..', '..g..', '.lg..', 'lLg..', '.dgl.', '..gLl', '..g..', '.lg..',
  'lLd..', '..gl.', '..gLl', '..d..', '.lg..', 'lLg..', '..gl.', '..L..'];
const SPARK = ['...a...', '...b...', '..bcb..', 'abcwcba', '..bcb..', '...b...', '...a...'];
// Snow drifting off the slopes and tree tops, and vines hanging from the lip (% of the box).
const FLAKES = [[46.6, 12], [53.4, 14], [42, 19], [57.6, 23], [50, 6], [38, 27], [61.5, 29], [24.5, 22], [77.5, 24]];
const VINES = [[8.7, 79, 1], [71, 79.5, .8], [95, 78.5, .9], [21, 78, .7]];
const STONE = ['#a19ca6', '#85808c', '#bdb6bd', '#6f6a76'];
const DEBRIS = [...STONE, '#5e7d3c', '#6d5a49'];
const ICE = ['#ffffff', '#eef8ff', '#d6f2ff'];
const GLOW = ['#a5f3fc', '#67e8f9', '#e0fdff'];
const KIND = { snow: 1, debris: 2, chip: 3, spark: 4, shard: 5 };

// Absolute M/L/H/V/Z path data to subpaths of [x, y] in box units.
function parse(d) {
  const subs = [], t = d.match(/[MLHVZ]|-?[\d.]+/gi);
  let cur = null, x = 0, y = 0, cmd = 'M';
  for (let i = 0; i < t.length;) {
    if (/[a-z]/i.test(t[i])) {
      cmd = t[i++].toUpperCase();
      if (cur && (cmd === 'Z' || cmd === 'M')) { subs.push(cur); cur = null; }
      continue;
    }
    if (cmd === 'H') x = +t[i++];
    else if (cmd === 'V') y = +t[i++];
    else { x = +t[i++]; y = +t[i++]; }
    if (cmd === 'M') cmd = 'L';
    (cur ??= []).push([x, y + DY]);
  }
  if (cur) subs.push(cur);
  return subs;
}

function inside(subs, x, y) {
  let c = false;
  for (const p of subs) {
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i], [xj, yj] = p[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
  }
  return c;
}

function pointIn(L, rand = Math.random) {
  const { x0, y0, x1, y1 } = L.box;
  for (let k = 0; k < 60; k++) {
    const x = x0 + rand() * (x1 - x0), y = y0 + rand() * (y1 - y0);
    if (inside(L.subs, x, y)) return [x, y];
  }
  return [(x0 + x1) / 2, (y0 + y1) / 2];
}

// The letter's top (dir 1) or bottom (dir -1) edge at x.
function edgeY(L, x, dir) {
  const { y0, y1 } = L.box;
  for (let y = dir > 0 ? y0 : y1; dir > 0 ? y < y1 : y > y0; y += dir * 3) if (inside(L.subs, x, y)) return y;
  return dir > 0 ? y0 : y1;
}

// Three stages of stair-step cracks, seeded per letter so they stay put.
function crackPaths(L) {
  let seed = 7919 * (L.i + 3);
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const heads = [];
  const grow = (c, steps) => {
    let d = `M${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
    for (let s = 0; s < steps; s++) {
      const len = 3 + rand() * 6;
      if (rand() < c[4]) c[0] += c[2] * len; else c[1] += c[3] * len;
      d += `L${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
    }
    return d;
  };
  const start = () => {
    const [x, y] = pointIn(L, rand);
    const c = [x, y, rand() < .5 ? -1 : 1, rand() < .5 ? -1 : 1, rand() < .5 ? .72 : .3];
    heads.push(c);
    return c;
  };
  const one = grow(start(), 4) + grow(start(), 4);
  let two = grow(start(), 5);
  for (const c of heads.slice(0, 2)) two += grow(c, 4);
  let three = '';
  for (const c of heads.slice()) three += grow(c, 5) + grow([c[0], c[1], -c[2], c[3], 1 - c[4]], 4);
  return [one, two, three];
}

export function initLogo(hero) {
  const h1 = hero.querySelector('.pv-wordmark');
  const img = h1?.querySelector('.pv-wordmark-img');
  const svg = h1?.querySelector('.pv-letters');
  if (!img || !svg) return null;
  const float = h1.querySelector('.pv-float'), tiltEl = h1.querySelector('.pv-tilt'), island = h1.querySelector('.pv-island');
  const tiltOK = fine && !reduced;
  let lite = false;

  const letters = [...svg.querySelectorAll('path')].map((path, i) => {
    const d = path.getAttribute('d'), subs = parse(d);
    const xs = subs.flat().map(p => p[0]), ys = subs.flat().map(p => p[1]);
    return {
      i, ch: 'PEAKHACKS'[i], d, subs, state: {}, el: null, face: null, last: 0,
      box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) },
    };
  });
  // Hover bands: each letter owns the space up to halfway to its neighbours.
  const splits = [letters[0].box.x0 - 16];
  for (let i = 0; i < letters.length - 1; i++) splits.push((letters[i].box.x1 + letters[i + 1].box.x0) / 2);
  splits.push(letters[letters.length - 1].box.x1 + 16);
  const bandTop = Math.min(...letters.map(L => L.box.y0)) - 18, bandBottom = Math.max(...letters.map(L => L.box.y1)) + 12;

  const listeners = {};
  const fire = (name, ...args) => listeners[name]?.forEach(fn => fn(...args));
  let readyResolve;
  const api = {
    letters, reduced, pixelArt,
    get lite() { return lite; },
    ready: new Promise(r => { readyResolve = r; }),
    letterAt, rect, toClient, hover, hold, crack, emit, spawn, down: null,
    canSparkle: () => true,
    busy: () => !!(tilt.stop || stopP),
    on(name, fn) { (listeners[name] ??= new Set()).add(fn); return () => listeners[name].delete(fn); },
  };

  function toClient(x, y, r = h1.getBoundingClientRect()) {
    return { x: r.left + x / W * r.width, y: r.top + y / H * r.height };
  }
  function rect(i) {
    const r = h1.getBoundingClientRect(), { x0, y0, x1, y1 } = letters[i].box;
    const a = toClient(x0, y0, r), b = toClient(x1, y1, r);
    return { left: a.x, top: a.y, right: b.x, bottom: b.y, width: b.x - a.x, height: b.y - a.y };
  }
  function letterAt(cx, cy, exact = false, r = h1.getBoundingClientRect()) {
    const x = (cx - r.left) / r.width * W, y = (cy - r.top) / r.height * H;
    if (exact) return letters.findIndex(L => inside(L.subs, x, y));
    if (y < bandTop || y > bandBottom || x < splits[0] || x > splits[splits.length - 1]) return -1;
    let i = 0;
    while (x > splits[i + 1]) i++;
    return i;
  }

  // ---------- Letters: cut out of the artwork ----------
  let front = null, cut = false;
  function cutLetters() {
    if (cut) return;
    cut = true;
    front = document.createElement('span');
    front.className = 'pv-front';
    for (const L of letters) {
      const { x0, y0, x1, y1 } = L.box;
      const gx = x0 - PAD, gy = y0 - PAD, gw = x1 - x0 + 2 * PAD, gh = y1 - y0 + 2 * PAD;
      L.g = { gx, gy, gw, gh };
      const el = document.createElement('span');
      el.className = 'pv-glyph';
      el.style.cssText = `left:${pc(gx / W)};top:${pc(gy / H)};width:${pc(gw / W)};height:${pc(gh / H)}`;
      const face = document.createElement('span');
      face.className = 'pv-glyph-face';
      // One polygon: each counter joins the outline through a zero-width bridge,
      // and evenodd turns it into a hole.
      const first = L.subs[0][0], pts = [];
      L.subs.forEach((sub, k) => { pts.push(...sub, sub[0]); if (k) pts.push(first); });
      face.style.clipPath = `polygon(evenodd,${pts.map(([x, y]) => `${pc((x - gx) / gw)} ${pc((y - gy) / gh)}`).join(',')})`;
      // An <img> rather than a background: it scales exactly like the base
      // image, so the faces match it pixel for pixel.
      const pic = document.createElement('img');
      pic.alt = '';
      pic.src = img.currentSrc || img.src;
      pic.style.cssText = `left:${pc(-gx / gw)};top:${pc(-gy / gh)};width:${pc(W / gw)};height:${pc(H / gh)}`;
      face.append(pic);
      el.append(face);
      front.append(el);
      L.el = el; L.face = face;
    }
    // The base keeps everything but the faces. A 1.2-unit rim stays on the
    // base under each face edge, so no seam shows while the letters rest.
    const all = letters.map(L => L.d).join('');
    const mask = `<svg xmlns="${NS}" viewBox="0 ${-DY} ${W} ${H}" preserveAspectRatio="none"><path fill-rule="evenodd" d="M0 ${-DY}H${W}V${H - DY}H0Z${all}"/><path d="${all}" fill="none" stroke="#000" stroke-width="2.4"/></svg>`;
    const url = `url("data:image/svg+xml,${encodeURIComponent(mask)}")`;
    tiltEl.append(front);
    img.style.webkitMaskImage = url;
    img.style.maskImage = url;
    h1.classList.add('pv-cut');
    readyResolve(api);
    if (onScreen) sparkleLater(rnd(2500, 5000));
    whenQuiet(detail);
  }

  // Outline and cracks, made in a quiet moment after the cut (or on first contact).
  let detailed = false;
  function detail() {
    if (detailed || !cut) return;
    detailed = true;
    for (const L of letters) {
      const { gx, gy, gw, gh } = L.g;
      const edge = document.createElement('span');
      edge.className = 'pv-glyph-edge';
      edge.innerHTML = `<svg viewBox="${gx} ${gy - DY} ${gw} ${gh}" preserveAspectRatio="none"><path class="g" d="${L.d}"/><path d="${L.d}"/></svg>`;
      L.el.append(edge);
      crackPaths(L).forEach((d, t) => {
        const s = document.createElement('span');
        s.className = `pv-crack t${t + 1}`;
        s.innerHTML = `<svg viewBox="${gx} ${gy} ${gw} ${gh}" preserveAspectRatio="none"><path class="g" d="${d}"/><path class="k" d="${d}"/><path d="${d}"/></svg>`;
        L.face.append(s);
      });
    }
  }

  // ---------- Idle decorations (CSS animations) ----------
  let spark = null, boost = null, alive = false;
  function wake() {
    if (alive) return;
    alive = true;
    cancelQuiet();
    const make = (cls, parent, html = '') => {
      const el = document.createElement('span');
      el.className = cls;
      el.innerHTML = html;
      parent.append(el);
      return el;
    };
    const aurora = make('pv-aurora', h1, '<i></i><i></i><i></i>');
    aurora.setAttribute('aria-hidden', 'true');
    h1.insertBefore(aurora, float);
    make('pv-underglow', island);
    if (tiltOK) boost = make('pv-glowboost', island);
    const snow = make('pv-snowfall', island);
    FLAKES.slice(0, small ? 5 : FLAKES.length).forEach(([x, y], k) => {
      const f = make(k % 2 ? 'pv-flake b' : 'pv-flake', snow);
      f.style.cssText = `left:${x}%;top:${y}%;animation-duration:${(5.4 + (k * 1.7) % 2.6).toFixed(2)}s;animation-delay:${(-k * 1.35).toFixed(2)}s`;
    });
    const vines = make('pv-vines', island), art = pixelArt(VINE, { g: '#3f7526', d: '#264d19', l: '#64a131', L: '#8fc443' });
    VINES.slice(0, small ? 3 : VINES.length).forEach(([x, y, len], k) => {
      const v = make('pv-vine', vines);
      v.style.cssText = `left:${x}%;top:${y}%;height:${(17.3 * len).toFixed(2)}%;background-image:${art};animation-duration:${(3.9 + k * .55).toFixed(2)}s;animation-delay:${(-k * 1.1).toFixed(2)}s`;
    });
    spark = document.createElement('i');
    spark.className = 'pv-sparkle';
    spark.style.backgroundImage = `${pixelArt(SPARK, { a: 'rgba(103,232,249,.45)', b: '#67e8f9', c: '#cffafe', w: '#fff' })}, radial-gradient(closest-side, rgba(103,232,249,.5), transparent)`;
    if (fine) h1.style.cursor = `${pickaxeArt(2)} 6 6, pointer`;
    h1.classList.add('pv-alive');
    if (img.complete && img.naturalWidth) img.decode().catch(() => {}).then(cutLetters);
    else img.addEventListener('load', () => img.decode().catch(() => {}).then(cutLetters), { once: true });
  }
  // Start once the intro has played and the page is still, or on first contact.
  const cancelQuiet = whenQuiet(wake, { after: performance.now() + 1200 });

  // ---------- Sparkle: the hidden clue ----------
  let sparkTimer = 0, onScreen = true;
  function sparkleLater(ms = rnd(7000, 15000)) {
    clearTimeout(sparkTimer);
    sparkTimer = setTimeout(sparkle, ms);
  }
  function sparkle() {
    sparkTimer = 0;
    if (!onScreen || document.hidden) return;   // the observer and visibilitychange restart it
    // Every relic found: nothing left to hint at. mine.js calls sparkleLater() again after a reset.
    if (!letters.some(L => api.canSparkle(L.i))) return;
    const pool = letters.filter(L => !L.held && api.canSparkle(L.i));
    if (pool.length) {
      const L = pick(pool), [x, y] = pointIn(L);
      spark.style.left = pc((x - L.g.gx) / L.g.gw);
      spark.style.top = pc((y - L.g.gy) / L.g.gh);
      L.el.append(spark);
      spark.animate(reduced
        ? [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }]
        : [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(.2) rotate(0deg)' },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.15) rotate(45deg)', offset: .45 },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(.3) rotate(90deg)' },
        ], { duration: 1300, easing: 'ease-in-out' });
      fire('sparkle', L.i);
    }
    sparkleLater();
  }
  api.sparkleLater = () => { if (cut && onScreen) sparkleLater(rnd(2500, 5000)); };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && onScreen && cut && !sparkTimer) sparkleLater(rnd(2000, 5000));
  });
  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (!onScreen) { clearTimeout(sparkTimer); sparkTimer = 0; relax(true); }
    else if (cut && !sparkTimer) sparkleLater(rnd(2500, 6000));
  }).observe(h1);

  // ---------- Hover ----------
  let hot = -1;
  function hover(i) {
    if (i === hot) return;
    const prev = hot;
    hot = i;
    if (cut) {
      for (const k of [prev - 1, prev, prev + 1, i - 1, i, i + 1]) {
        const L = letters[k];
        if (!L || L.held) continue;
        L.el.classList.toggle('is-hot', i >= 0 && k === i);
        L.el.classList.toggle('is-near', i >= 0 && Math.abs(k - i) === 1);
      }
      if (i >= 0 && !letters[i].held) { detail(); shake(letters[i]); }
    }
    fire('hover', i, prev);
  }
  function hold(i, on) {
    const L = letters[i];
    L.held = !!on;
    if (on || !L.el) return;
    L.el.classList.toggle('is-hot', hot === i);
    L.el.classList.toggle('is-near', hot >= 0 && Math.abs(hot - i) === 1);
  }
  function crack(i, level) {
    detail();
    const L = letters[i];
    if (!L.el) return;
    if (level > 0) L.el.dataset.crack = String(level); else delete L.el.dataset.crack;
  }
  function shake(L) {
    const now = performance.now();
    if (now - L.last < 350) return;
    L.last = now;
    emit('snow', L.i, 5);
    emit('debris', L.i, 4);
  }

  // ---------- Lean towards the pointer ----------
  const tilt = { x: 0, y: 0, p: 0, tx: 0, ty: 0, tp: 0, stop: null };
  function lean(nx, ny, p) {
    tilt.tx = clamp(ny, -1.3, 1.3) * -4.5 * p;
    tilt.ty = clamp(nx, -1.3, 1.3) * 6 * p;
    tilt.tp = p;
    if (p > 0) h1.classList.add('pv-awake');
    if (!tilt.stop && (tilt.tx !== tilt.x || tilt.ty !== tilt.y || tilt.tp !== tilt.p)) tilt.stop = onFrame(stepTilt);
  }
  function stepTilt(dt) {
    const k = 1 - Math.exp(-dt * 7);
    tilt.x += (tilt.tx - tilt.x) * k;
    tilt.y += (tilt.ty - tilt.y) * k;
    tilt.p += (tilt.tp - tilt.p) * k;
    const done = Math.abs(tilt.tx - tilt.x) < .02 && Math.abs(tilt.ty - tilt.y) < .02 && Math.abs(tilt.tp - tilt.p) < .01;
    if (done) { tilt.x = tilt.tx; tilt.y = tilt.ty; tilt.p = tilt.tp; }
    paintTilt();
    if (!done) return true;
    tilt.stop();
    tilt.stop = null;
  }
  function paintTilt() {
    tiltEl.style.transform = tilt.p ? `rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)` : '';
    if (boost) boost.style.opacity = tilt.p ? tilt.p.toFixed(3) : '';
    if (!tilt.p) h1.classList.remove('pv-awake');
  }
  // Ease back to rest, or snap there (off screen, lite mode).
  function relax(snap) {
    hover(-1);
    if (!tiltOK) return;
    if (snap) {
      tilt.stop?.();
      tilt.stop = null;
      tilt.x = tilt.y = tilt.p = tilt.tx = tilt.ty = tilt.tp = 0;
      paintTilt();
    } else lean(0, 0, 0);
  }

  if (fine) {
    hero.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = h1.getBoundingClientRect();
      const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right), dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      const p = clamp(1 - (Math.hypot(dx, dy) - 24) / 220, 0, 1);
      if (p > 0) { wake(); detail(); }
      if (tiltOK && !lite) lean(((e.clientX - r.left) / r.width - .5) * 2, ((e.clientY - r.top) / r.height - .5) * 2, p);
      hover(letterAt(e.clientX, e.clientY, false, r));
    }, { passive: true });
    hero.addEventListener('pointerleave', () => relax(false), { passive: true });
    // Content scrolls under a still pointer without pointer events.
    addEventListener('scroll', () => { if (hot >= 0 || tilt.tp) relax(false); }, { passive: true });
  }
  // A touch waits a moment before the hover effect: a swipe that scrolls the page is
  // cancelled by then (pointercancel clears api.down) and starts no particles.
  let touchTimer = 0;
  h1.addEventListener('pointerdown', e => {
    api.down = { id: e.pointerId, type: e.pointerType, button: e.button, x: e.clientX, y: e.clientY };
    loadMine();
    if (e.pointerType !== 'touch') return;
    clearTimeout(touchTimer);
    const { pointerId: id, clientX: x, clientY: y } = e;
    touchTimer = setTimeout(() => {
      if (api.down?.id !== id) return;
      wake();
      detail();
      hover(letterAt(x, y));
    }, 130);
  }, { passive: true });
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, e => { if (e.pointerId === api.down?.id) api.down = null; }, { passive: true });
    h1.addEventListener(type, e => { if (e.pointerType === 'touch') hover(-1); }, { passive: true });
  }

  // Hold to mine (mine.js): loaded once the letters are cut and the page is quiet.
  let mine = null;
  function loadMine() {
    mine ??= import('./mine.js').then(m => m.initMine(api, hero)).catch(() => { mine = null; });
  }
  api.ready.then(() => whenQuiet(loadMine));

  // ---------- Particles: one canvas over the wordmark, drawn while any live ----------
  const pool = [];
  let count = 0, cap = small ? 90 : 170, canvas = null, ctx = null, cw = 0, ch = 0, ox = 0, oy = 0, scale = 1, unit = 1, stopP = null;
  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.className = 'pv-logo-fx';
    canvas.setAttribute('aria-hidden', 'true');
    h1.append(canvas);
    ctx = canvas.getContext('2d');
    size();
    new ResizeObserver(size).observe(h1);
  }
  function size() {
    const w = h1.clientWidth, h = h1.clientHeight, dpr = Math.min(devicePixelRatio || 1, lite ? 1 : 2);
    // Matches .pv-logo-fx: the box plus 10% each side, 30% above and 40% below.
    cw = w * 1.2; ch = h * 1.7; ox = w * .1; oy = h * .3;
    scale = w / W; unit = w / 740;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function spawn(o) {
    if (reduced) return null;
    ensureCanvas();
    if (count >= cap) return null;
    const p = pool[count] ??= {};
    count++;
    p.x = o.x; p.y = o.y; p.vx = o.vx || 0; p.vy = o.vy || 0; p.g = o.g || 0;
    p.life = o.life || 1; p.age = 0; p.s = o.s || 2; p.k = KIND[o.kind] || 0;
    p.c = o.c || '#fff'; p.ph = Math.random() * 6.28; p.draw = o.draw || null;
    p.sx = o.sx || 0; p.sy = o.sy || 0; p.sw = o.sw || 0;
    if (!stopP) stopP = onFrame(stepParticles);
    return p;
  }
  function emit(kind, at, n = 6, o = {}) {
    if (reduced) return;
    ensureCanvas();
    const L = typeof at === 'number' ? letters[at] : null;
    n = Math.max(1, Math.round(n * (lite ? .35 : 1)));
    const u = unit;
    for (let k = 0; k < n; k++) {
      let x = at?.x ?? 0, y = at?.y ?? 0;
      if (L) {
        x = L.box.x0 + 8 + Math.random() * (L.box.x1 - L.box.x0 - 16);
        y = kind === 'snow' ? edgeY(L, x, 1) + 2 : kind === 'debris' ? edgeY(L, x, -1) - 2 : 0;
        if (kind !== 'snow' && kind !== 'debris') [x, y] = pointIn(L);
      }
      const p = { kind, x: ox + x * scale, y: oy + y * scale };
      if (kind === 'snow') Object.assign(p, { vx: rnd(-8, 8), vy: rnd(8, 30), g: 26, life: rnd(1.1, 1.9), s: rnd(1.5, 2.9), c: pick(ICE) });
      else if (kind === 'debris') Object.assign(p, { vx: rnd(-26, 26), vy: rnd(10, 50), g: 560, life: rnd(.7, 1.2), s: rnd(2.4, 4.8), c: pick(DEBRIS) });
      else if (kind === 'chip') Object.assign(p, { vx: rnd(-130, 130), vy: rnd(-230, -70), g: 760, life: rnd(.55, .95), s: rnd(2, 4.4), c: pick(STONE) });
      else if (kind === 'spark') Object.assign(p, { vx: rnd(-50, 50), vy: rnd(-70, 30), g: 0, life: rnd(.45, .9), s: rnd(1.6, 3.2), c: pick(GLOW) });
      else if (kind === 'shard') {
        const side = rnd(7, 15);   // box units; the image is 1200/1480 of them per px
        Object.assign(p, { vx: rnd(-120, 120), vy: rnd(-220, -50), g: 700, life: rnd(.9, 1.4), s: side * scale / u,
          sx: (x - side / 2) * 1200 / W, sy: (y - side / 2) * 400 / H, sw: side * 1200 / W });
      }
      Object.assign(p, o);
      p.vx *= u; p.vy *= u; p.g *= u; p.s = Math.max(1, p.s * u);
      spawn(p);
    }
  }
  function stepParticles(dt) {
    ctx.clearRect(0, 0, cw, ch);
    let n = 0;
    for (let i = 0; i < count; i++) {
      const p = pool[i];
      p.age += dt;
      if (p.age < p.life) {
        p.vy += p.g * dt;
        p.x += p.vx * dt + (p.k === 1 ? Math.sin(p.age * 4 + p.ph) * 10 * unit * dt : 0);
        p.y += p.vy * dt;
        const t = p.age / p.life;
        draw(p, p.k === 1 ? Math.min(1, p.age * 8) * (1 - t * t) : t > .7 ? (1 - t) / .3 : 1);
        if (n !== i) { pool[i] = pool[n]; pool[n] = p; }
        n++;
      }
    }
    count = n;
    ctx.globalAlpha = 1;
    if (count) return true;
    stopP();
    stopP = null;
  }
  function draw(p, a) {
    const { x, y, s } = p;
    ctx.globalAlpha = a;
    if (p.draw) return p.draw(ctx, p, a);
    if (p.k === 5) {
      ctx.drawImage(img, p.sx, p.sy, p.sw, p.sw, x, y, s, s);
      ctx.fillStyle = 'rgba(10,14,22,.35)';
      ctx.fillRect(x, y + s * .82, s, s * .18);
      return;
    }
    if (p.k === 4) {
      ctx.fillStyle = 'rgba(103,232,249,.22)';
      ctx.fillRect(x - s, y - s, s * 3, s * 3);
    }
    ctx.fillStyle = p.c;
    ctx.fillRect(x, y, s, s);
    if (p.k === 2 || p.k === 3) {
      // A tiny cube: lit top, shaded side.
      ctx.fillStyle = 'rgba(255,255,255,.34)';
      ctx.fillRect(x, y, s, s * .34);
      ctx.fillStyle = 'rgba(8,12,20,.34)';
      ctx.fillRect(x + s * .62, y + s * .34, s * .38, s * .66);
    }
  }

  onLite(() => {
    lite = true;
    cap = 30;
    relax(true);
    if (canvas) size();
  });

  (window.__pv ??= {}).logo = api;
  return api;
}
