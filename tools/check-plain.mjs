// The page view stays behind the loading screen until all modules, artwork,
// and assets finish loading end-to-end, then opens with full responsiveness.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = new URL(process.argv[2]);
url.searchParams.delete('3d');
url.searchParams.delete('plain');
const gpu = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let browser;
try { browser = await chromium.launch({ channel: 'chrome', args: gpu }); }
catch { browser = await chromium.launch({ args: gpu }); }
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, isMobile: width < 500, hasTouch: width < 500 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const requests = [];
    page.on('request', request => requests.push(new URL(request.url()).pathname));
    let releaseModules, releaseArt;
    const modules = new Promise(resolve => { releaseModules = resolve; });
    const art = new Promise(resolve => { releaseArt = resolve; });
    await page.route('**/site/page.js', async route => {
      await modules;
      await route.continue();
    });
    await page.route(/\/assets\/hero-(bg|mobile|title)\.webp$/, async route => {
      await art;
      await route.continue();
    });
    try {
      const entry = new URL(url);
      if (width < 500) entry.searchParams.set('plain', '');
      await page.goto(entry.href, { waitUntil: 'domcontentloaded' });
      assert.equal(new URL(page.url()).searchParams.has('plain'), false);
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('pv-loading')), true);
      assert.equal(await page.locator('#loading').isVisible(), true);
      assert.equal(await page.locator('.pv-hero').isVisible(), false);

      releaseModules();
      await page.waitForSelector('.pv-count .pv-unit, .pv-count .pv-live', { state: 'attached', timeout: 5000 });
      // Still gated on loading screen while hero artwork is in flight.
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('pv-loading')), true);
      assert.equal(await page.locator('#loading').isVisible(), true);
    } finally {
      releaseModules();
      releaseArt();
    }
    await page.waitForFunction(() => !document.documentElement.classList.contains('pv-loading'), { timeout: 20000 });
    await page.waitForSelector('.pv-wordmark.has-art');
    await page.waitForFunction(() => window.__pv?.mascot);
    await page.waitForFunction(() => window.__pv?.endScene);
    assert.ok(requests.some(path => path.includes('/pv/end/')), 'End Dimension scene preloaded during loading screen');
    await page.waitForSelector('.pv-progress.is-loaded', { state: 'attached' });
    assert.equal(await page.locator('.pv-progress').evaluate(el => el.style.getPropertyValue('--loaded')), '1');

    const hero = page.locator('.pv-hero');
    await hero.locator('[data-3d]').click({ trial: true, timeout: 5000 });
    await hero.locator('.pv-devfolio-fallback').click({ trial: true, timeout: 5000 });
    assert.equal(await hero.getByRole('heading', { name: 'PeakHacks' }).isVisible(), true);
    const variant = width < 500 ? 'mobile' : 'bg';
    for (const asset of [
      `awards-${variant}.webp`, `crew-${variant}.webp`, `echoes-${variant}.webp`,
      'cherry-grove.webp', 'legacy-bg.webp', 'tracks-autumn-bg.jpg',
      'timeline-bg.webp', 'contact-nether-bg.jpg', 'end-nebula-bg.jpg', 'me.png',
    ]) {
      assert.ok(requests.includes('/assets/' + asset), `Missing preload for ${asset}`);
    }
    const domAudit = await page.evaluate(() => {
      const vw = innerWidth;
      const badImgs = [...document.querySelectorAll('#pv img[src]')].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.getAttribute('src'));
      const badSects = [...document.querySelectorAll('[data-sect]')].filter(s => s.scrollWidth > vw + 1).map(s => `${s.id}:${s.scrollWidth}`);
      return { docOverflow: document.documentElement.scrollWidth > vw + 1, badImgs, badSects };
    });
    assert.equal(domAudit.docOverflow, false);
    assert.deepEqual(domAudit.badImgs, []);
    assert.deepEqual(domAudit.badSects, []);

    await page.locator('.pv-bar .pv-btn[data-to=contact]').click({ timeout: 5000 });
    await page.locator('#pvTabMsg').click();
    await page.locator('#pvPanelMsg textarea').waitFor();
    await page.locator('.pv-faq summary').first().click();
    assert.equal(await page.locator('.pv-faq details').first().getAttribute('open'), '');

    await page.locator('.pv-tl-item').first().evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.waitForSelector('.pv-tl-item.is-active');
    await page.waitForFunction(() => window.__pv.mascot.state().visible);
    assert.equal(await page.locator(width < 500 ? '#quests.is-deck' : '#quests.is-fan').count(), 1);
    assert.deepEqual(errors, []);
    console.log(`PASS plain view at ${width}px: end-to-end loading gate, responsive sections, runner, timeline, tracks and forms`);
    await page.close();
  }

  const fallback = await browser.newPage({ reducedMotion: 'reduce' });
  await fallback.route('**/site/page.js', route => route.abort());
  await fallback.route('**/assets/hero-title.webp', route => route.abort());
  await fallback.goto(url.href, { waitUntil: 'domcontentloaded' });
  await fallback.locator('body.pv-fallback #welcome').waitFor();
  await fallback.locator('#register .pv-devfolio-fallback').click({ trial: true });
  assert.equal(await fallback.locator('.pv-letters path').first().evaluate(el => getComputedStyle(el).opacity), '1');
  console.log('PASS landing links, lettering and event details after module and image failures');
  await fallback.close();
} finally {
  await browser.close();
}
