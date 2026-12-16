// Page view (?plain, the default landing page, or when the 3D world can't
// start). site/pv/ builds a separate single-page site from the cards in
// #pages; the 3D view's markup is left as it is. See site/pv/build.js.
import { config } from '@engine/config.js';
import { build } from './pv/build.js';
import { split, reveal, tilt, magnetic, glow, ripple } from './pv/fx.js';
import { initHero } from './pv/hero.js';
import { initSections } from './pv/sections.js';
import { initEmbers } from './pv/embers.js';
import { measure, kick, reduced, resetGovernor } from './pv/scroll.js';
import { initRegistration } from './register.js';

function setLoader(fraction, label) {
  const loader = document.getElementById('loading');
  if (!loader) return;
  const pct = Math.max(5, Math.min(100, Math.round(fraction * 100)));
  const fill = loader.querySelector('.bar i');
  const pctEl = loader.querySelector('.loading-pct');
  const lblEl = loader.querySelector('.loading-label');
  if (fill) fill.style.width = `${pct}%`;
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (lblEl && label) lblEl.textContent = label;
}

async function finishLoader() {
  const loader = document.getElementById('loading');
  setLoader(1, 'Opening PeakHacks…');
  measure();
  kick();
  dispatchEvent(new Event('resize'));
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  resetGovernor(1800);
  if (loader) loader.classList.add('done');
  document.documentElement.classList.remove('pv-loading');
  if (loader) setTimeout(() => loader.remove(), 380);
}

export async function initPageView() {
  initRegistration();
  if (document.getElementById('pvBar')) {
    await finishLoader();
    return;
  }
  setLoader(0.16, 'Building sections…');
  const { root } = build({ mail: config.mailbox?.email || '' });
  document.body.classList.add('pv-on');
  // pv.css styles <html> by this class; html:has(body.pv-on) made every DOM
  // change (even a counter's text) re-check the root's style.
  document.documentElement.classList.add('pv-page');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#08111b');
  split(root);
  reveal(root);
  tilt(root);
  magnetic(root);
  glow(root);
  ripple(root);
  const heroRes = initHero(root);
  const sectionsRes = initSections(root, { skin: config.skin });
  initEmbers(root);
  measure(); kick();
  // Section positions are measured once and reused while scrolling. Re-measure
  // when the page view changes height (web fonts arriving, images, the past-events
  // rail sizing itself) and once the fonts are in: <html> keeps a fixed height,
  // so a watcher on it alone never fires. The resize event also refreshes the
  // modules that cache sizes.
  new ResizeObserver(() => { measure(); kick(); }).observe(root);

  setLoader(0.24, 'Loading artwork & skins…');

  const skins = import('@engine/world/avatar.js')
    .then(async ({ preloadSkin }) => {
      const urls = new Set([config.skin, 'assets/me.png'].filter(Boolean));
      await Promise.all([...urls].map(preloadSkin));
    })
    .catch(err => console.warn('Page view skin:', err));

  const runner = reduced
    ? Promise.resolve(null)
    : Promise.all([
        import('./pv/mascot.js'),
        Promise.race([skins, new Promise(resolve => setTimeout(resolve, 4000))]),
      ])
        .then(async ([m]) => {
          const api = await m.initMascot(root, { skin: config.skin });
          (window.__pv ??= {}).mascot = api;
          if (api?.ready) await Promise.race([api.ready, new Promise(resolve => setTimeout(resolve, 10000))]);
          return api;
        })
        .catch(err => console.warn('Page view runner:', err));

  const warmup = Promise.all([
    heroRes?.ready,
    sectionsRes?.ready ? Promise.race([sectionsRes.ready, new Promise(resolve => setTimeout(resolve, 12000))]) : null,
  ]).catch(err => console.warn('Page view scene warmup:', err));

  await preloadPageAssets(root, skins, runner, warmup);
  await finishLoader();
}

// Preload and decode every visual asset, font, skin, and 3D scene before opening the site.
async function preloadPageAssets(root, skins, runner, warmup) {
  const heroMobile = matchMedia('(max-aspect-ratio: 4/5)').matches;
  const sectMobile = matchMedia('(max-aspect-ratio: 4/5), (max-width: 760px)').matches;
  const backgrounds = [
    `assets/hero-${heroMobile ? 'mobile' : 'bg'}.webp`,
    'assets/hero-title.webp',
    ...(reduced ? [] : [
      `assets/hero-aurora${heroMobile ? '-mobile' : ''}-sky.webp`,
      `assets/hero-aurora${heroMobile ? '-mobile' : ''}.webp`,
    ]),
    'assets/timeline-bg.webp',
    'assets/ui/deepslate-bricks.webp',
    'assets/ui/crew-wither.webp',
    'assets/cherry-grove.webp',
    `assets/awards-${sectMobile ? 'mobile' : 'bg'}.webp`,
    `assets/crew-${sectMobile ? 'mobile' : 'bg'}.webp`,
    `assets/echoes-${sectMobile ? 'mobile' : 'bg'}.webp`,
    'assets/legacy-bg.webp',
    'assets/tracks-autumn-bg.jpg',
    'assets/contact-nether-bg.jpg',
    'assets/end-nebula-bg.jpg',
    'assets/cursor/sword.png',
  ];
  const images = new Map();
  const extraUrls = new Set(backgrounds);
  for (const img of root.querySelectorAll('img[src]')) {
    const raw = img.getAttribute('src');
    if (!raw) continue;
    // Switch lazy images to eager so every crest, sponsor logo, and team photo decodes before site reveal.
    if (img.loading === 'lazy') img.loading = 'eager';
    const url = new URL(raw, document.baseURI).href;
    if (!images.has(url)) images.set(url, img);
  }
  for (const src of extraUrls) {
    const url = new URL(src, document.baseURI).href;
    if (images.has(url)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    images.set(url, img);
  }

  const waitImg = img => new Promise(resolve => {
    const finish = () => (img.decode ? img.decode().catch(() => {}).then(resolve) : resolve());
    if (img.complete && img.naturalWidth > 0) return finish();
    if (img.complete) return resolve();
    img.addEventListener('load', finish, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });

  // External Google Fonts must never soft-lock offline visitors indefinitely.
  const fonts = document.fonts?.ready
    ? Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 6000))])
    : Promise.resolve();

  const bar = root.querySelector('.pv-progress');
  const assets = [skins, runner, warmup, fonts, ...Array.from(images.values(), waitImg)];
  let done = 0;
  const bump = () => {
    done++;
    const f = done / assets.length;
    bar?.style.setProperty('--loaded', String(f));
    const status = done < assets.length * 0.65
      ? 'Loading artwork & logos…'
      : done < assets.length - 1
        ? 'Warming 3D scenes & shaders…'
        : 'Finalizing experience…';
    setLoader(0.24 + f * 0.72, status);
  };
  await Promise.all(assets.map(asset => Promise.resolve(asset).then(bump, bump)));
  bar?.classList.add('is-loaded');
}
