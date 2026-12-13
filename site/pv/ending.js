// The secret ending: all nine relics found. mine.js imports this module only
// then, once the last letter has rebuilt, and calls startEnding(ctx) (see the
// mine.js header for ctx). Mining any letter again replays it; a page that
// loads with all nine saved does not.
//
//   0-1 s  the backdrop darkens (one overlay's opacity), the snow stops and the
//          relics float up out of the hotbar
//   1-2 s  they orbit the logo, the mountain shakes, cyan energy runs through
//          every letter
//   2-4 s  a beam shoots from the peak into the sky, the aurora turns purple
//          and cyan, the letters become glowing enchanted diamond blocks
//   4-6 s  a portal opens beneath the island and the challenge card appears
//
// Every visual is a WAAPI animation of transform or opacity on an HTML
// element, created up front with its delay, so nothing runs per frame in
// script (sparks go through logo.emit). The glows, bands and the portal swirl
// are small bitmaps drawn once on a CPU canvas, not CSS gradients: each new
// gradient kind costs the GPU a shader compile the first time it is drawn,
// which stalled the first frames by half a second.
// Escape during the cinematic skips to the card. The card is a non-modal
// <dialog> (a modal one restyles the whole page as it opens): Escape, its close
// button or a click elsewhere closes it, the scene fades back to normal and
// focus returns. Reduced motion: only the card.
const CARD = 4600, CONVERGE = [3600, 4250], STEP = 50;
const TAU = Math.PI * 2;
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// An original 16x16 tile for the enchanted diamond blocks.
const GEM = [
  'llllllllllllllld', 'lwmmmmmmmmmmmmdo', 'lmmlmmmmmmmlmmdo', 'lmlwlmmmmmlwlmdo',
  'lmmlmmmdmmmlmmdo', 'lmmmmmdmdmmmmmdo', 'lmmmmdmlmdmmmmdo', 'lmmmdmlwlmdmmmdo',
  'lmmmmdmlmdmmmmdo', 'lmmmmmdmdmmmmmdo', 'lmmlmmmdmmmmlmdo', 'lmlwlmmmmmmlwldo',
  'lmmlmmmmmmmmlmdo', 'lmmmmmmmmmmmmmdo', 'ldddddddddddddoo', 'dooooooooooooooo',
];
const GEM_PAL = { o: '#0b5563', d: '#1fb5c9', m: '#6be9f5', l: '#c4fbff', w: '#ffffff' };

// ---------- Bitmaps (CPU canvas, drawn once) ----------
function bitmap(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d', { willReadFrequently: true }), w, h);
  return `url(${c.toDataURL()})`;
}
const stops = (grad, list) => { for (const [o, c] of list) grad.addColorStop(o, c); return grad; };
// A round glow (stretched to its element), and a horizontal band (stretched to its height).
const glow = list => bitmap(64, 64, (g, w) => { g.fillStyle = stops(g.createRadialGradient(32, 32, 0, 32, 32, 32), list); g.fillRect(0, 0, w, w); });
const band = list => bitmap(64, 1, (g, w) => { g.fillStyle = stops(g.createLinearGradient(0, 0, w, 0), list); g.fillRect(0, 0, w, 1); });
const pixels = (rows, pal) => bitmap(rows[0].length, rows.length, g => rows.forEach((row, y) => {
  for (let x = 0; x < row.length; x++) if (row[x] !== '.') { g.fillStyle = pal[row[x]]; g.fillRect(x, y, 1, 1); }
}));
// The portal: a 48x48 pixel swirl in purple and cyan, bright at the centre.
const swirl = () => bitmap(48, 48, g => {
  const im = g.createImageData(48, 48), C = [[46, 16, 101], [109, 40, 217], [168, 85, 247], [34, 211, 238], [233, 213, 255], [26, 11, 51]];
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
    const dx = x + .5 - 24, dy = y + .5 - 24, r = Math.hypot(dx, dy) / 24;
    if (r > 1) continue;
    const v = (((Math.atan2(dy, dx) / TAU) * 5 + r * 1.7) % 1 + 1) % 1;
    const k = r > .9 ? 5 : r < .14 ? 4 : r < .26 ? 2 : v < .38 ? 0 : v < .64 ? 1 : v < .84 ? 2 : v < .91 ? 3 : 1;
    const i = (y * 48 + x) * 4;
    im.data.set([...C[k], 255], i);
  }
  g.putImageData(im, 0, 0);
});

let running = false, css = null, art = null;

function loadCSS() {
  css ??= new Promise(done => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./ending.css', import.meta.url).href;
    link.onload = link.onerror = done;
    document.head.append(link);
    setTimeout(done, 2000);
  });
  return css;
}

function makeArt() {
  const T = 'rgba(0,0,0,0)';
  return {
    gem: pixels(GEM, GEM_PAL),
    gemGlow: glow([[0, 'rgba(255,255,255,.42)'], [.7, 'rgba(103,232,249,.12)'], [1, T]]),
    aurora: [
      glow([[0, 'rgba(192,132,252,.62)'], [.58, 'rgba(34,211,238,.22)'], [1, T]]),
      glow([[0, 'rgba(103,232,249,.6)'], [.6, 'rgba(139,92,246,.24)'], [1, T]]),
    ],
    beam: band([[0, T], [.25, 'rgba(167,139,250,.3)'], [.5, 'rgba(103,232,249,.42)'], [.75, 'rgba(167,139,250,.3)'], [1, T]]),
    core: band([[0, T], [.3, '#a5f3fc'], [.5, '#fff'], [.7, '#a5f3fc'], [1, T]]),
    flash: glow([[0, '#fff'], [.3, 'rgba(165,243,252,.7)'], [.6, 'rgba(167,139,250,.25)'], [1, T]]),
    lift: glow([[0, 'rgba(192,132,252,.6)'], [.55, 'rgba(34,211,238,.22)'], [1, T]]),
    halo: glow([[0, 'rgba(165,243,252,.55)'], [.5, 'rgba(139,92,246,.22)'], [1, T]]),
    ring: glow([[0, T], [.8, T], [.86, 'rgba(192,132,252,.55)'], [.92, 'rgba(103,232,249,.35)'], [1, T]]),
    swirl: swirl(),
    relic: glow([[0, 'rgba(207,250,254,.55)'], [.55, 'rgba(167,139,250,.2)'], [1, T]]),
    energy: band([[0, T], [.3, 'rgba(103,232,249,.3)'], [.5, 'rgba(224,253,255,.95)'], [.7, 'rgba(103,232,249,.3)'], [1, T]]),
    glint: band([[0, T], [.3, 'rgba(192,132,252,.5)'], [.5, 'rgba(245,208,254,.8)'], [.7, 'rgba(167,139,250,.45)'], [1, T]]),
  };
}

export function startEnding(ctx) {
  if (running) return;
  running = true;
  return loadCSS().then(() => play(ctx)).catch(err => { running = false; throw err; });
}
export default startEnding;

function play({ logo, hero, h1, reduced, relics, inventory, href }) {
  const letters = logo.letters;
  const made = [], anims = [], timers = [], held = [];
  const prevFocus = document.activeElement;
  document.fonts?.load('700 12px Silkscreen').catch(() => {});
  document.fonts?.load('12px "Press Start 2P"').catch(() => {});

  const el = (cls, parent, before, bg) => {
    const e = document.createElement('span');
    e.className = cls;
    e.setAttribute('aria-hidden', 'true');
    if (bg) e.style.backgroundImage = bg;
    parent.insertBefore(e, before || null);
    made.push(e);
    return e;
  };
  const anim = (e, frames, o) => {
    const a = e.animate(frames, { fill: 'both', ...o });
    anims.push(a);
    return a;
  };
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));

  // ---------- The card ----------
  let card = null, done = false;
  const onKey = e => { if (e.key === 'Escape' && card?.open) { e.preventDefault(); card.close(); } };
  const onClick = e => { if (card?.open && !card.contains(e.target)) card.close(); };
  function showCard() {
    if (card) return;
    timers.forEach(clearTimeout);
    removeEventListener('keydown', skipKey);
    card = document.createElement('dialog');
    card.className = 'pv-fin-card';
    card.setAttribute('aria-labelledby', 'pvFinKick pvFinTitle');
    card.setAttribute('aria-describedby', 'pvFinText');
    card.innerHTML = `<button class="pv-fin-x" type="button" aria-label="Close"><span aria-hidden="true">x</span></button>
      <span class="pv-fin-badge" aria-hidden="true"><i></i></span>
      <p class="pv-fin-kick" id="pvFinKick">Challenge complete</p>
      <h2 class="pv-fin-title" id="pvFinTitle">The mountain has chosen you</h2>
      <p class="pv-fin-text" id="pvFinText">You went looking for something nobody told you existed.<br>That’s exactly what a hacker does.</p>
      <span class="pv-fin-row" aria-hidden="true">${'<i></i>'.repeat(9)}</span>
      <a class="pv-fin-go" data-3d><span aria-hidden="true">[ </span>Enter the secret realm<span aria-hidden="true"> ]</span></a>`;
    const go = card.querySelector('.pv-fin-go');
    if (href) go.href = href;
    card.querySelector('.pv-fin-badge i').style.backgroundImage = relics[4].icon;
    card.querySelectorAll('.pv-fin-row i').forEach((e, k) => { e.style.backgroundImage = relics[k].icon; });
    card.querySelector('.pv-fin-x').addEventListener('click', () => card.close());
    card.addEventListener('close', finish, { once: true });
    document.body.append(card);
    if (typeof card.show === 'function') card.show();
    else card.setAttribute('open', '');
    go.focus({ preventScroll: true });
    addEventListener('keydown', onKey);
    // Not the click that may have led here: listen from the next task.
    setTimeout(() => { if (!done) addEventListener('click', onClick, true); });
    if (!reduced) {
      card.animate([
        { opacity: 0, transform: 'translateY(18px) scale(.96)' },
        { opacity: 1, transform: 'none' },
      ], { duration: 420, easing: 'cubic-bezier(.2, .9, .3, 1.1)' });
    }
  }

  // Close: the scene fades back to normal and focus returns.
  function finish() {
    if (done) return;
    done = true;
    removeEventListener('keydown', onKey);
    removeEventListener('click', onClick, true);
    removeEventListener('keydown', skipKey);
    timers.forEach(clearTimeout);
    const focusIn = card?.contains(document.activeElement);
    if (card?.open) card.close();
    card?.remove();
    if (focusIn || document.activeElement === document.body) {
      if (prevFocus && prevFocus !== document.body && prevFocus.isConnected) prevFocus.focus?.({ preventScroll: true });
      else document.activeElement?.blur?.();
    }
    const back = reduced ? 0 : 650;
    const fades = [];
    // Every opacity is read before the first fade starts: a read after animate() recalculates style each time.
    const out = back ? made.filter(e => e.isConnected && !e.parentNode?.closest?.('.pv-fin-gem, .pv-fin-relic, .pv-fin-beam, .pv-fin-aurora, .pv-fin-portal')) : [];
    const outO = out.map(e => +getComputedStyle(e).opacity);
    const heldO = back ? held.map(([e]) => +getComputedStyle(e).opacity) : [];
    out.forEach((e, k) => { if (outO[k] > 0) fades.push(e.animate([{ opacity: outO[k] }, { opacity: 0 }], { duration: back, fill: 'forwards' })); });
    // Whatever was dimmed comes back.
    held.forEach(([e, a], k) => {
      if (back) fades.push(e.animate([{ opacity: heldO[k] }, { opacity: 1 }], { duration: back, fill: 'forwards' }));
      else a.cancel();
    });
    window.__pv?.snow?.pause(false);
    hero.classList.remove('pv-ending');
    setTimeout(() => {
      anims.forEach(a => a.cancel());
      held.forEach(([, a]) => a.cancel());
      fades.forEach(a => a.cancel());
      made.forEach(e => e.remove());
      h1.classList.remove('pv-ending');
      letters.forEach(L => logo.hold(L.i, false));
      running = false;
    }, back);
  }

  if (reduced) { showCard(); return; }

  // ---------- Setup ----------
  art ??= makeArt();
  const r = h1.getBoundingClientRect();
  const w = h1.offsetWidth, h = h1.offsetHeight, s = r.width / w || 1;
  const local = (cx, cy) => ({ x: (cx - r.left) / s, y: (cy - r.top) / s });
  const small = innerWidth < 761;
  // All layout reads happen here, before the first class or DOM write, so starting costs one layout.
  const heroBottom = hero.getBoundingClientRect().bottom;
  const slots = inventory?.slots || [];
  const fromBar = !!(inventory?.shown?.() && slots[0]?.getBoundingClientRect().width);
  const starts = relics.map((rel, k) => {
    if (fromBar) { const b = slots[k].getBoundingClientRect(); return local(b.left + b.width / 2, b.top + b.height / 2); }
    const lr = logo.rect(k);
    return local((lr.left + lr.right) / 2, (lr.top + lr.bottom) / 2);
  });
  h1.classList.add('pv-ending');
  hero.classList.add('pv-ending');
  // Letters stop following the pointer while the mountain does this.
  letters.forEach(L => { logo.hold(L.i, true); L.el?.classList.remove('is-hot', 'is-near'); });
  const float = h1.querySelector('.pv-float'), tilt = h1.querySelector('.pv-tilt'), aurora = h1.querySelector('.pv-aurora');
  const front = h1.querySelector('.pv-front');

  // 0-1 s: one overlay darkens everything behind the logo (it sits at the
  // bottom of the h1's stacking context, which rises above the hero's content).
  const dark = el('pv-fin-dark', h1, h1.firstChild);
  const y0 = -innerHeight * .5, y1 = Math.max(heroBottom + 200, innerHeight * 1.5);
  dark.style.cssText = `left:${((-r.left - 40) / s).toFixed(1)}px;top:${((y0 - r.top) / s).toFixed(1)}px;width:${((innerWidth + 80) / s).toFixed(1)}px;height:${((y1 - y0) / s).toFixed(1)}px`;
  anim(dark, [{ opacity: 0 }, { opacity: .86 }], { duration: 1000, easing: 'ease-in-out' });
  at(900, () => window.__pv?.snow?.pause(true));

  // Behind the island: the new aurora, the beam, the portal and its light.
  const aur = el('pv-fin-aurora', h1, float);
  for (let k = 0; k < 4; k++) el('', aur, null, art.aurora[k % 2]);
  const beam = el('pv-fin-beam', h1, float, art.beam);
  el('', beam, null, art.core);
  const flash = el('pv-fin-flash', h1, float, art.flash);
  const lift = el('pv-fin-lift', h1, float, art.lift);
  const portal = el('pv-fin-portal', h1, float, art.ring);
  el('', portal, null, art.swirl);
  // The letters' glow, between the mountain and the letters.
  const halo = front ? el('pv-fin-halo', tilt, front, art.halo) : null;

  // ---------- Relics: up from the hotbar, round the logo, into the portal ----------
  const size = clamp(w * .045, 20, 34);
  const cx = w / 2, cy = h * .5;
  const rx = Math.min(w * .6, (innerWidth / s) / 2 - size * .7), ry = h * .62;
  const P = { x: w / 2, y: h * 1.08 };
  const theta = (k, t) => k / 9 * TAU - Math.PI / 2 + (t - 1000) / 1000 * TAU / 1.7;
  const E = (k, t) => { const a = theta(k, t); return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), d: Math.sin(a) }; };
  relics.forEach((rel, k) => {
    const S = starts[k];
    if (fromBar) {
      const icon = slots[k].firstChild;
      held.push([icon, icon.animate([{ opacity: 1 }, { opacity: .18 }], { duration: 300, delay: k * 50, fill: 'forwards' })]);
    }
    const A = E(k, 1000), mid = { x: lerp(S.x, A.x, .5), y: lerp(S.y, A.y, .55) };
    const frames = [];
    const end = CONVERGE[1];
    for (let t = 0; t <= end; t += STEP) {
      let x, y, sc, op;
      if (t <= 1000) {
        const u = ease(t / 1000);
        x = lerp(S.x, mid.x, u) + Math.sin(t / 1000 * Math.PI) * (k % 2 ? 10 : -10);
        y = lerp(S.y, mid.y, u);
        sc = lerp(.7, 1.1, u);
        op = Math.min(1, t / 200);
      } else {
        const e = E(k, t), depth = .88 + .22 * e.d;
        if (t <= 1450) {
          const u = 1 - (1 - (t - 1000) / 450) ** 2;
          x = lerp(mid.x, e.x, u); y = lerp(mid.y, e.y, u);
          sc = lerp(1.1, depth, u); op = 1;
        } else {
          x = e.x; y = e.y; sc = depth; op = .78 + .22 * e.d;
        }
        if (t > CONVERGE[0]) {
          const u = ((t - CONVERGE[0]) / (end - CONVERGE[0])) ** 2;
          x = lerp(x, P.x, u); y = lerp(y, P.y, u);
          sc *= 1 - .75 * u; op *= 1 - u;
        }
      }
      frames.push({ offset: t / end, opacity: +op.toFixed(3), transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${sc.toFixed(3)})` });
    }
    frames[frames.length - 1].offset = 1;
    const e = el('pv-fin-relic', h1);
    e.style.cssText = `width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;margin:${(-size / 2).toFixed(1)}px 0 0 ${(-size / 2).toFixed(1)}px`;
    el('pv-fin-relic-glow', e, null, art.relic);
    el('pv-fin-relic-icon', e, null, rel.icon);
    anim(e, frames, { duration: end });
  });

  // ---------- 1-2 s: the mountain shakes, energy runs through the letters ----------
  const shake = [];
  for (let k = 0; k <= 20; k++) {
    const a = k === 20 ? 0 : (.6 + k / 20 * 2.2) * (k % 2 ? 1 : -1);
    shake.push({ transform: `translate(${a.toFixed(2)}px,${(a * (k % 3 ? .5 : -.6)).toFixed(2)}px)` });
  }
  anim(tilt, shake, { duration: 1500, delay: 1000, fill: 'none' });

  const px = w / 740 * 17;
  letters.forEach((L, k) => {
    if (!L.face) return;
    const t0 = 1000 + k * 85;
    const en = el('pv-fin-energy', L.face, null, art.energy);
    anim(en, [{ transform: 'translateX(0) skewX(-14deg)', opacity: 1 }, { transform: 'translateX(280%) skewX(-14deg)', opacity: 1 }], { duration: 420, delay: t0, easing: 'ease-in-out', fill: 'none' });
    anim(L.el, [{ transform: 'none' }, { transform: 'translateY(-6px)', offset: .4 }, { transform: 'none' }], { duration: 420, delay: t0 + 60, easing: 'ease-out', fill: 'none' });
    at(t0 + 120, () => logo.emit('spark', L.i, small ? 2 : 4));
    // 2-4 s: enchanted diamond blocks, then stone again.
    const g0 = 2050 + Math.abs(k - 4) * 45, g1 = 4400;
    const gem = el('pv-fin-gem', L.face, null, `${art.gemGlow}, ${art.gem}`);
    gem.style.backgroundSize = `100% 100%, ${px.toFixed(1)}px`;
    gem.style.backgroundPosition = `0 0, ${(-(L.g.gx / 1480 * w) % px).toFixed(1)}px ${(-(L.g.gy / (1480 / 3) * h) % px).toFixed(1)}px`;
    const span = g1 - g0;
    anim(gem, [{ opacity: 0 }, { opacity: .9, offset: 320 / span }, { opacity: .9, offset: 1 - 400 / span }, { opacity: 0 }], { duration: span, delay: g0 });
    const glint = el('pv-fin-glint', gem, null, art.glint);
    anim(glint, [{ transform: 'translateX(0) skewX(-25deg)' }, { transform: 'translateX(200%) skewX(-25deg)' }], { duration: 700, delay: g0 + 200 + k * 40, iterations: 3, fill: 'none' });
  });
  if (halo) anim(halo, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .82 }, { opacity: 0 }], { duration: 2350, delay: 2050 });

  // ---------- 2-4 s: the beam and the aurora ----------
  anim(flash, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1)', offset: .25 }, { opacity: 0, transform: 'scale(2.2)' }], { duration: 750, delay: 2000, easing: 'ease-out' });
  anim(beam, [
    { opacity: 0, transform: 'scale(.3, 0)' },
    { opacity: 1, transform: 'scale(1.2, 1)', offset: .14 },
    { opacity: 1, transform: 'scale(1, 1)', offset: .25 },
    { opacity: 1, transform: 'scale(1.12, 1)', offset: .5 },
    { opacity: 1, transform: 'scale(.95, 1)', offset: .7 },
    { opacity: .9, transform: 'scale(1, 1)', offset: .8 },
    { opacity: 0, transform: 'scale(.3, 1)' },
  ], { duration: 2400, delay: 2000, easing: 'ease-out' });
  at(2050, () => logo.emit('spark', { x: 736, y: 40 }, small ? 12 : 22, { vy: -160, g: -40 }));
  if (aurora) held.push([aurora, aurora.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: 2000, fill: 'forwards' })]);
  anim(aur, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 2000 });

  // ---------- 4-6 s: the portal beneath the island, then the card ----------
  anim(portal, [
    { opacity: 0, transform: 'scale(.04, .012)' },
    { opacity: 1, transform: 'scale(1.1, .34)', offset: .6 },
    { opacity: 1, transform: 'scale(1, .3)' },
  ], { duration: 800, delay: 4000, easing: 'cubic-bezier(.2, .9, .3, 1)' });
  anim(lift, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 4000 });
  for (const t of [4200, 4700, 5300]) {
    at(t, () => logo.emit('spark', { x: 740, y: 540 }, small ? 5 : 9, { c: '#d8b4fe', vy: -90, g: -20, life: 1.2 }));
  }
  at(CARD, showCard);

  // Escape during the cinematic skips straight to the card.
  function skipKey(e) {
    if (e.key !== 'Escape' || card) return;
    e.preventDefault();
    removeEventListener('keydown', skipKey);
    [...anims, ...held.map(([, a]) => a)].forEach(a => { try { a.finish(); } catch {} });
    window.__pv?.snow?.pause(true);
    // On the next task, so this key press does not reach the card's own Escape handler.
    setTimeout(showCard);
  }
  addEventListener('keydown', skipKey);
}
