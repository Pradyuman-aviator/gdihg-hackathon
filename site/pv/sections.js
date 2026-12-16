// Scroll choreography for each page-view section, and the signals the mascot
// reads (which side the active timeline card is on, how fast the past-events
// rail moves, the void's progress).
import { track, onFrame, onRead, onLite, state, reduced, goTo, measure, whenQuiet } from './scroll.js';
import { portrait, countUp, setText } from './fx.js';
import { ALIASES } from './data.js';
import { initAwardsFx } from './awards-fx.js';
import { initCrewFx } from './crew-fx.js';
import { initContactFx } from './contact-fx.js';
import { initCherryPetals } from './CherryPetals.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const wide = () => matchMedia('(min-width: 900px) and (min-height: 560px)').matches;
// Short landscape phones: pinned stages are switched off there (see pv.css).
const flat = () => matchMedia('(max-height: 500px) and (orientation: landscape)').matches;

// An element's scrollWidth, kept current by a ResizeObserver. Reading
// scrollWidth inside a frame, after transforms were written, forced a layout.
function widthOf(el) {
  let w = el.scrollWidth;
  new ResizeObserver(() => { w = el.scrollWidth; }).observe(el);
  return () => w;
}

export const signals = { tlSide: 0, railV: 0, voidP: 0, voidRaw: 0, awardsP: 0, questP: 0, shake: 0, runnerIn: false, endReady: false, portalHanded: false };

// ---------- Bar, menu, progress, in-page links ----------
function bar(root) {
  const el = $('#pvBar', root), nav = $('.pv-nav', el), ink = $('.pv-nav-ink', el);
  const progress = $('.pv-progress i', root);
  const menu = $('#pvMenu', root), burger = $('.pv-burger', el);
  const awardsPin = $('.pv-awards-pin', root);
  let top = true, hidden = false, wantHide = false, shownP = -1;
  let awardsTop = 0, awardsBottom = 0;
  const measureAwards = () => {
    if (!awardsPin) return;
    const r = awardsPin.getBoundingClientRect();
    awardsTop = r.top + scrollY;
    awardsBottom = awardsTop + r.height;
  };
  measureAwards();
  addEventListener('resize', measureAwards);
  document.fonts?.ready.then(measureAwards);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measureAwards).observe(root);

  // On laptop/desktop viewports, hide the floating navbar while THE HOARD stage
  // is pinned so the heading and XP bar stay unobstructed, then slide it back down.
  onRead(() => {
    if (!awardsPin || !wide() || menu.classList.contains('open')) {
      wantHide = false;
      return;
    }
    wantHide = awardsTop - state.y <= 96 && awardsBottom - state.y >= state.vh * 0.86;
  });

  onFrame(() => {
    const atTop = state.y < 40;
    if (atTop !== top) { top = atTop; el.classList.toggle('is-top', top); }
    if (wantHide !== hidden) { hidden = wantHide; el.classList.toggle('is-hidden', hidden); }
    const p = clamp(state.y / state.docH);
    if (Math.abs(p - shownP) > 0.0005) { shownP = p; progress.style.transform = `scaleX(${p.toFixed(4)})`; }
  });

  // Active section: the one that holds the middle of the screen (cached link metrics prevent IO reflow).
  const links = new Map($$('a[data-to]', nav).map(a => [a.dataset.to, a]));
  const linkBoxes = new Map();
  const measureLinks = () => {
    for (const a of links.values()) linkBoxes.set(a, { left: a.offsetLeft, width: a.offsetWidth });
  };
  measureLinks();
  addEventListener('resize', measureLinks);
  document.fonts?.ready.then(measureLinks);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measureLinks).observe(nav);

  const moveInk = a => {
    if (!a) { ink.style.opacity = '0'; return; }
    const box = linkBoxes.get(a) || { left: a.offsetLeft, width: a.offsetWidth };
    const pad = Math.min(8, box.width * 0.16);
    ink.style.opacity = '1';
    ink.style.transform = `translateX(${(box.left + pad * 0.5).toFixed(1)}px) scaleX(${(Math.max(12, box.width - pad) / 100).toFixed(4)})`;
  };
  let current = null, activeSect = 'top', inContact = false, inVoid = false;
  const BIOMES = {
    top: 'snow',
    about: 'snow',
    timeline: 'aurora',
    partners: 'cherry',
    awards: 'vault',
    crew: 'iron',
    past: 'amethyst',
    legacy: 'moss',
    quests: 'forge',
    numbers: 'forge',
    contact: 'nether',
    void: 'end',
  };
  const syncBiome = () => {
    const biome = inVoid ? 'end' : inContact ? 'nether' : (BIOMES[activeSect] || 'snow');
    if (el.dataset.biome !== biome) el.dataset.biome = biome;
  };
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = e.target.id;
      activeSect = id;
      syncBiome();
      const key = links.has(id) ? id : id === 'numbers' ? 'quests' : id === 'legacy' ? 'past' : id === 'void' ? 'contact' : null;
      const a = key ? links.get(key) : null;
      if (a === current) continue;
      current?.removeAttribute('aria-current');
      current = a;
      a?.setAttribute('aria-current', 'true');
      moveInk(a);
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('[data-sect]', root).forEach(s => io.observe(s));

  const contactEl = $('#contact', root);
  const voidEl = $('#void', root);
  if (contactEl || voidEl) {
    if (contactEl) {
      new IntersectionObserver(([e]) => {
        inContact = Boolean(e?.isIntersecting);
        syncBiome();
      }, { rootMargin: '-14% 0px -58% 0px' }).observe(contactEl);
    }
    if (voidEl) {
      new IntersectionObserver(([e]) => {
        inVoid = Boolean(e?.isIntersecting);
        syncBiome();
      }, { rootMargin: '-24% 0px -48% 0px' }).observe(voidEl);
    }
  }

  const setMenu = open => {
    menu.hidden = false;
    requestAnimationFrame(() => menu.classList.toggle('open', open));
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.documentElement.classList.toggle('pv-lock', open);
    if (!open) setTimeout(() => { if (!menu.classList.contains('open')) menu.hidden = true; }, 500);
    else setTimeout(() => menu.querySelector('a')?.focus(), 80);
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } });

  // In-page links scroll smoothly and keep the URL hash.
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-to]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (menu.classList.contains('open')) setMenu(false);
    const id = a.dataset.to;
    goTo(id);
    history.replaceState(null, '', id === 'top' ? location.pathname + location.search : `#${id}`);
  });

  // Links to old card ids (#register, #faq …) land on the right section.
  const land = () => {
    const id = location.hash.slice(1);
    if (!id) return;
    const target = document.getElementById(ALIASES[id] || id);
    if (target && target.closest('#pv')) setTimeout(() => goTo(target, { instant: true }), 60);
  };
  land();
  addEventListener('hashchange', land);
}

// ---------- Timeline: spine fill, active card, moving floor ----------
function timeline(root) {
  const sec = $('.pv-tl', root);
  if (!sec) return;
  const fill = $('.pv-tl-spine i', sec), tip = $('.pv-tl-spine b', sec), floor = $('.pv-tl-floor i', sec), nowBox = $('.pv-tl-now', sec), now = $('.pv-tl-now b', sec);
  const tlStage = $('.pv-tl-stage', sec);
  const items = $$('.pv-tl-item', sec);
  const NOW_GAP = 12;
  let active = null, secH = sec.offsetHeight, currentP = 0, stageY = -1, stageH = 120, isWide = wide();
  let rTop = 0, nowTop = 0, hasNow = false, lastLineY = -1;
  addEventListener('resize', () => { secH = sec.offsetHeight; isWide = wide(); });
  // Per-frame values go straight to the elements that show them, as plain
  // (non-inherited) properties. Custom properties on the item restyled its
  // whole subtree and restarted the card's transitions on every frame.
  const parts = items.map(it => {
    const card = $('.pv-tl-card', it);
    const dim = document.createElement('i');
    dim.className = 'pv-tl-dim';
    dim.setAttribute('aria-hidden', 'true');
    card.append(dim);
    return { bar: $('.pv-tl-prog b', it), card, dim };
  });
  function drawSpine(y) {
    if (Math.abs(y - lastLineY) <= 0.05) return;
    lastLineY = y;
    const scale = secH > 0 ? clamp(y / secH, 0, 1) : 0;
    fill.style.transform = `scaleY(${scale.toFixed(5)})`;
    // The glowing head of the lava rides the end of the fill.
    tip.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0)`;
  }
  track(sec, p => {
    currentP = p;
    if (!hasNow) drawSpine(p * secH);
    // The grid repeats every 90 px, so sliding the plane by the remainder
    // moves it like scrolling its background, without repainting the floor.
    floor.style.transform = `rotateX(74deg) translate3d(0, ${((p * 2400) % 90).toFixed(1)}px, 0)`;
  });
  // Rects are computed from cached document offsets (refreshed on resize/load),
  // avoiding 10+ getBoundingClientRect() DOM queries per scroll frame.
  const boxes = [];
  let itemOffsets = [];
  const cacheItems = () => {
    const sr = sec.getBoundingClientRect();
    secTopPage = sr.top + state.y;
    if (sr.height > 0) secH = sr.height;
    itemOffsets = items.map(it => {
      const r = it.getBoundingClientRect();
      return { topPage: r.top + state.y, height: r.height };
    });
    if (tlStage && !isWide) stageH = tlStage.offsetHeight || 120;
  };
  let secTopPage = 0, onScreen = false;
  cacheItems();
  addEventListener('resize', cacheItems);
  addEventListener('load', cacheItems);
  setTimeout(cacheItems, 300);

  onRead(() => {
    const rTopPage = secTopPage - state.y;
    rTop = rTopPage;
    onScreen = rTopPage + secH > 0 && rTopPage < state.vh;
    if (!onScreen) return;
    if (!itemOffsets.length) cacheItems();
    for (let i = 0; i < items.length; i++) {
      boxes[i] = { top: itemOffsets[i].topPage - state.y, height: itemOffsets[i].height };
    }
    if (nowBox) {
      const nr = nowBox.getBoundingClientRect();
      hasNow = nr.height > 0 && nr.width > 0;
      nowTop = nr.top;
    } else {
      hasNow = false;
    }
  });
  onFrame(dt => {
    if (!onScreen) { signals.tlSide = 0; stageY = -1; return; }
    const lineY = hasNow ? clamp(nowTop - NOW_GAP - rTop, 0, secH) : currentP * secH;
    if (hasNow) drawSpine(lineY);
    const mid = state.vh * (isWide ? 0.55 : 0.6);
    const headY = hasNow ? rTop + lineY : mid;
    let best = null, bd = 1e9;
    for (let i = 0; i < items.length; i++) {
      const it = items[i], b = boxes[i];
      const c = b.top + b.height / 2;
      const d = Math.abs(c - mid);
      if (d < bd) { bd = d; best = it; }
      // Cards appear as they rise into view; the node lights once the head reaches it.
      it.classList.toggle('is-past', b.top < state.vh * 0.82);
      it.classList.toggle('is-lit', c < headY + 10);
      // prog: how far the runner is through this event (its progress bar).
      // far: distance from the runner's line, for depth (dim and shrink a little).
      const prog = clamp((mid - b.top) / Math.max(1, b.height + 22));
      const far = clamp(d / (state.vh * 0.55));
      if (Math.abs((it._p ?? -1) - prog) > 0.008) { it._p = prog; parts[i].bar.style.transform = `scaleX(${prog.toFixed(3)})`; }
      if (Math.abs((it._f ?? -1) - far) > 0.025) {
        it._f = far;
        // Cards further from the runner's line dim gently via their dedicated opacity overlay.
        parts[i].dim.style.opacity = (far * 0.4).toFixed(3);
      }
    }
    if (best !== active) {
      active?.classList.remove('is-active');
      active = best;
      if (active) {
        active.classList.add('is-active');
        setText(now, active.dataset.time);
        signals.tlSide = active.dataset.side === 'l' ? -1 : 1;
      }
    }
    if (tlStage) {
      if (isWide) {
        if (stageY !== -2) { tlStage.style.transform = ''; stageY = -2; }
      } else {
        const minY = 64;
        const maxY = Math.max(minY, state.vh - stageH - 24);
        const targetY = minY + (maxY - minY) * clamp(currentP);
        const before = stageY;
        if (stageY < 0 || Math.abs(targetY - stageY) > state.vh * 0.7) {
          stageY = targetY;
        } else {
          stageY += (targetY - stageY) * Math.min(1, (dt || 0.016) * 10);
        }
        if (Math.abs(stageY - before) > 0.05) tlStage.style.transform = `translate3d(0, ${stageY.toFixed(1)}px, 0)`;
        return Math.abs(targetY - stageY) > 0.1;
      }
    }
    return false;
  });
}

// ---------- Prizes: scroll-unlocked podium, XP bar & Loot Chest ----------
function awards(root) {
  const sec = $('.pv-awards', root);
  if (!sec) return;
  initAwardsFx(sec);
  // Scroll progress goes on the elements that use it. Set on the section or
  // the stage, an inherited custom property restyled all of their ~560
  // elements on every frame of the scroll.
  const media = $('.pv-awards-media', sec);
  if (!reduced && media) {
    track(sec, p => media.style.setProperty('--awards-p', p.toFixed(4)), { viewport: true });
  }
  const pin = $('.pv-awards-pin', sec);
  const hint = $('.pv-awards-hint', sec), floaters = $('.pv-floaters', sec), podium = $('.pv-podium', sec);
  const p1 = $('.pv-prize.p1', sec), p2 = $('.pv-prize.p2', sec), p3 = $('.pv-prize.p3', sec);
  // Reveal in countdown order as the visitor scrolls: 3rd -> 2nd -> 1st Champion.
  const order = [p3, p2, p1].filter(Boolean);
  const thresholds = [0.08, 0.24, 0.42];
  const counted = new Set();

  const xpHud = $('.pv-xp-hud', sec);
  const xpStatus = $('.pv-xp-status', sec);
  const xpTotal = $('.pv-xp-total', sec);
  const xpLvl = $('.pv-xp-lvl b', sec);
  const xpSegs = $$('.pv-xp-bar i', sec);
  const specials = $$('.pv-bounty-board[data-val], .pv-special[data-val]', sec);
  const specialsVal = specials.reduce((sum, el) => sum + (Number(el.dataset.val) || 0), 0);
  const tiersTotal = order.reduce((sum, el) => sum + (Number(el.dataset.val) || 0), 0) + specialsVal;
  const poolTotal = Number(xpHud?.dataset.poolTotal) || tiersTotal;
  const poolLabel = xpHud?.dataset.poolLabel || `₹${poolTotal.toLocaleString('en-IN')}`;
  let lastSegs = -1, lastTotalStr = '', lastStatus = '', lastLvl = '';

  const tierStatus = (p, full) =>
    full ? `Full ${poolLabel} Hoard & Swag Ready` :
    p > 0.42 ? '1st Place Champion Vault Unlocked' :
    p > 0.24 ? '2nd Place Diamond Vault Unlocked' :
    p > 0.08 ? '3rd Place Copper Vault Unlocked' :
    'Scroll to unlock vault';

  const shownOrder = order.map(() => false);
  track(pin, p => {
    signals.awardsP = p;
    const v = p.toFixed(4);
    hint?.style.setProperty('--p', v);
    floaters?.style.setProperty('--p', v);
    // Registered without inheritance in pv.css: the prize cards inside keep their style.
    podium?.style.setProperty('--podium-p', v);
    let revealed = 0;
    order.forEach((c, i) => {
      const on = p > thresholds[i] || reduced;
      if (shownOrder[i] !== on) { shownOrder[i] = on; c.classList.toggle('in', on); }
      if (on) revealed += Number(c.dataset.val) || 0;
      const amt = c.querySelector('[data-count]');
      if (on && amt && !counted.has(c)) {
        counted.add(c);
        countUp(amt, { onDone: () => amt.classList.add('counted') });
      }
    });

    const full = p >= 0.65 || reduced;
    if (full) revealed = Math.max(revealed + specialsVal, poolTotal);

    const prog = clamp(revealed / Math.max(1, poolTotal));
    const segs = Math.round(prog * xpSegs.length);
    if (segs !== lastSegs) {
      lastSegs = segs;
      xpSegs.forEach((s, i) => s.classList.toggle('is-lit', i < segs));
    }
    const totalStr = full ? `${poolLabel} Unlocked!` : `₹${revealed.toLocaleString('en-IN')} / ${poolLabel}`;
    if (xpTotal && totalStr !== lastTotalStr) { lastTotalStr = totalStr; setText(xpTotal, totalStr); }
    const lvlStr = String(Math.round(revealed / 1000));
    if (xpLvl && lvlStr !== lastLvl) { lastLvl = lvlStr; setText(xpLvl, lvlStr); }
    const stStr = tierStatus(p, full);
    if (xpStatus && stStr !== lastStatus) { lastStatus = stStr; setText(xpStatus, stStr); }
  });

  // Gentle 8-bit chiptune feedback only on explicit user clicks.
  let audioCtx = null;
  const playChime = kind => {
    try {
      if (window.__home?.sound && !window.__home.sound.on) return;
      if (localStorage.getItem('terryhome-sound') === 'off') return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const notes = kind === 'open' ? [523.25, 659.25, 783.99, 1046.5] : [587.33];
      const now = audioCtx.currentTime;
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = kind === 'open' ? 'triangle' : 'square';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.035, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.14);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.15);
      });
    } catch {}
  };

  // Loot chest: viewport scroll wiggle + auto-open on view + click to toggle + hotbar slot inspector.
  const lootZone = $('.pv-loot-zone', sec);
  if (lootZone) {
    const chestBtn = $('.pv-chest-btn', lootZone);
    if (chestBtn) track(lootZone, p => chestBtn.style.setProperty('--chest-p', p.toFixed(3)), { viewport: true });
    const chestPanel = $('#pvChestPanel', lootZone);
    const sparksBox = $('.pv-chest-sparks', lootZone);
    const slotBtns = $$('.pv-slot-btn', lootZone);
    const tipBox = $('.pv-mc-tooltip', lootZone);
    const tipName = $('.pv-mc-tip-name', lootZone);
    const tipRarity = $('.pv-mc-tip-rarity', lootZone);
    const tipStat = $('.pv-mc-tip-stat', lootZone);
    const tipDesc = $('.pv-mc-tip-desc', lootZone);
    let userToggled = false;

    const burstSparks = () => {
      if (reduced || !sparksBox) return;
      const colors = ['#ffd166', '#4fd1c5', '#b388ff', '#2ecc71', '#ff9f43'];
      for (let i = 0; i < 14; i++) {
        const sp = document.createElement('i');
        const ang = -Math.PI * (0.15 + Math.random() * 0.7);
        const dist = 42 + Math.random() * 68;
        sp.style.setProperty('--dx', `${(Math.cos(ang) * dist).toFixed(1)}px`);
        sp.style.setProperty('--dy', `${(Math.sin(ang) * dist).toFixed(1)}px`);
        sp.style.setProperty('--sc', colors[i % colors.length]);
        sp.style.setProperty('--sd', `${(i * 18)}ms`);
        sparksBox.append(sp);
        sp.addEventListener('animationend', () => sp.remove(), { once: true });
      }
    };

    const setChestOpen = (open, { sparks = true } = {}) => {
      lootZone.classList.toggle('is-open', open);
      chestBtn?.setAttribute('aria-expanded', String(open));
      if (chestPanel) chestPanel.hidden = !open;
      if (open && sparks) burstSparks();
    };

    // Keep loot chest layout pre-expanded so scrolling into Prizes triggers zero mid-scroll reflow.
    setChestOpen(true, { sparks: false });

    const autoIo = new IntersectionObserver(entries => {
      if (!entries[0]?.isIntersecting) return;
      autoIo.disconnect();
      if (!userToggled) burstSparks();
    }, { threshold: 0.35 });
    autoIo.observe(lootZone);

    const selectSlot = (idx, { sound = true } = {}) => {
      const btn = slotBtns[idx];
      if (!btn) return;
      slotBtns.forEach((b, i) => {
        const on = i === idx;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
      });
      if (tipBox) {
        if (btn.id) tipBox.setAttribute('aria-labelledby', btn.id);
        tipBox.style.setProperty('--tone', btn.dataset.tone || '#b388ff');
        if (tipName) setText(tipName, btn.dataset.name || '');
        if (tipRarity) setText(tipRarity, btn.dataset.rarity || '');
        if (tipStat) setText(tipStat, btn.dataset.stat || '');
        if (tipDesc) setText(tipDesc, btn.dataset.desc || '');
        tipBox.classList.remove('is-pop');
        void tipBox.offsetWidth;
        tipBox.classList.add('is-pop');
      }
      if (!lootZone.classList.contains('is-open')) setChestOpen(true);
      if (sound) playChime('slot');
    };

    const toggleChest = () => {
      userToggled = true;
      const next = !lootZone.classList.contains('is-open');
      setChestOpen(next);
      playChime(next ? 'open' : 'slot');
    };

    chestBtn?.addEventListener('click', toggleChest);
    slotBtns.forEach((b, i) => {
      b.addEventListener('click', () => { userToggled = true; selectSlot(i); });
      b.addEventListener('keydown', e => {
        if (!/Arrow(Left|Right)/.test(e.key)) return;
        e.preventDefault();
        const n = (i + (e.key === 'ArrowRight' ? 1 : slotBtns.length - 1)) % slotBtns.length;
        userToggled = true;
        slotBtns[n].focus();
        selectSlot(n);
      });
    });
    lootZone.addEventListener('keydown', e => {
      const maxKey = String(Math.min(9, slotBtns.length));
      if (e.key >= '1' && e.key <= maxKey) {
        const idx = Number(e.key) - 1;
        if (slotBtns[idx]) { e.preventDefault(); userToggled = true; slotBtns[idx].focus(); selectSlot(idx); }
      }
    });
  }
}

// ---------- Team: film strip that drifts, speeds up with scrolling, and drags ----------
function crew(root) {
  const sec = $('.pv-crew', root);
  if (sec) {
    initCrewFx(sec);
    const media = $('.pv-crew-media', sec);
    if (!reduced && media) {
      track(sec, p => media.style.setProperty('--crew-p', p.toFixed(4)), { viewport: true });
    }
  }
  const strip = $('.pv-film-strip', root), trackEl = $('.pv-film-track', root);
  if (!strip) return;
  for (const c of $$('canvas[data-face]', strip)) {
    portrait(c, c.dataset.face);
    const img = new Image(); // no width/height attributes: the card's CSS sizes it
    img.alt = ''; img.decoding = 'async'; img.src = c.toDataURL();
    c.replaceWith(img); // an image needs no layer of its own; a canvas does
  }
  let x = 0, drag = null, vx = 0, skew = 0, visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(strip);
  const trackW = widthOf(trackEl);
  const third = () => trackW() / 3;
  // Cards curve round like a rolling drum: each turns and recedes by its
  // distance from the middle of the strip (positions cached, no layout reads).
  const cards = $$('.pv-player', trackEl);
  let offs = [], half = 1;
  const clampedCard = cards.map(() => false);
  const cache = () => { offs = cards.map(c => c.offsetLeft + c.offsetWidth / 2); half = strip.clientWidth / 2; };
  cache();
  addEventListener('resize', cache);
  addEventListener('load', cache);
  const curve = () => {
    if (reduced || state.vw <= 760) {
      if (clampedCard.some(Boolean)) {
        for (let i = 0; i < cards.length; i++) { cards[i].style.transform = ''; clampedCard[i] = false; }
      }
      return;
    }
    for (let i = 0; i < cards.length; i++) {
      const rawD = (x + offs[i] - half) / half;
      const d = clamp(rawD, -1.4, 1.4);
      const isEdge = Math.abs(rawD) >= 1.4;
      if (isEdge && clampedCard[i]) continue;
      clampedCard[i] = isEdge;
      cards[i].style.transform = `perspective(1100px) translateZ(${(-Math.abs(d) * 70).toFixed(1)}px) rotateY(${(-d * 26).toFixed(2)}deg)`;
    }
  };
  onFrame(dt => {
    if (!visible || document.hidden) return false;
    const boost = clamp(state.vy / 1800, -2.5, 2.5);
    if (!drag) {
      vx += ((reduced ? 0 : -38 - Math.abs(boost) * 260) - vx) * Math.min(1, dt * 4);
      x += vx * dt;
    }
    const w = third();
    if (w > 0) { while (x <= -w) x += w; while (x > 0) x -= w; }
    skew += ((reduced ? 0 : -boost * 6) - skew) * Math.min(1, dt * 6);
    trackEl.style.transform = `translate3d(${x}px,0,0) skewX(${skew.toFixed(2)}deg)`;
    curve();
    signals.railV = drag ? 0 : vx;
    return true;
  });
  strip.addEventListener('pointerdown', e => {
    drag = { x0: e.clientX, start: x, t: performance.now() };
    strip.setPointerCapture(e.pointerId);
    strip.classList.add('is-drag');
  });
  strip.addEventListener('pointermove', e => { if (drag) x = drag.start + (e.clientX - drag.x0); });
  const end = () => { if (!drag) return; drag = null; strip.classList.remove('is-drag'); };
  strip.addEventListener('pointerup', end);
  strip.addEventListener('pointercancel', end);
}

// ---------- Past events: vertical scroll drives a horizontal rail (wide screens) ----------
function past(root) {
  const sec = $('.pv-past', root);
  if (!sec) return;
  const rail = $('.pv-past-rail', sec), list = $('.pv-past-track', sec), count = $('.pv-past-count b', sec);
  const cards = $$('.pv-event', sec);
  const pips = $$('.pv-past-pips i', sec);
  const ledge = $('.pv-ledge', sec), runSlot = $('.pv-slot-past', sec);
  let dist = 0, lastX = 0, tx = 0, railX = 0, listLeft = 0, activeIdx = -1;
  // Card centres along the rail, measured on resize.
  let centres = [];
  const shown = cards.map(() => NaN);
  const arts = cards.map(c => ({
    sky: $('.pv-bldg-sky', c),
    num: $('.pv-bldg-num', c),
    sign: $('.pv-bldg-sign', c),
  }));
  const syncActive = idx => {
    if (idx === activeIdx) return;
    activeIdx = idx;
    const n = String(idx + 1).padStart(2, '0');
    if (count) setText(count, n);
    cards.forEach((c, i) => c.classList.toggle('is-active', i === idx));
    pips.forEach((pip, i) => pip.classList.toggle('is-active', i === idx));
  };
  const unturn = () => cards.forEach((c, i) => {
    shown[i] = NaN; c.style.transform = '';
    if (arts[i].sky) arts[i].sky.style.translate = '';
    if (arts[i].num) arts[i].num.style.translate = '';
    if (arts[i].sign) arts[i].sign.style.translate = '';
  });
  // The runner on the ledge gets the room between the cards and the ledge.
  const fit = () => {
    const room = ledge.getBoundingClientRect().top - rail.getBoundingClientRect().bottom - 12;
    const cap = state.vw < 760 ? 114 : 158;
    runSlot?.style.setProperty('--run-h', `${Math.round(clamp(room, 72, cap))}px`);
  };
  let railOn = false;
  new IntersectionObserver(([e]) => { railOn = e.isIntersecting; }).observe(sec);
  const size = () => {
    fit();
    if (flat() || reduced) { sec.style.height = ''; list.style.transform = ''; dist = 0; unturn(); syncActive(0); return; }
    dist = Math.max(0, list.scrollWidth - rail.clientWidth);
    sec.style.height = `${state.vh + dist * 1.15}px`;
    const lr = list.getBoundingClientRect();
    listLeft = lr.left - tx;
    centres = cards.map(c => { const r = c.getBoundingClientRect(); return r.left - lr.left + r.width / 2; });
    measure();
  };
  addEventListener('resize', size);
  addEventListener('load', size);
  setTimeout(size, 0);
  track(sec, p => {
    if (!dist) return;
    tx = -dist * p;
    list.style.transform = `translate3d(${tx.toFixed(1)}px,0,0)`;
    if (state.vw <= 760) {
      if (!Number.isNaN(shown[0])) unturn();
    } else {
      // Where each card is on screen, from the cached centres (no layout reads).
      cards.forEach((c, i) => {
        const mid = (listLeft + tx + (centres[i] || 0)) / state.vw - 0.5;
        if (Number.isNaN(shown[i]) || Math.abs(mid - shown[i]) > 0.002) {
          shown[i] = mid;
          // The village plot turns towards the middle; its roofline/num/plaque move at distinct depths.
          c.style.transform = `perspective(1100px) rotateY(${(mid * -8).toFixed(2)}deg) rotateX(var(--rx, 0deg))`;
          if (arts[i].sky) arts[i].sky.style.translate = `${(mid * -26).toFixed(1)}px 0`;
          if (arts[i].num) arts[i].num.style.translate = `${(mid * 36).toFixed(1)}px 0`;
          if (arts[i].sign) arts[i].sign.style.translate = `${(mid * 10).toFixed(1)}px 0`;
        }
      });
    }
    // Text only when it changes: each new text node is a style and layout change.
    syncActive(Math.min(cards.length - 1, Math.max(0, Math.round(p * (cards.length - 1)))));
  });
  // Phones scroll the rail natively; its offset is read before any writes.
  onRead(() => { if (!dist) railX = -rail.scrollLeft; });
  onFrame(dt => {
    if (!railOn && Math.abs(signals.railV) < 1) return false;
    const x = dist ? tx : railX;
    const v = (x - lastX) / Math.max(dt, 0.001);
    lastX = x;
    signals.railV += (v - signals.railV) * Math.min(1, dt * 8);
    return railOn && Math.abs(signals.railV) >= 0.5;
  });
  rail.addEventListener('scroll', () => {
    const i = Math.round(rail.scrollLeft / Math.max(1, rail.scrollWidth - rail.clientWidth) * (cards.length - 1));
    syncActive(Math.min(cards.length - 1, Math.max(0, i)));
  }, { passive: true });
}

// ---------- Tracks: cards fan out of a stack, then flip face up ----------
function quests(root) {
  const sec = $('.pv-quests', root);
  if (!sec) return;
  const cards = $$('.pv-quest', sec);
  const dots = $$('.pv-quest-dots i', sec);
  const n = cards.length;
  // Media queries are evaluated on resize, not on every frame of the scroll.
  let wideNow = wide(), flatNow = flat();
  addEventListener('resize', () => { wideNow = wide(); flatNow = flat(); });
  const lay = p => {
    signals.questP = p;
    const isWide = wideNow && !reduced;
    // Phones and tablets: a deck. Scrolling deals the cards: the top one turns
    // face up, then is thrown off to the left and the next rises from the stack.
    const isDeck = !isWide && !reduced && !flatNow;
    sec.classList.toggle('is-fan', isWide);
    sec.classList.toggle('is-deck', isDeck);
    if (isDeck) {
      // The first card turns over as the stage pins; the last one stays up at the end.
      const f = Math.min(n - 1, p * (n - 0.1) - 0.6);
      cards.forEach((c, i) => {
        const rel = i - f;
        let x = 0, y = 0, r = 0, s = 1, o = 1;
        if (rel < 0) {
          const k = Math.min(1, -rel);
          x = -k * 118; y = -k * 30; r = -k * 18; o = 1 - k * k;
        } else {
          y = Math.min(rel, 3) * 14; s = 1 - Math.min(rel, 3) * 0.055; r = (i % 2 ? 1 : -1) * Math.min(rel, 3) * 2.2;
        }
        c.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}vw), ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
        c.style.opacity = o.toFixed(3);
        c.style.zIndex = String(100 - i);
        c.classList.toggle('is-flipped', rel < 0.55);
      });
      const cur = Math.min(n - 1, Math.max(0, Math.round(f)));
      dots.forEach((d, i) => d.classList.toggle('on', i === cur));
      return;
    }
    cards.forEach((c, i) => {
      c.style.opacity = ''; c.style.zIndex = '';
      if (!isWide) { c.style.transform = ''; c.classList.toggle('is-flipped', true); return; }
      const spread = smooth(0.05, 0.5, p);
      const o = i - (n - 1) / 2;
      const gap = Math.min(300, (state.vw - 160) / n);
      const x = o * gap * spread;
      const rot = (1 - spread) * (o * 6) + spread * o * 2;
      const y = (1 - spread) * (Math.abs(o) * -6) + spread * Math.abs(o) * 14;
      c.style.transform = `translate3d(calc(-50% + ${x}px), ${y}px, 0) rotate(${rot}deg)`;
      c.classList.toggle('is-flipped', p > 0.45 + i * 0.09);
    });
  };
  track(sec, lay);
  addEventListener('resize', () => lay(signals.questP));
}

// ---------- Contact: tabs, scroll parallax & live Nether Portal FX ----------
function contact(root) {
  const sec = $('.pv-contact', root);
  if (sec) {
    initContactFx(sec);
    // On the two backdrop layers that use it, not the section (see awards()).
    const layers = $$('.pv-contact-media, .pv-contact-portal-glow', sec);
    if (!reduced && layers.length) {
      track(sec, p => {
        const v = p.toFixed(4);
        for (const el of layers) el.style.setProperty('--contact-p', v);
      }, { viewport: true });
    }
  }
  const tabs = $$('.pv-tabs [role=tab]', root), ink = $('.pv-tabs-ink', root);
  if (!tabs.length) return;
  const select = t => {
    for (const x of tabs) {
      const on = x === t;
      x.setAttribute('aria-selected', String(on));
      x.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(x.getAttribute('aria-controls'));
      panel.hidden = !on;
      if (on) panel.classList.remove('in'), void panel.offsetWidth, panel.classList.add('in');
    }
    ink.style.transform = `translateX(${t.offsetLeft}px)`;
    ink.style.width = `${t.offsetWidth}px`;
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', e => {
      if (!/Arrow(Left|Right)/.test(e.key)) return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      n.focus(); select(n);
    });
  });
  requestAnimationFrame(() => select(tabs[0]));
  // "Become a partner" opens the message form; "Pick this track" activates Register and fills Track.
  document.addEventListener("click", e => {
    if (e.target.closest("[data-msg]") && tabs[1]) select(tabs[1]);
    const pick = !e.metaKey && !e.ctrlKey && e.target.closest("[data-track]");
    if (!pick) return;
    if (tabs[0] && tabs[0].getAttribute('aria-selected') !== 'true') select(tabs[0]);
    const trackSelect = $('#Track', root) || document.getElementById('Track');
    const target = pick.dataset.track.trim().toLowerCase();
    const match = trackSelect && [...trackSelect.options].find(o => o.textContent.trim().toLowerCase() === target);
    if (match) {
      trackSelect.value = match.value;
      trackSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  addEventListener('resize', () => select(tabs.find(t => t.getAttribute('aria-selected') === 'true')));
}

// ---------- The void (Three.js End Dimension & End Portal stage) ----------
function voidFooter(root, { skin = 'assets/me.png' } = {}) {
  const sec = $('.pv-void', root);
  if (!sec) return Promise.resolve();
  const over = $('.pv-void-over', sec);
  let endScene = null, want = false, shown = false, pendingP = 0, lastActive = null;

  // Preload & compile the End Dimension scene upfront during the loading screen
  // so 1st-visit scrolling to the footer never stalls on WebGL shader compiles.
  // IntersectionObserver in EndDimensionScene keeps its draw loop paused off-screen.
  let resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const doneReady = () => { signals.endReady = true; resolveReady(); };

  let building = false;
  const build = async () => {
    if (building) return;
    building = true;
    try {
      const { initEndDimensionScene } = await import('./end/EndDimensionScene.js');
      endScene = initEndDimensionScene(sec, { skinUrl: skin, onReady: doneReady });
      if (endScene) {
        endScene.setProgress(pendingP);
        const active = signals.portalHanded || reduced;
        lastActive = active;
        endScene.setPortalActive(active);
        signals.setPortalActive = a => {
          const next = Boolean(a) || reduced;
          if (next === lastActive) return;
          lastActive = next;
          endScene.setPortalActive(next);
        };
        (window.__pv ??= {}).endScene = endScene;
      } else {
        doneReady();
      }
    } catch (err) {
      doneReady();
      console.warn('End Dimension unavailable:', err);
    }
  };
  build();

  const syncShow = () => {
    const active = signals.portalHanded || reduced;
    if (active !== lastActive && endScene) {
      lastActive = active;
      endScene.setPortalActive(active);
    }
    const show = want && (reduced || !signals.runnerIn);
    if (show !== shown) { shown = show; over?.classList.toggle('is-done', show); }
  };

  onFrame(() => {
    syncShow();
    return false;
  });

  const voidPin = $('.pv-void-pin', sec);
  if (voidPin && typeof IntersectionObserver !== 'undefined') {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) {
        signals.voidP = 0;
        signals.voidRaw = 0;
        pendingP = 0;
        want = reduced;
        endScene?.setProgress(0);
        syncShow();
      }
    }, { rootMargin: '120% 0px' }).observe(voidPin);
  }

  track(voidPin, (p, raw) => {
    signals.voidP = p;
    signals.voidRaw = raw;
    pendingP = p;
    endScene?.setProgress(p);
    // Wait until the character has plummeted deep into the End Portal before emerging the headline.
    want = p > 0.44 || reduced;
    syncShow();
  });

  return ready;
}

// ---------- Community: scroll progress drives the village backdrop's parallax ----------
function legacy(root) {
  const sec = $('.pv-legacy', root);
  const media = sec && $('.pv-legacy-media', sec);
  if (sec && media && !reduced) {
    track(sec, p => media.style.setProperty('--legacy-p', p.toFixed(4)), { viewport: true });
  }
}

// ---------- Sponsors: cherry grove backdrop, falling petals & ticker ----------
function partners(root) {
  const sec = $('.pv-partners', root);
  if (sec) {
    const stopPetals = initCherryPetals(sec);
    onLite(() => stopPetals?.());
    const layers = $$('.pv-partners-media, .pv-partners-cherry-glow', sec);
    if (!reduced && layers.length) {
      track(sec, p => {
        const v = p.toFixed(4);
        for (const el of layers) el.style.setProperty('--partners-p', v);
      }, { viewport: true });
    }
  }
  for (const logo of $$('.pv-logo, .pv-logo-join', root)) {
    logo.addEventListener('animationend', e => {
      if (e.animationName !== 'pv-settle') return;
      logo.classList.add('in-done');
      logo.style.animation = 'none';
    });
  }
  // The ticker of partner names drifts left, faster while the page scrolls.
  const tick = $('.pv-ticker-track', root);
  if (!tick || reduced) return;
  let tx = 0, v = 40, visible = false;
  const tickW = widthOf(tick);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(tick);
  onFrame(dt => {
    if (!visible || document.hidden) return false;
    v += ((40 + Math.min(700, Math.abs(state.vy) * 0.6)) - v) * Math.min(1, dt * 4);
    tx -= v * dt;
    const w = tickW() / 4;
    if (w > 0 && -tx >= w) tx += w;
    tick.style.transform = `translate3d(${tx.toFixed(1)}px,0,0)`;
    return true;
  });
}

// ---------- Partner rows: drift in opposite directions, faster with scrolling ----------
function marquees(root) {
  if (reduced) return;
  for (const row of $$('.pv-marquee', root)) {
    const trackEl = $('.pv-marquee-track', row);
    const dir = +row.dataset.dir || -1;
    let x = dir > 0 ? -1 : 0, v = 34, visible = false, hover = false;
    const rowW = widthOf(trackEl);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(row);
    row.addEventListener('pointerenter', () => { hover = true; });
    row.addEventListener('pointerleave', () => { hover = false; });
    onFrame(dt => {
      if (!visible || document.hidden) return false;
      const w = rowW() / 3;
      if (x === -1) x = -w;
      v += (((hover ? 0 : 34) + Math.min(520, Math.abs(state.vy) * 0.45)) - v) * Math.min(1, dt * 6);
      x += dir * v * dt;
      if (w > 0) { while (x <= -w) x += w; while (x > 0) x -= w; }
      trackEl.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      return true;
    });
  }
}

// ---------- Headings drift a little slower than the page (depth) ----------
function drift(root) {
  if (reduced || !wide()) return;
  const heads = $$('.pv-head', root).filter(h => !h.closest('.pv-stage'));
  let tops = [];
  const cache = () => {
    for (const h of heads) h.style.translate = '';
    tops = heads.map(h => { const r = h.getBoundingClientRect(); return [r.top + scrollY, r.height]; });
  };
  cache();
  addEventListener('resize', cache);
  addEventListener('load', cache);
  setTimeout(cache, 1200);
  let lastY = NaN, lastTops = null;
  onFrame(() => {
    if (state.y === lastY && tops === lastTops) return;
    lastY = state.y; lastTops = tops;
    for (let i = 0; i < heads.length; i++) {
      const [top, h] = tops[i] || [0, 0];
      const c = top - state.y + h / 2 - state.vh / 2;
      if (Math.abs(c) > state.vh * 1.2) continue;
      heads[i].style.translate = `0 ${clamp(c * -0.09, -70, 70).toFixed(1)}px`;
    }
  });
}

// Looping decorations pause while their section is off screen (.pv-off in pv.css).
function pauseOffscreen(root) {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      e.target.classList.toggle('pv-off', !e.isIntersecting);
      if (e.isIntersecting) e.target.classList.add('pv-near');
    }
  }, { rootMargin: '60% 0px' });
  for (const el of root.querySelectorAll('[data-sect]')) io.observe(el);
}

export function initSections(root, opts = {}) {
  pauseOffscreen(root);
  bar(root); timeline(root); partners(root); awards(root); crew(root); past(root); legacy(root); marquees(root); quests(root); contact(root);
  const voidReady = voidFooter(root, opts);
  drift(root);
  return { ready: voidReady };
}
