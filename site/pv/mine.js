// Hold to mine, and the nine relics buried in the wordmark. Loaded by logo.js
// in a quiet moment after the letters are cut, or on the first press.
//
// Pressing a letter (mouse button or a long touch) mines it:
//      0 ms  a pickaxe swings and stone chips fly
//    300 ms  small cracks       600 ms  the cracks spread
//    900 ms  diamond-blue light leaks through
//   1200 ms  the letter shatters into voxel fragments (from here it completes)
//   1500 ms  its relic appears and flies into the inventory
//   2500 ms  the blocks fly back and the letter rebuilds
// Releasing earlier, moving off the letter, or a touch moving more than 10 px
// (a scroll) cancels and heals the cracks. Touch listeners are passive, so
// mining never blocks scrolling.
//
// Found relics are saved in localStorage "peakhacks-relics" (letter indices).
// The first one shows the advancement toast and the hotbar (bottom centre,
// shown while the hero is on screen). Mining a found letter replays the effect
// without counting it again.
//
// The ending: when the ninth relic is found (or any letter is mined again once
// all nine are), once that letter has rebuilt,
// ./ending.js is imported and its startEnding(ctx) (or default export) is
// called with ctx = { logo, hero, h1, relics, found, inventory, href, reduced,
// lite }: relics[i] = { i, ch, name, icon (CSS url) }, inventory = { el, slots,
// shown() }, href = the hero's 3D world link. Without the module, a 9/9 toast.
//
// Also on window.__pv.mine: relics, found(), reset(), ending().
import { pickaxeArt } from './logo.js';

const KEY = 'peakhacks-relics';
const SWING = 250, STRIKE = 140;            // swing period, and when in it the pick hits
const CRACKS = [300, 600, 900], SHATTER = 1200, RELIC = 1500, REBUILD = 2500, FLYBACK = 720;
const small = matchMedia('(max-width: 760px)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);

// Nine original 12x12 pixel icons ('.' is clear).
export const RELICS = [
  { name: 'Emerald', pal: { o: '#0b3d24', d: '#15803d', m: '#22c55e', l: '#86efac', w: '#f0fdf4' }, art: [
    '...oooooo...', '..olllmmmo..', '.olwlmmmmdo.', 'olllmmmmmmdo', 'olmmmmmmmmdo', 'olmmmmmmmddo',
    'odmmmmmmmddo', 'odmmmmmmdddo', '.odmmmmdddo.', '..oddddddo..', '...oooooo...', '............'] },
  { name: 'Redstone', pal: { o: '#3b0a0a', r: '#c81e1e', R: '#ff5a4a', d: '#7f1212' }, art: [
    '............', '.....oo.....', '....orRo....', '...orRRro...', '..orrRrrro..', '.orRrrrrRro.',
    '.orrrrRrrro.', 'orrRrrrrrRro', 'odrrrrRrrrdo', '.odddrrrddo.', '..oooooooo..', '............'] },
  { name: 'Gold', pal: { o: '#4a2f04', y: '#f5b82e', w: '#fff1a8', d: '#b7791f' }, art: [
    '............', '............', '............', '...oooooo...', '..owwyyyyo..', '.owyyyyyyyo.',
    'oyyyyyyyyydo', 'oyyyyyyyyddo', 'oddddddddddo', '.oooooooooo.', '............', '............'] },
  { name: 'Amethyst', pal: { o: '#2e1065', l: '#e9d5ff', m: '#a855f7', d: '#6b21a8', w: '#ffffff' }, art: [
    '.....oo.....', '....olmo....', '....olmo....', '.oo.olwo....', 'olmoolmo.oo.', 'olmoolmdolmo',
    'olmdolmdolmd', 'olmdolmdolmd', 'olmdolmdolmd', 'odddodddoddd', 'oooooooooooo', '............'] },
  { name: 'Heart of the Mountain', pal: { o: '#083344', l: '#cffafe', c: '#22d3ee', d: '#0e7490', m: '#e0f2fe', w: '#ffffff' }, art: [
    '............', '.oooo..oooo.', 'olccooccccco', 'olcccwwcccdo', 'occcmwwmccdo', 'occmmmmmmcdo',
    '.ocmmmmmmdo.', '..occccddo..', '...occcdo...', '....ocdo....', '.....oo.....', '............'] },
  { name: 'Lapis Lazuli', pal: { o: '#0c1a4b', b: '#2456d8', l: '#93c5fd', y: '#facc15', d: '#1e3a8a' }, art: [
    '............', '...oooooo...', '..obbllbbo..', '.obbbbbbybo.', 'obbybbbbbbbo', 'obbbbbdbbbdo',
    'obbbbbbbybdo', 'obybbbbbbddo', '.obbbbbbddo.', '..oddddddo..', '...oooooo...', '............'] },
  { name: 'Copper', pal: { o: '#3b1a0e', c: '#d9733c', l: '#f6b07a', d: '#9a4a24', g: '#3fae8f' }, art: [
    '............', '....oooo....', '..ooccllo...', '.occcclcco..', '.occgccccco.', 'occcccccgcco',
    'occccccccddo', 'ocgcccccdddo', '.occcccddgo.', '..oddddddo..', '...oooooo...', '............'] },
  { name: 'Obsidian', pal: { o: '#05030a', h: '#4a3a66', k: '#1a1025', p: '#4c1d95', v: '#8b5cf6' }, art: [
    '......oo....', '.....ohko...', '....ohkkko..', '...ohkpkkko.', '..ohkkkvkko.', '.ohkkpkkkko.',
    '.okkkkkvkko.', 'okkvkkkkkpko', 'okkkkpkkkkko', '.okkkkkkkko.', '..oooooooo..', '............'] },
  { name: 'Diamond', pal: { o: '#083344', w: '#ffffff', l: '#a5f3fc', c: '#22d3ee', d: '#0891b2' }, art: [
    '............', '............', '..oooooooo..', '.owlcwlccco.', 'olccclccccdo', '.ocwcccccdo.',
    '..olccccdo..', '...olccdo...', '....ocdo....', '.....oo.....', '............', '............'] },
];

// A tile of pixel cracks, repeated over a mined face. Digits: the stage a dark
// pixel appears at; a/b: dark from stage 1/2, glowing diamond-blue at stage 3.
const CRACK = [
  '.......2........', '.......2.....3..', '......a2....3...', '......a.....3...',
  '.....1a....3....', '.....1.bb.3.....', '....2...b3......', '...2....b.......',
  '..3....1a.......', '.3.....1........', '3.....2.2.......', '.....2...b......',
  '....3....b3.....', '...3.....3.3....', '..........3.3...', '..............3.',
];
const crackTile = n => CRACK.map(r => r.replace(/[123ab]/g, ch => {
  const at = ch === 'a' ? 1 : ch === 'b' ? 2 : +ch;
  return at > n ? '.' : n === 3 && at < 3 && /[ab]/.test(ch) ? 'c' : 'k';
}));

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter(n => Number.isInteger(n) && n >= 0 && n < 9) : [];
  } catch { return []; }
}

export function initMine(logo, hero) {
  return logo.ready.then(() => setup(logo, hero));
}

function setup(logo, hero) {
  if (window.__pv?.mine) return window.__pv.mine;
  const h1 = hero.querySelector('.pv-wordmark'), img = h1.querySelector('.pv-wordmark-img');
  const { letters, reduced } = logo;
  const found = new Set(load());
  const icons = RELICS.map(r => logo.pixelArt(r.art, r.pal));
  const tiles = [1, 2, 3].map(n => logo.pixelArt(crackTile(n), { k: 'rgba(12,14,22,.82)', c: '#b9fbff' }));
  // Stage 0..3 of the pixel cracks on letter i.
  function crack(i, n) {
    const L = letters[i];
    logo.crack(i, n);
    let b = L.break;
    if (!b && n) {
      b = L.break = L.face.appendChild(document.createElement('span'));
      b.className = 'pv-break';
    }
    if (!b) return;
    b.style.backgroundImage = n ? tiles[n - 1] : '';
    if (n) b.style.backgroundSize = `${(h1.clientWidth / 740 * 17).toFixed(1)}px`;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...found].sort((a, b) => a - b))); } catch {} };
  let hold = null, pick = null, inv = null, pendingEnd = -1, lastTouch = -1e9, fontReq = null, finale = false;
  // The sparkle (the clue) shows only in letters that still hide a relic.
  logo.canSparkle = i => !found.has(i);

  // ---------- Holding ----------
  function press(e) {
    // No new hold once the ninth relic is out: the ending owns the letters until it closes.
    if (hold || finale || pendingEnd >= 0 || h1.classList.contains('pv-ending') || (e.pointerType === 'mouse' && e.button)) return;
    const i = logo.letterAt(e.clientX, e.clientY);
    if (i < 0 || letters[i].state.mine) return;
    if (e.pointerType === 'touch') lastTouch = performance.now();
    // The toast and the hotbar label use a pixel font the page has not loaded
    // yet: fetch it now, not in the middle of the toast's slide.
    fontReq ??= document.fonts?.load('700 11px Silkscreen').catch(() => {}) || 1;
    const L = letters[i];
    L.state.mine = 'hold';
    logo.hold(i, true);
    L.el.classList.add('is-hot', 'is-mining');
    hold = { i, id: e.pointerId, touch: e.pointerType === 'touch', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, timers: [] };
    const at = (ms, fn) => hold.timers.push(setTimeout(fn, ms));
    CRACKS.forEach((ms, k) => at(ms, () => {
      crack(i, k + 1);
      if (k === 2) L.el.classList.add('is-leak');
    }));
    at(SHATTER, () => shatter(i));
    if (!reduced) {
      h1.classList.add('pv-mining');
      if (!pick) {
        pick = document.body.appendChild(document.createElement('span'));
        pick.className = 'pv-pick';
        pick.setAttribute('aria-hidden', 'true');
        pick.style.backgroundImage = pickaxeArt();
      }
      placePick();
      pick.classList.add('is-on');
      const strike = () => {
        if (!hold) return;
        hit(i);
        hold.timers.push(setTimeout(strike, SWING));
      };
      at(STRIKE, strike);
    }
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerup', up, { passive: true });
    addEventListener('pointercancel', up, { passive: true });
    addEventListener('scroll', cancel, { passive: true });
    addEventListener('blur', cancel);
  }
  function placePick() {
    if (!pick) return;
    // The pick's striking corner sits on the pointer; it swings about its handle end.
    // The independent translate property moves it on the compositor; the swing animates transform.
    pick.style.translate = `${hold.x}px ${hold.y}px`;
  }
  function move(e) {
    if (e.pointerId !== hold?.id) return;
    hold.x = e.clientX; hold.y = e.clientY;
    if (hold.touch ? Math.hypot(hold.x - hold.x0, hold.y - hold.y0) > 10 : logo.letterAt(hold.x, hold.y) !== hold.i) cancel();
    else placePick();
  }
  function up(e) { if (e.pointerId === hold?.id) cancel(); }
  // One strike of the pick: stone chips at the point it hits, a jolt, and once
  // the light leaks, sparks.
  function hit(i) {
    const L = letters[i], r = h1.getBoundingClientRect();
    const at = logo.letterAt(hold.x, hold.y, true) === i
      ? { x: (hold.x - r.left) / r.width * 1480, y: (hold.y - r.top) / r.height * 1480 / 3 } : i;
    logo.emit('chip', at, 4);
    if (L.el.classList.contains('is-leak')) logo.emit('spark', at, 3);
    L.face.animate([{ transform: 'none' }, { transform: 'translate(-1.5px, 1px)' }, { transform: 'translate(1px, -1px)' }, { transform: 'none' }], { duration: 110 });
  }
  // Stop holding: before the shatter this also heals the letter.
  function cancel() {
    if (!hold) return;
    const { i, timers } = hold;
    timers.forEach(clearTimeout);
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    removeEventListener('scroll', cancel);
    removeEventListener('blur', cancel);
    pick?.classList.remove('is-on');
    h1.classList.remove('pv-mining');
    hold = null;
    const L = letters[i];
    if (L.state.mine !== 'hold') return;
    L.state.mine = null;
    L.el.classList.remove('is-mining', 'is-leak');
    crack(i, 0);
    logo.hold(i, false);
  }

  // ---------- Shatter, relic, rebuild ----------
  function shatter(i) {
    const L = letters[i];
    L.state.mine = 'broken';
    cancel();   // only lets go of the pointer: the letter is committed now
    L.el.classList.remove('is-leak');
    L.el.classList.add('is-broken');
    logo.emit('shard', i, small ? 26 : 40);
    logo.emit('chip', i, 10);
    logo.emit('spark', i, 12);
    setTimeout(() => relic(i), RELIC - SHATTER);
    setTimeout(() => rebuild(i), REBUILD - SHATTER);
  }

  function relic(i) {
    const fresh = !found.has(i), bar = inventory();   // the slot fills when the relic lands
    if (fresh) { found.add(i); save(); }
    // The ninth relic, or any mine once all nine are found, plays the ending.
    if (found.size === 9) pendingEnd = i;
    else if (fresh) toast(i);
    if (reduced) return fill(i, fresh);
    const el = document.createElement('span');
    el.className = 'pv-relic';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i></i>';
    el.firstChild.style.backgroundImage = icons[i];
    const r = logo.rect(i);
    el.style.left = `${(r.left + r.right) / 2}px`;
    el.style.top = `${(r.top + r.bottom) / 2}px`;
    document.body.append(el);
    el.animate([
      { transform: 'translate(-50%, -30%) scale(.2)', opacity: 0 },
      { transform: 'translate(-50%, -95%) scale(1.25)', opacity: 1, offset: .6 },
      { transform: 'translate(-50%, -80%) scale(1)', opacity: 1 },
    ], { duration: 460, easing: 'cubic-bezier(.2, .9, .3, 1.1)', fill: 'forwards' });
    setTimeout(() => {
      const slot = bar.slots[i].getBoundingClientRect(), me = el.getBoundingClientRect();
      const fly = bar.shown() && slot.width;
      const dx = slot.left + slot.width / 2 - (me.left + me.width / 2), dy = slot.top + slot.height / 2 - (me.top + me.height / 2);
      el.animate([
        { transform: 'translate(-50%, -80%) scale(1)', opacity: 1 },
        fly
          ? { transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-80% + ${dy.toFixed(1)}px)) scale(${(slot.width * .72 / me.width).toFixed(3)})`, opacity: 1 }
          : { transform: 'translate(-50%, -140%) scale(.6)', opacity: 0 },
      ], { duration: 620, easing: 'cubic-bezier(.55, 0, .75, .3)', fill: 'forwards' }).finished.then(() => {
        el.remove();
        fill(i, fresh);
      }, () => el.remove());
    }, 900);
  }

  // The blocks fly back from where they fell, then the letter is whole again.
  function rebuild(i) {
    const L = letters[i];
    if (!reduced) {
      const u = h1.clientWidth / 740, n = logo.lite ? 8 : small ? 22 : 34;
      for (let k = 0; k < n; k++) {
        const dl = rnd(0, .2), du = FLYBACK / 1000 - .2, a = rnd(.15, Math.PI - .15);
        const fx = Math.cos(a) * rnd(40, 120) * u, fy = Math.sin(a) * rnd(30, 90) * u, arc = rnd(10, 34) * u;
        logo.emit('shard', i, 1, {
          vx: 0, vy: 0, g: 0, life: dl + du + .02,
          draw(ctx, p) {
            const t = Math.min(1, Math.max(0, (p.age - dl) / du)), e = 1 - (1 - t) ** 3;
            const x = p.x + fx * (1 - e), y = p.y + fy * (1 - e) - Math.sin(t * Math.PI) * arc;
            ctx.globalAlpha = Math.min(1, p.age / .12);
            ctx.drawImage(img, p.sx, p.sy, p.sw, p.sw, x, y, p.s, p.s);
            ctx.fillStyle = 'rgba(10,14,22,.35)';
            ctx.fillRect(x, y + p.s * .82, p.s, p.s * .18);
          },
        });
      }
    }
    setTimeout(() => {
      L.el.classList.remove('is-broken', 'is-mining');
      crack(i, 0);
      L.state.mine = null;
      logo.hold(i, false);
      if (!reduced) {
        L.face.animate([{ opacity: .2, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1.04)', offset: .6 }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      }
      if (pendingEnd === i) { pendingEnd = -1; ending(i); }
    }, reduced ? 0 : FLYBACK);
  }

  // ---------- Toast ----------
  function toast(i) {
    const n = found.size;
    import('../achievement.js').then(({ showAchievement }) => {
      const t = showAchievement({
        id: 'relic', image: null, header: 'Advancement Made!',
        title: n === 1 ? 'Curiosity Never Killed the Hacker.' : RELICS[i].name,
        description: `${n}/9 relics discovered.`,
      }, { playSound: false });
      t?.querySelector('.achievement-toast-badge')?.style.setProperty('background-image', icons[i]);
    }).catch(() => {});
  }

  // ---------- Inventory: a hotbar of nine slots ----------
  function inventory() {
    if (inv) return inv;
    const el = document.createElement('div');
    el.className = 'pv-inv';
    el.innerHTML = `<span class="pv-inv-name" aria-hidden="true"></span><ol class="pv-inv-bar" aria-label="Relics">${
      '<li class="pv-inv-slot"><i aria-hidden="true"></i><span class="sr">Empty slot</span></li>'.repeat(9)}</ol>`;
    document.body.append(el);
    const slots = [...el.querySelectorAll('.pv-inv-slot')], name = el.firstChild;
    let onHero = false, tucked = false, nameTimer = 0;
    const paint = () => {
      el.classList.toggle('is-on', onHero && !tucked);
      hero.classList.toggle('pv-inv-on', onHero);
    };
    // Shown while the hero fills the upper part of the screen.
    new IntersectionObserver(([e]) => { onHero = e.isIntersecting; paint(); }, { rootMargin: '0px 0px -40% 0px' }).observe(hero);
    // Never over the Apply / Explore buttons (short screens): it steps aside
    // while they pass through the bottom band it occupies.
    const cta = hero.querySelector('.pv-hero-cta');
    let io = null, rz = 0;
    const band = () => {
      io?.disconnect();
      io = new IntersectionObserver(([e]) => { tucked = e.isIntersecting; paint(); },
        { rootMargin: `-${Math.max(0, innerHeight - 84)}px 0px 0px 0px` });
      io.observe(cta);
    };
    if (cta) {
      band();
      addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(band, 250); }, { passive: true });
    }
    inv = {
      el, slots,
      shown: () => el.classList.contains('is-on'),
      set(i) {
        const s = slots[i];
        s.classList.add('has');
        s.firstChild.style.backgroundImage = icons[i];
        s.lastChild.textContent = RELICS[i].name;
      },
      label(i) {
        name.textContent = RELICS[i].name;
        name.classList.add('is-on');
        clearTimeout(nameTimer);
        nameTimer = setTimeout(() => name.classList.remove('is-on'), 1800);
      },
    };
    for (const k of found) inv.set(k);
    return inv;
  }
  function fill(i, fresh) {
    inv.set(i);
    inv.label(i);
    if (!reduced) {
      inv.slots[i].animate([{ transform: 'scale(1.3)' }, { transform: 'scale(.92)', offset: .55 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    }
    if (fresh) inv.slots[i].classList.add('is-new');
    setTimeout(() => inv.slots[i].classList.remove('is-new'), 1600);
  }

  // ---------- The secret ending (ending.js, part 3) ----------
  function ending(last = 8) {
    cancel();
    finale = true;
    const ctx = {
      logo, hero, h1, reduced, lite: logo.lite,
      relics: RELICS.map((r, i) => ({ i, ch: letters[i].ch, name: r.name, icon: icons[i] })),
      found: [...found].sort((a, b) => a - b),
      inventory: inv,
      href: hero.querySelector('a[data-3d]')?.href || '',
    };
    return import('./ending.js')
      .then(m => {
        const fn = m.startEnding || m.default;
        if (typeof fn !== 'function') throw new Error('no ending');
        return fn(ctx);
      })
      .then(() => true, () => { toast(last); return false; })
      .finally(() => { finale = false; });
  }

  // ---------- Listeners ----------
  h1.addEventListener('pointerdown', press, { passive: true });
  // A long press on a letter must not open the context menu (touch) or one mid-mine.
  h1.addEventListener('contextmenu', e => {
    if ((hold || performance.now() - lastTouch < 2000) && logo.letterAt(e.clientX, e.clientY) >= 0) e.preventDefault();
  });
  if (found.size) inventory();
  // A press that arrived while this module loaded.
  const d = logo.down;
  if (d) press({ pointerId: d.id, pointerType: d.type, clientX: d.x, clientY: d.y, button: d.button });

  const api = {
    relics: RELICS.map(r => r.name),
    found: () => [...found].sort((a, b) => a - b),
    reset() {
      found.clear();
      save();
      inv?.slots.forEach(s => { s.classList.remove('has'); s.firstChild.style.backgroundImage = ''; s.lastChild.textContent = 'Empty slot'; });
      logo.sparkleLater?.();
    },
    ending,
  };
  (window.__pv ??= {}).mine = api;
  return api;
}
