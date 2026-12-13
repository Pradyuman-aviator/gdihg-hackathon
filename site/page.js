// Page view (?plain, the default landing page, or when the 3D world can't
// start). site/pv/ builds a separate single-page site from the cards in
// #pages; the 3D view's markup is left as it is. See site/pv/build.js.
import { config } from '@engine/config.js';
import { build } from './pv/build.js';
import { split, reveal, tilt, magnetic, glow, ripple } from './pv/fx.js';
import { initHero } from './pv/hero.js';
import { initSections } from './pv/sections.js';
import { initEmbers } from './pv/embers.js';
import { measure, kick, reduced, whenQuiet } from './pv/scroll.js';
import { initRegistration } from './register.js';

export function initPageView() {
  initRegistration();
  if (document.getElementById('pvBar')) return;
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
  initHero(root);
  initSections(root, { skin: config.skin });
  initEmbers(root);
  measure(); kick();
  // Section positions are measured once and reused while scrolling. Re-measure
  // when the page view changes height (web fonts arriving, images, the past-events
  // rail sizing itself) and once the fonts are in: <html> keeps a fixed height,
  // so a watcher on it alone never fires. The resize event also refreshes the
  // modules that cache sizes.
  new ResizeObserver(() => { measure(); kick(); }).observe(root);
  document.fonts?.ready.then(() => dispatchEvent(new Event('resize')));

  // Preload after the first paint. Neither the page nor its links wait for
  // Three.js, fonts or the lower sections' artwork.
  const firstPaint = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const skins = firstPaint.then(async () => {
    const { preloadSkin } = await import('@engine/world/avatar.js');
    const urls = new Set([config.skin, 'assets/me.png'].filter(Boolean));
    await Promise.all([...urls].map(preloadSkin));
  }).catch(err => console.warn('Page view skin:', err));
  firstPaint.then(() => preloadPageAssets(root, skins));

  if (reduced) return;
  // On short hero layouts the first character is already on screen. Give the
  // title and buttons their entrance before starting the runner's GPU work.
  const introEnd = performance.now() + 800;
  // Use the cached skin on frame one, but allow the avatar's built-in
  // fallback when the skin request stalls.
  const startRunner = () => Promise.all([
    import('./pv/mascot.js'),
    Promise.race([skins, new Promise(resolve => setTimeout(resolve, 1500))]),
  ])
    .then(([m]) => m.initMascot(root, { skin: config.skin }))
    .then(api => { (window.__pv ??= {}).mascot = api; })
    .catch(err => console.warn('Page view runner:', err));

  // Start the runner at the first pause after the intro, while the visitor
  // reads the hero: creating its WebGL context and linking its shaders blocks
  // the page for up to a second, and on the first scroll that froze the page
  // mid-scroll. A station coming into view still starts it if there is no pause.
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    cancelQuiet();
    nearStage.disconnect();
    startRunner();
  };
  const cancelQuiet = whenQuiet(start, { after: introEnd });
  // Observe stations beyond Hero, triggering runner start once scrolled deep past hero.
  const nearStage = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    if (scrollY === 0) setTimeout(start, Math.max(0, introEnd - performance.now()));
    else whenQuiet(start, { after: introEnd, quiet: 180 });
  }, { rootMargin: '64px 0px' });
  root.querySelectorAll('[data-slot]').forEach(slot => nearStage.observe(slot));
}

// Preload one responsive variant per section plus lazy logos/backdrops.
async function preloadPageAssets(root, skins) {
  const heroMobile = matchMedia('(max-aspect-ratio: 4/5)').matches;
  const sectMobile = matchMedia('(max-aspect-ratio: 4/5), (max-width: 760px)').matches;
  const backgrounds = [
    `assets/hero-${heroMobile ? 'mobile' : 'bg'}.webp`,
    'assets/timeline-bg.webp',
    `assets/awards-${sectMobile ? 'mobile' : 'bg'}.webp`,
    `assets/echoes-${sectMobile ? 'mobile' : 'bg'}.webp`,
    'assets/tracks-autumn-bg.jpg',
    'assets/end-nebula-bg.jpg',
    'assets/cursor/sword.png',
  ];
  const images = new Map();
  const extraUrls = new Set(backgrounds);
  for (const img of root.querySelectorAll('img[src]')) {
    const raw = img.getAttribute('src');
    if (!raw) continue;
    const url = new URL(raw, document.baseURI).href;
    if (img.loading === 'lazy') {
      extraUrls.add(raw);
    } else {
      images.set(url, img);
    }
  }
  for (const src of extraUrls) {
    const url = new URL(src, document.baseURI).href;
    if (images.has(url)) continue;
    const img = new Image();
    img.fetchPriority = 'low';
    img.src = url;
    images.set(url, img);
  }

  const waitImg = img => new Promise(resolve => {
    const finish = () => (img.decode ? img.decode().catch(() => {}).then(resolve) : resolve());
    if (img.complete) return finish();
    img.addEventListener('load', finish, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });

  const bar = root.querySelector('.pv-progress');
  const assets = [skins, document.fonts.ready, ...Array.from(images.values(), waitImg)];
  let done = 0;
  const bump = () => bar.style.setProperty('--loaded', String(++done / assets.length));
  // A missing image or slow font must not leave the progress indicator up.
  const timeout = setTimeout(() => bar.classList.add('is-loaded'), 15000);
  await Promise.all(assets.map(asset => asset.then(bump, bump)));
  clearTimeout(timeout);
  bar.classList.add('is-loaded');
  measure(); kick();
}
