// Builds the page view (#pv) from the <article data-station> cards and data.js.
// The cards stay in #pages for the 3D view; the forms, FAQ items and the
// mailbox form are moved into the page view, since #pages is hidden here.
import { TEAM, PAST, COMMUNITY, BACKERS, SECTIONS } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const txt = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const noEmoji = s => s.replace(/^[^\p{L}\p{N}]+/u, '').trim();
const pad = n => String(n).padStart(2, '0');

export function threeDHref() {
  const url = new URL(location.href);
  url.searchParams.delete('plain');
  url.searchParams.set('3d', '');
  url.hash = '';
  return url.pathname + url.search.replace(/=(?=&|$)/g, '');
}

function read() {
  const hero = $('#hero');
  const facts = $$('.hero-facts li', hero).map(li => {
    const b = txt(li.querySelector('b'));
    return { b, t: txt(li).slice(b.length).trim() };
  });

  let day = '';
  const schedule = $$('#schedule .schedule-item').map(item => {
    const lines = (item.querySelector('.schedule-time')?.innerText || txt(item.querySelector('.schedule-time'))).split(/\n|(?=\d{2}:\d{2})/).map(s => s.trim()).filter(Boolean);
    const time = lines.pop() || '';
    if (lines.length) day = lines.join(' ');
    return { day, time, title: txt(item.querySelector('strong')), text: txt(item.querySelector('.aside')) };
  });

  const prizes = $$('#prizes .prize-tier').map(p => {
    const amount = txt(p.querySelector('.prize-amount'));
    return {
      rank: ['gold', 'silver', 'bronze'].find(c => p.classList.contains(c)) || '',
      ore: p.dataset.ore || 'gold',
      rarity: p.dataset.rarity || 'RARE',
      category: p.dataset.category || '',
      value: Number(amount.replace(/[^\d]/g, '')) || 0,
      amount,
      title: noEmoji(txt(p.querySelector('h3'))),
      text: txt(p.querySelector('p')),
    };
  });
  const poolLead = txt($('#prizes > p strong')) || txt($('#prizes > p'));
  const poolNumMatch = poolLead.match(/[\d,]+/);
  const sumPrizes = prizes.reduce((sum, p) => sum + p.value, 0);
  const poolNum = poolNumMatch ? Number(poolNumMatch[0].replace(/,/g, '')) : 0;
  const poolTotal = Math.max(poolNum, sumPrizes);
  const poolShort = `₹${poolTotal.toLocaleString('en-IN')}${/\+|more/i.test(poolLead) ? '+' : ''}`;
  const pool = { total: poolTotal, short: poolShort, headline: txt($('#prizes > p strong')) };

  const swagBox = $('#prizes .swag-box');
  const swagLis = swagBox ? $$('li', swagBox).map(li => txt(li)).filter(Boolean) : [];
  const swagText = txt(swagBox?.querySelector('p'));
  const swagItems = swagLis.length
    ? swagLis
    : swagText
        .replace(/^.*?\b(?:receives?|gets?|includes?)\b\s*:?\s*/i, '')
        .replace(/\.+$/, '')
        .split(/\s*,\s*(?:and\s+)?|\s+and\s+/i)
        .map(s => s.replace(/^(?:a|an)\s+(?:limited-edition\s+)?/i, '').trim())
        .filter(Boolean);
  const swag = { title: txt(swagBox?.querySelector('h3')), text: swagText, items: swagItems };

  const sponsors = $$('#sponsors .listing').map(l => {
    const [tier, ...rest] = txt(l.querySelector('p')).split(/\s+—\s+/);
    return { name: txt(l.querySelector('h3')), tier, text: rest.join(' — '), href: l.querySelector('a')?.href || '' };
  });

  const tracks = $$('#tracks .track-card').map(c => ({
    tag: txt(c.querySelector('.track-tag')),
    color: c.querySelector('.track-tag')?.style.background || '#ff5a1f',
    title: txt(c.querySelector('h3')).replace(/^\d+\.\s*/, ''),
    text: txt(c.querySelector('p')),
  }));

  const roles = $$('#team .crew-role').map(r => ({ role: txt(r.querySelector('.crew-label')), name: txt(r.querySelector('h3')) }));
  const stats = $$('#welcome .hack-stat').map(s => ({ val: txt(s.querySelector('.val')), lbl: txt(s.querySelector('.lbl')) }));
  const welcome = $$('#welcome > p').map(p => txt(p));
  const venue = {
    place: txt($('#venue .venue-address strong')),
    address: txt($('#venue .venue-address p')).replace(txt($('#venue .venue-address strong')), '').trim(),
    map: $('#venue .venue-address a')?.href || '',
    travel: $$('#venue .travel-item').map(t => ({ title: noEmoji(txt(t.querySelector('h3'))), text: txt(t.querySelector('p')) })),
  };
  return {
    facts,
    schedule, prizes, pool, swag, sponsors, tracks, roles, stats, welcome, venue,
  };
}

const head = (n, label, title, sub = '', cls = '') => `
  <header class="pv-head ${cls}">
    <p class="pv-kicker" data-r="fade"><span>${pad(n)}</span><i></i><b data-scramble>${esc(label)}</b></p>
    <h2 class="pv-h" data-split>${esc(title)}</h2>
    ${sub ? `<p class="pv-sub" data-r="up">${esc(sub)}</p>` : ''}
  </header>`;

const slot = (name, pose, face = 'front', extra = '') =>
  `<div class="pv-slot pv-slot-${name}" data-slot="${name}" data-pose="${pose}" data-face="${face}" ${extra} aria-hidden="true"><i class="pv-slot-glow"></i></div>`;

function aboutHTML(c) {
  const [lead = '', body = ''] = c.welcome;
  const bits = [
    ['When', c.facts[0] ? `${c.facts[0].b}, ${c.facts[0].t}` : ''],
    ['Where', c.venue.place ? `${c.venue.place}, NIT Hamirpur` : ''],
    ['Teams', '2 to 4 builders'],
    ['Entry', 'Free, meals included'],
  ].filter(b => b[1]);
  return `
  <section class="pv-sec pv-about" id="about" data-sect="about">
    <div class="pv-wrap pv-about-grid">
      ${slot('about', 'wave', 'front', 'data-travel="run"')}
      <div class="pv-about-copy">
        ${head(1, 'About', 'Enter PeakHacks')}
        <p class="pv-lead" data-r="up">${esc(lead)}</p>
        <p class="pv-body" data-r="up">${esc(body)}</p>
        <dl class="pv-facts" data-stagger>${bits.map(([k, v]) => `<div data-r="up"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      </div>
    </div>
  </section>`;
}

// Line icons (24×24, stroked) chosen from an event's title.
const ICONS = [
  [/check-?in|breakfast|badge|welcome/i, '<path d="M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 8v10" stroke-dasharray="2 2"/>'],
  [/hacking|commence|coding|matching/i, '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>'],
  [/lunch|dinner|meal|food/i, '<path d="M7 3v8a2 2 0 0 0 2 2v8M7 3v5M11 3v5a2 2 0 0 1-2 2M17 21V3c-2 0-3 2-3 6s1 5 3 5"/>'],
  [/workshop/i, '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>'],
  [/midnight|games|energy/i, '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="m16 3 .7 1.6L18.3 5l-1.6.7L16 7.3l-.7-1.6L13.7 5l1.6-.4z"/>'],
  [/deadline|submission/i, '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>'],
  [/demo|judging|expo/i, '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8M8 9h5M8 12h8"/>'],
  [/closing|award|trophy/i, '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6l-1-3h-4z"/>'],
  [/ceremony|keynote|opening/i, '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'],
  [/farewell|departure/i, '<path d="M4 18h16M6 18a6 6 0 0 1 12 0M12 8V5M5.6 10.6 3.8 8.8M18.4 10.6l1.8-1.8"/>'],
];
const icon = title => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(ICONS.find(([re]) => re.test(title)) || [, '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'])[1]}</svg>`;
const DAY_NOTES = ['The run begins', 'The final stretch', 'One more turn'];

function timelineHTML(c) {
  let lastDay = '', n = 0, side = 0, k = 0;
  const items = c.schedule.map(s => {
    let out = '';
    if (s.day && s.day !== lastDay) {
      lastDay = s.day;
      const dayN = ++n;
      out += `
      <li class="pv-tl-day">
        <span class="pv-tl-day-n" data-r="up">Day <b>${pad(dayN)}</b></span>
        <i class="pv-tl-day-node" aria-hidden="true"></i>
        <span class="pv-tl-day-d" data-r="up">${esc(s.day)}<small>${esc(DAY_NOTES[dayN - 1] || '')}</small></span>
      </li>`;
    }
    side ^= 1; k++;
    // "Main Atrium — Badge collection, coffee & light bites": the place, then the detail.
    const [place, ...rest] = s.text.split(/\s+—\s+/);
    const detail = rest.join(' — ');
    out += `
      <li class="pv-tl-item" data-side="${side ? 'l' : 'r'}" data-time="${esc((s.day ? s.day + ' · ' : '') + s.time)}">
        <i class="pv-tl-node"></i><i class="pv-tl-branch"></i>
        <article class="pv-card pv-tl-card" data-tilt>
          <i class="pv-tl-ring" aria-hidden="true"></i><i class="pv-tl-edge" aria-hidden="true"></i>
          <span class="pv-tl-big" aria-hidden="true">${pad(k)}</span>
          <span class="pv-tl-icon">${icon(s.title)}</span>
          <div class="pv-tl-body">
            <p class="pv-tl-meta"><span class="pv-num"></span><time>${esc(s.time)}</time><span class="pv-tl-dayl">${esc(lastDay)}</span></p>
            <h3>${esc(s.title)}</h3>
            ${detail ? `<p class="pv-tl-text">${esc(detail)}</p>` : ''}
            ${place ? `<p class="pv-tl-place"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>${esc(detail ? place : s.text)}</p>` : ''}
          </div>
          <i class="pv-tl-prog" aria-hidden="true"><b></b></i>
        </article>
      </li>`;
    return out;
  }).join('');
  return `
  <section class="pv-sec pv-timeline" id="timeline" data-sect="timeline">
    <div class="pv-timeline-wrap-bg" aria-hidden="true">
      <div class="pv-timeline-bg">
        <div class="pv-timeline-media"></div>
        <div class="pv-timeline-aurora"></div>
        <div class="pv-timeline-shade"></div>
      </div>
    </div>
    <div class="pv-wrap pv-timeline-head">${head(2, 'Timeline', 'Run of the night', 'Twenty-four hours, one maze. All times in IST.', 'center')}</div>
    <div class="pv-tl">
      <div class="pv-tl-layer" aria-hidden="true"><div class="pv-tl-sticky">
        <div class="pv-tl-stage">
          <div class="pv-tl-floor"><i></i></div>
          ${slot('timeline', 'run', 'front', 'data-travel="run" data-sticky data-enter="horizon"')}
        </div>
      </div></div>
      <div class="pv-tl-now-wrap" aria-hidden="true"><div class="pv-tl-now-sticky">
        <p class="pv-tl-now"><span>Now</span><b>—</b></p>
      </div></div>
      <div class="pv-tl-spine" aria-hidden="true"><i></i><b></b></div>
      <ol class="pv-tl-list">${items}</ol>
    </div>
  </section>`;
}

// A gem for each sponsor tier's medal.
const GEM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M9.5 4 8 9l4 11 4-11-1.5-5" opacity=".6"/></svg>';

function partnersHTML(c) {
  const names = ['Devfolio · Ridge Sponsor', 'Sponsors Announcing Soon', 'Partner With PeakHacks', '300+ Builders', 'NIT Hamirpur']
    .map(name => `<span>${esc(name)}</span><i aria-hidden="true">✦</i>`).join('');
  return `
  <section class="pv-sec pv-partners" id="partners" data-sect="partners" data-in>
    <div class="pv-partners-bg" aria-hidden="true">
      <div class="pv-partners-media">
        <img class="pv-partners-img" src="assets/cherry-grove.webp" alt="" decoding="async" fetchpriority="low">
      </div>
      <div class="pv-partners-cherry-glow"></div>
      <div class="pv-partners-sunset-glow"></div>
      <div class="pv-partners-shade"></div>
    </div>
    <canvas class="pv-cherry-petals" aria-hidden="true"></canvas>
    <div class="pv-wrap pv-partners-grid">
      <div class="pv-partners-main">
        ${head(3, 'Sponsors', 'Powered by', 'The partners who keep the torches lit.')}
        <article class="pv-card pv-devfolio-banner" data-r="up" data-tilt aria-label="Devfolio Ridge Sponsor">
          <div class="pv-devfolio-top">
            <span class="pv-devfolio-tier">
              <img class="pv-devfolio-emblem" loading="lazy" src="assets/devfolio-icon.svg" alt="" width="20" height="22" decoding="async" aria-hidden="true">
              <span>Ridge Sponsor</span>
            </span>
          </div>
          <a class="pv-devfolio-plate" href="https://devfolio.co" target="_blank" rel="noopener" aria-label="Visit Devfolio website">
            <img class="pv-devfolio-lockup" loading="lazy" src="assets/devfolio-logo.svg" alt="DEVFOLIO LOGO" width="621" height="129" decoding="async">
          </a>
          <p class="pv-devfolio-copy">
            At the forefront of the hacker movement — helping organizers host community hackathons and enabling a thriving developer ecosystem.
          </p>
          <div class="pv-devfolio-actions">
            <a class="pv-devfolio-link pv-devfolio-link-primary" href="https://peakhacks-2027.devfolio.co/" target="_blank" rel="noopener">
              <span>Apply via Devfolio</span><span aria-hidden="true">↗</span>
            </a>
            <a class="pv-devfolio-link" href="https://devfolio.co" target="_blank" rel="noopener">
              <span>devfolio.co</span><span aria-hidden="true">↗</span>
            </a>
          </div>
        </article>
        <div class="pv-card pv-partners-hall" data-r="up" data-tilt>
          <div class="pv-hall-badge"><i class="pv-dot"></i><span>MORE SPONSORS REVEALING SOON</span></div>
          <h3>Sponsor Lineup Revealing Soon</h3>
          <p class="pv-hall-desc">
            We are teaming up with premier developer tooling, cloud platforms, and tech organizations to power PeakHacks 2027. Full partner announcements will be unveiled before hacking begins.
          </p>

          <div class="pv-hall-tiers">
            <div class="pv-tier-pill" data-tier="title">
              <span class="pv-tier-icon pv-medal">${GEM}</span>
              <div><b>Title Partner</b><small>Main Stage &amp; Keynote</small></div>
            </div>
            <div class="pv-tier-pill" data-tier="diamond">
              <span class="pv-tier-icon pv-medal">${GEM}</span>
              <div><b>Diamond Partner</b><small>Track Bounties &amp; APIs</small></div>
            </div>
            <div class="pv-tier-pill" data-tier="gold">
              <span class="pv-tier-icon pv-medal">${GEM}</span>
              <div><b>Gold Partner</b><small>Workshops &amp; Mentorship</small></div>
            </div>
            <div class="pv-tier-pill" data-tier="silver">
              <span class="pv-tier-icon pv-medal">${GEM}</span>
              <div><b>Silver Partner</b><small>Developer Tooling &amp; Swag</small></div>
            </div>
          </div>

          <div class="pv-hall-cta">
            <div class="pv-hall-cta-text">
              <b>Want to partner with PeakHacks?</b>
              <p>Put your platform and tools in front of 300+ handpicked student builders.</p>
            </div>
            <button type="button" class="pv-btn pv-btn-fire" data-open-sponsor-modal aria-haspopup="dialog" aria-controls="pvSponsorModal">
              <span>Become a partner</span><b aria-hidden="true">→</b>
            </button>
          </div>
        </div>
      </div>
      ${slot('partners', 'point', 'left', 'data-travel="run"')}
    </div>
    <div class="pv-ticker" aria-hidden="true"><div class="pv-ticker-track">${names.repeat(4)}</div></div>
  </section>`;
}

// 16×16 pixel-art Minecraft icons for prize ores and loot chest items.
const ORE_ICON = {
  gold: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="5" width="12" height="6" fill="#5c3d0e"/><rect x="3" y="6" width="10" height="4" fill="#f7be16"/><rect x="4" y="5" width="8" height="2" fill="#ffe066"/><rect x="4" y="6" width="3" height="1" fill="#fff8c9"/></svg>`,
  netherite: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="2" width="12" height="12" fill="#2c2429"/><rect x="3" y="3" width="10" height="10" fill="#463b42"/><rect x="4" y="4" width="3" height="2" fill="#d6bd86"/><rect x="9" y="5" width="3" height="3" fill="#ffd970"/><rect x="5" y="9" width="4" height="3" fill="#a86b46"/><rect x="4" y="4" width="1" height="1" fill="#fff3c4"/></svg>`,
  diamond: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M5 2h6l3 4-6 8-6-8z" fill="#183a42"/><path d="M5 3h6l2 3-5 7-5-7z" fill="#4fd1c5"/><path d="M5 3h3v3H3zm3 3h5l-5 7z" fill="#9ff6ec" opacity=".7"/><rect x="5" y="4" width="2" height="2" fill="#ffffff"/></svg>`,
  copper: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="5" width="12" height="6" fill="#3b2013"/><rect x="3" y="6" width="10" height="4" fill="#c76e3f"/><rect x="4" y="5" width="8" height="2" fill="#eba071"/><rect x="4" y="6" width="3" height="1" fill="#ffd5b8"/></svg>`,
  emerald: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M5 2h6l3 3v6l-3 3H5l-3-3V5z" fill="#143b24"/><path d="M5 3h6l2 2v6l-2 2H5l-2-2V5z" fill="#2ecc71"/><path d="M5 4h5v4H4V5z" fill="#82f7b1"/><rect x="5" y="4" width="2" height="2" fill="#ffffff"/></svg>`,
  amethyst: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M7 2h2l4 5v4l-5 3-5-3V7z" fill="#2d1747"/><path d="M7 3h2l3 4v3l-4 3-4-3V7z" fill="#9b5de5"/><path d="M7 3h1v6H5V7z" fill="#d9b3ff"/><rect x="6" y="4" width="1" height="2" fill="#ffffff"/></svg>`,
  redstone: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M6 3h4l3 4v4l-3 2H6l-3-2V7z" fill="#3c0e0e"/><path d="M6 4h4l2 3v3l-2 2H6l-2-2V7z" fill="#e63946"/><rect x="5" y="6" width="4" height="3" fill="#ff7582"/><rect x="6" y="5" width="2" height="1" fill="#ffd6da"/></svg>`,
  lapis: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 3h8l2 4-2 6H4L2 7z" fill="#132247"/><path d="M5 4h6l2 3-2 5H5L3 7z" fill="#2c6bed"/><rect x="5" y="5" width="4" height="3" fill="#6fa3ff"/><rect x="5" y="5" width="2" height="1" fill="#d8e7ff"/></svg>`,
};

const LOOT_META = [
  {
    match: /t-?shirt|tee|shirt/i,
    label: 'T-Shirt',
    rarity: 'EPIC APPAREL',
    tone: '#b388ff',
    stat: '+10 Comfort · +5 Hacker Drip',
    desc: 'Limited-edition PeakHacks T-Shirt forged for overnight building at NIT Hamirpur.',
    svg: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 2h2l1 2h2l1-2h2l3 3-2 2-1-1v8H4V6L3 7 1 5z" fill="#1b1c20"/><path d="M4 3h2l1 2h2l1-2h2l2 2-1 1-1-1v8H4V5L3 6 2 5z" fill="#456d38"/><rect x="6" y="7" width="4" height="2" fill="#d6bd86"/></svg>`,
  },
  {
    match: /sticker|decal/i,
    label: 'Stickers',
    rarity: 'RARE ENCHANT',
    tone: '#4fd1c5',
    stat: '+8 Laptop Armor · Prism Glint',
    desc: 'Die-cut GDG, voxel mascot, and Nether portal stickers with iridescent foil.',
    svg: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="3" width="10" height="10" fill="#182026"/><rect x="4" y="4" width="8" height="8" fill="#4fd1c5"/><rect x="5" y="5" width="6" height="6" fill="#ffd166"/><rect x="6" y="6" width="4" height="4" fill="#9b5de5"/><rect x="5" y="5" width="2" height="2" fill="#ffffff"/></svg>`,
  },
];

const DEFAULT_LOOT_META = {
  rarity: 'ATTENDEE LOOT',
  tone: '#adbf96',
  stat: 'Included for Every Hacker',
  desc: 'Included in the PeakHacks attendee swag kit at check-in.',
  svg: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="4" width="10" height="9" fill="#2c2419"/><rect x="4" y="5" width="8" height="7" fill="#a4683a"/><rect x="7" y="4" width="2" height="8" fill="#ffd166"/><rect x="4" y="7" width="8" height="2" fill="#ffd166"/></svg>`,
};

function buildLootItems(names) {
  return names.map((name, i) => {
    const meta = LOOT_META.find(m => m.match.test(name)) || DEFAULT_LOOT_META;
    return {
      slot: pad(i + 1),
      name,
      label: meta.label || (name.length <= 9 ? name : name.split(/\s+/).pop()) || name,
      rarity: meta.rarity,
      tone: meta.tone,
      stat: meta.stat,
      desc: meta.desc,
      svg: meta.svg,
    };
  });
}

const SPECIAL_BIOME = {
  emerald: 'overworld',
  amethyst: 'sift',
  redstone: 'nether',
  lapis: 'sulfur',
};

const BIOME_TOPPERS = {
  // End Dimension: obsidian spires, glowing magenta End Crystal, dragon wings & chorus sprigs
  end: `<svg class="pv-biome-svg" viewBox="0 0 160 40" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Obsidian end-towers -->
    <rect x="8" y="12" width="14" height="28" fill="#180d29"/><rect x="10" y="14" width="4" height="12" fill="#2e194d"/>
    <rect x="12" y="8" width="6" height="4" fill="#a855f7"/><rect x="14" y="6" width="2" height="2" fill="#f5d0fe"/>
    <rect x="138" y="12" width="14" height="28" fill="#180d29"/><rect x="140" y="14" width="4" height="12" fill="#2e194d"/>
    <rect x="142" y="8" width="6" height="4" fill="#a855f7"/><rect x="144" y="6" width="2" height="2" fill="#f5d0fe"/>
    <!-- Chorus stalks -->
    <rect x="30" y="24" width="3" height="16" fill="#7e22ce"/><rect x="26" y="26" width="4" height="3" fill="#a855f7"/>
    <rect x="30" y="20" width="5" height="4" fill="#e879f9"/>
    <rect x="127" y="24" width="3" height="16" fill="#7e22ce"/><rect x="130" y="26" width="4" height="3" fill="#a855f7"/>
    <rect x="125" y="20" width="5" height="4" fill="#e879f9"/>
    <!-- Dragon wing crown & floating End Crystal -->
    <rect x="46" y="18" width="14" height="4" fill="#1f1235"/><rect x="42" y="14" width="8" height="4" fill="#2d1a4b"/>
    <rect x="58" y="22" width="10" height="18" fill="#180e29"/>
    <rect x="100" y="18" width="14" height="4" fill="#1f1235"/><rect x="110" y="14" width="8" height="4" fill="#2d1a4b"/>
    <rect x="92" y="22" width="10" height="18" fill="#180e29"/>
    <rect x="68" y="26" width="24" height="14" fill="#251342"/><rect x="72" y="24" width="16" height="2" fill="#9333ea"/>
    <!-- Central End Crystal -->
    <g class="pv-biome-pulse">
      <rect x="76" y="4" width="8" height="2" fill="#f5d0fe"/>
      <rect x="74" y="6" width="12" height="10" fill="#d946ef"/>
      <rect x="76" y="8" width="8" height="6" fill="#fdf4ff"/>
      <rect x="78" y="10" width="4" height="2" fill="#ffffff"/>
      <rect x="76" y="16" width="8" height="2" fill="#a21caf"/>
    </g>
    <!-- Twinkling void motes -->
    <rect x="52" y="8" width="2" height="2" fill="#e879f9"/><rect x="106" y="7" width="2" height="2" fill="#c084fc"/>
    <rect x="64" y="12" width="2" height="2" fill="#f5d0fe"/><rect x="94" y="11" width="2" height="2" fill="#f5d0fe"/>
  </svg>`,

  // Nether Dimension: gilded blackstone bastion battlements, molten lava veins, crimson vines & blaze lanterns
  nether: `<svg class="pv-biome-svg" viewBox="0 0 160 40" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Gilded blackstone bastions -->
    <rect x="6" y="14" width="12" height="26" fill="#231618"/><rect x="24" y="18" width="10" height="22" fill="#2c1b1d"/>
    <rect x="142" y="14" width="12" height="26" fill="#231618"/><rect x="126" y="18" width="10" height="22" fill="#2c1b1d"/>
    <rect x="8" y="20" width="4" height="4" fill="#f59e0b"/><rect x="148" y="20" width="4" height="4" fill="#f59e0b"/>
    <rect x="26" y="24" width="4" height="3" fill="#d97706"/><rect x="130" y="24" width="4" height="3" fill="#d97706"/>
    <!-- Crimson nether vines & glowing shroomlights -->
    <g class="pv-biome-pulse">
      <rect x="38" y="24" width="3" height="10" fill="#dc2626"/><rect x="41" y="28" width="2" height="8" fill="#ef4444"/>
      <rect x="119" y="24" width="3" height="10" fill="#dc2626"/><rect x="117" y="28" width="2" height="8" fill="#ef4444"/>
      <rect x="18" y="26" width="5" height="6" fill="#fb923c"/><rect x="19" y="27" width="3" height="4" fill="#fef08a"/>
      <rect x="137" y="26" width="5" height="6" fill="#fb923c"/><rect x="138" y="27" width="3" height="4" fill="#fef08a"/>
    </g>
    <!-- Central Nether Crown Gate & Molten Core -->
    <rect x="52" y="18" width="56" height="22" fill="#1d1112"/>
    <rect x="54" y="12" width="10" height="6" fill="#3a2122"/><rect x="96" y="12" width="10" height="6" fill="#3a2122"/>
    <rect x="68" y="8" width="24" height="10" fill="#3a2122"/><rect x="72" y="6" width="16" height="4" fill="#f59e0b"/>
    <rect x="74" y="14" width="12" height="16" fill="#120808"/>
    <rect x="76" y="17" width="8" height="11" fill="#ea580c"/><rect x="78" y="19" width="4" height="7" fill="#fde047"/>
    <rect x="56" y="22" width="6" height="4" fill="#fbbf24"/><rect x="98" y="22" width="6" height="4" fill="#fbbf24"/>
  </svg>`,

  // Overworld Lush Biome: mossy oak & cobblestone battlements, flowering azalea blossoms, emerald crest & lanterns
  overworld: `<svg class="pv-biome-svg" viewBox="0 0 160 40" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Lush oak & mossy stone battlements -->
    <rect x="8" y="18" width="26" height="22" fill="#465144"/><rect x="8" y="16" width="26" height="4" fill="#4f853c"/>
    <rect x="126" y="18" width="26" height="22" fill="#465144"/><rect x="126" y="16" width="26" height="4" fill="#4f853c"/>
    <rect x="14" y="12" width="12" height="6" fill="#639e4c"/><rect x="134" y="12" width="12" height="6" fill="#639e4c"/>
    <!-- Flowering azalea pink blossoms -->
    <rect x="16" y="14" width="3" height="3" fill="#f472b6"/><rect x="23" y="17" width="3" height="3" fill="#fbcfe8"/>
    <rect x="136" y="14" width="3" height="3" fill="#f472b6"/><rect x="142" y="17" width="3" height="3" fill="#fbcfe8"/>
    <!-- Hanging warm Overworld lanterns -->
    <g class="pv-biome-pulse">
      <rect x="38" y="20" width="2" height="4" fill="#2d332c"/>
      <rect x="36" y="24" width="6" height="7" fill="#1f2922"/><rect x="37" y="25" width="4" height="5" fill="#fbbf24"/><rect x="38" y="26" width="2" height="3" fill="#fef3c7"/>
      <rect x="120" y="20" width="2" height="4" fill="#2d332c"/>
      <rect x="118" y="24" width="6" height="7" fill="#1f2922"/><rect x="119" y="25" width="4" height="5" fill="#fbbf24"/><rect x="120" y="26" width="2" height="3" fill="#fef3c7"/>
    </g>
    <!-- Central Carved Oak & Emerald Crest -->
    <rect x="52" y="20" width="56" height="20" fill="#5e3c20"/><rect x="54" y="18" width="52" height="3" fill="#845630"/>
    <rect x="64" y="10" width="32" height="12" fill="#465144"/><rect x="64" y="8" width="32" height="3" fill="#589143"/>
    <rect x="74" y="11" width="12" height="12" fill="#14532d"/><rect x="76" y="13" width="8" height="8" fill="#22c55e"/>
    <rect x="78" y="14" width="4" height="4" fill="#86efac"/><rect x="78" y="14" width="2" height="2" fill="#ffffff"/>
    <!-- Leaf vines -->
    <rect x="46" y="22" width="4" height="10" fill="#4e803c"/><rect x="110" y="22" width="4" height="10" fill="#4e803c"/>
  </svg>`,

  // Sulfur Biome: volcanic dark basalt crags, jagged luminous acid-yellow sulfur crystals & rising steam wisps
  sulfur: `<svg class="pv-biome-svg" viewBox="0 0 160 40" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Volcanic basalt rock ridges -->
    <rect x="6" y="20" width="20" height="20" fill="#22241d"/><rect x="10" y="14" width="10" height="6" fill="#2f3328"/>
    <rect x="134" y="20" width="20" height="20" fill="#22241d"/><rect x="140" y="14" width="10" height="6" fill="#2f3328"/>
    <rect x="34" y="24" width="14" height="16" fill="#2b2e24"/><rect x="112" y="24" width="14" height="16" fill="#2b2e24"/>
    <!-- Glowing acid-yellow sulfur crystal spires -->
    <g class="pv-biome-pulse">
      <rect x="18" y="8" width="4" height="14" fill="#bef264"/><rect x="22" y="12" width="3" height="10" fill="#eab308"/>
      <rect x="19" y="9" width="2" height="5" fill="#fef9c3"/>
      <rect x="136" y="8" width="4" height="14" fill="#bef264"/><rect x="133" y="12" width="3" height="10" fill="#eab308"/>
      <rect x="137" y="9" width="2" height="5" fill="#fef9c3"/>
      <!-- Central grand sulfur spire & fumarole core -->
      <rect x="77" y="2" width="6" height="18" fill="#d9f99d"/><rect x="72" y="8" width="5" height="14" fill="#a3e635"/>
      <rect x="83" y="10" width="5" height="12" fill="#eab308"/><rect x="79" y="4" width="2" height="8" fill="#ffffff"/>
    </g>
    <!-- Central basalt crater plinth -->
    <rect x="56" y="20" width="48" height="20" fill="#1c1e18"/><rect x="62" y="16" width="36" height="6" fill="#2d3126"/>
    <rect x="66" y="24" width="28" height="4" fill="#a3e635"/><rect x="70" y="24" width="20" height="2" fill="#fef08a"/>
    <!-- Rising sulfuric mist -->
    <rect x="44" y="12" width="4" height="4" fill="#d9f99d" opacity=".45"/><rect x="64" y="6" width="3" height="3" fill="#bef264" opacity=".55"/>
    <rect x="94" y="5" width="3" height="3" fill="#bef264" opacity=".55"/><rect x="112" y="11" width="4" height="4" fill="#d9f99d" opacity=".45"/>
  </svg>`,

  // The Sift Dimension: Resonant Deepslate & Turquoise Sculk arch, White Veilwillow trees, Singer's Meadow pink flora & golden Ichor shards
  sift: `<svg class="pv-biome-svg" viewBox="0 0 160 40" shape-rendering="crispEdges" aria-hidden="true">
    <!-- White-barked Veilwillow trees & Singer's Meadow pink canopies -->
    <rect x="14" y="20" width="5" height="20" fill="#e2e8f0"/><rect x="16" y="20" width="2" height="20" fill="#94a3b8"/>
    <rect x="6" y="10" width="22" height="10" fill="#ec4899"/><rect x="10" y="6" width="14" height="5" fill="#f9a8d4"/>
    <rect x="141" y="20" width="5" height="20" fill="#e2e8f0"/><rect x="143" y="20" width="2" height="20" fill="#94a3b8"/>
    <rect x="132" y="10" width="22" height="10" fill="#ec4899"/><rect x="136" y="6" width="14" height="5" fill="#f9a8d4"/>
    <!-- Resonant Deepslate & Soulshale gateway pillars -->
    <rect x="40" y="16" width="14" height="24" fill="#16252d"/><rect x="44" y="12" width="8" height="4" fill="#233a47"/>
    <rect x="106" y="16" width="14" height="24" fill="#16252d"/><rect x="108" y="12" width="8" height="4" fill="#233a47"/>
    <rect x="54" y="22" width="52" height="18" fill="#101c24"/>
    <!-- Turquoise Sculk & Golden Ichor resonance core -->
    <g class="pv-biome-pulse">
      <rect x="44" y="20" width="4" height="6" fill="#2dd4bf"/><rect x="112" y="20" width="4" height="6" fill="#2dd4bf"/>
      <rect x="74" y="4" width="12" height="14" fill="#0d9488"/><rect x="76" y="6" width="8" height="10" fill="#5eead4"/>
      <rect x="78" y="8" width="4" height="6" fill="#ffffff"/>
      <rect x="66" y="24" width="28" height="6" fill="#f59e0b"/><rect x="70" y="25" width="20" height="4" fill="#fde047"/>
      <rect x="30" y="28" width="4" height="6" fill="#2dd4bf"/><rect x="126" y="28" width="4" height="6" fill="#f59e0b"/>
    </g>
  </svg>`,
};

const BIOME_BASES = {
  overworld: `<svg class="pv-biome-base-svg" viewBox="0 0 180 18" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="0" y="10" width="180" height="8" fill="#2b302a"/><rect x="0" y="8" width="180" height="3" fill="#4f853c"/>
    <rect x="10" y="2" width="6" height="6" fill="#1f2328"/><rect x="11" y="3" width="4" height="4" fill="#fbbf24"/>
    <rect x="26" y="5" width="3" height="3" fill="#f472b6"/><rect x="150" y="5" width="3" height="3" fill="#ef4444"/>
    <rect x="158" y="3" width="12" height="7" fill="#7c4d26"/><rect x="163" y="5" width="2" height="2" fill="#fde68a"/>
  </svg>`,
  end: `<svg class="pv-biome-base-svg" viewBox="0 0 180 18" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="0" y="10" width="180" height="8" fill="#1c1130"/><rect x="0" y="8" width="180" height="3" fill="#a855f7"/>
    <rect x="10" y="3" width="4" height="5" fill="#d946ef"/><rect x="15" y="5" width="3" height="3" fill="#f5d0fe"/>
    <rect x="162" y="2" width="4" height="6" fill="#c084fc"/><rect x="167" y="4" width="3" height="4" fill="#e879f9"/>
  </svg>`,
  nether: `<svg class="pv-biome-base-svg" viewBox="0 0 180 18" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="0" y="10" width="180" height="8" fill="#2a1111"/><rect x="0" y="8" width="180" height="3" fill="#7f1d1d"/>
    <rect x="14" y="8" width="16" height="3" fill="#f97316"/><rect x="148" y="8" width="18" height="3" fill="#fb923c"/>
    <rect x="10" y="3" width="3" height="5" fill="#451a03"/><rect x="10" y="1" width="3" height="3" fill="#fde047"/>
    <rect x="164" y="3" width="3" height="5" fill="#451a03"/><rect x="164" y="1" width="3" height="3" fill="#38bdf8"/>
  </svg>`,
  sulfur: `<svg class="pv-biome-base-svg" viewBox="0 0 180 18" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="0" y="10" width="180" height="8" fill="#1b1d16"/><rect x="0" y="8" width="180" height="3" fill="#363a2a"/>
    <rect x="20" y="8" width="22" height="3" fill="#a3e635"/><rect x="24" y="8" width="14" height="2" fill="#fef08a"/>
    <rect x="136" y="8" width="22" height="3" fill="#a3e635"/><rect x="140" y="8" width="14" height="2" fill="#fef08a"/>
    <rect x="11" y="2" width="3" height="6" fill="#bef264"/><rect x="15" y="4" width="2" height="4" fill="#eab308"/>
    <rect x="164" y="2" width="3" height="6" fill="#d9f99d"/><rect x="168" y="4" width="2" height="4" fill="#eab308"/>
  </svg>`,
  sift: `<svg class="pv-biome-base-svg" viewBox="0 0 180 18" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="0" y="10" width="180" height="8" fill="#111d24"/><rect x="0" y="8" width="180" height="3" fill="#ec4899"/>
    <rect x="24" y="8" width="30" height="3" fill="#0d9488"/><rect x="126" y="8" width="30" height="3" fill="#0d9488"/>
    <rect x="74" y="8" width="32" height="4" fill="#f59e0b"/><rect x="78" y="8" width="24" height="2" fill="#fde047"/>
    <rect x="10" y="2" width="4" height="6" fill="#2dd4bf"/><rect x="166" y="2" width="4" height="6" fill="#f9a8d4"/>
  </svg>`,
};

function awardsHTML(c) {
  const [p1, p2, p3, ...specials] = c.prizes;
  const podiumBiomes = { p1: 'end', p2: 'nether', p3: 'overworld' };
  const card = (p, cls, label) => {
    if (!p) return '';
    const biome = podiumBiomes[cls] || 'overworld';
    return `
    <div class="pv-prize ${cls}" data-biome="${biome}" data-ore="${esc(p.ore)}" data-val="${p.value}">
      <div class="pv-prize-crest" aria-hidden="true">${BIOME_TOPPERS[biome]}</div>
      <div class="pv-prize-card">
        <span class="pv-mc-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <p class="pv-prize-top"><span class="pv-prize-rank">${label}</span><span class="pv-prize-rarity">${esc(p.rarity)}</span></p>
        <p class="pv-prize-amt" data-count>${esc(p.amount)}</p>
        <p class="pv-prize-title">${esc(p.title)}</p>
        <p class="pv-prize-perks">${esc(p.text)}</p>
      </div>
      <div class="pv-pedestal" aria-hidden="true">
        <i class="pv-pedestal-top"></i>
        <i class="pv-pedestal-face"><span class="pv-pedestal-ore">${ORE_ICON[p.ore] || ORE_ICON.gold}</span></i>
      </div>
    </div>`;
  };
  const shards = ['emerald', 'diamond', 'netherite', 'amethyst', 'redstone', 'diamond', 'lapis', 'emerald', 'netherite'];
  const lootItems = buildLootItems(c.swag.items || []);
  const firstLoot = lootItems[0];
  const poolText = c.pool.headline || c.pool.short;
  return `
  <section class="pv-sec pv-awards" id="awards" data-sect="awards">
    <div class="pv-awards-wrap-bg" aria-hidden="true">
      <div class="pv-awards-bg">
        <div class="pv-awards-media"></div>
        <div class="pv-awards-glow"></div>
        <canvas class="pv-awards-fx"></canvas>
        <div class="pv-awards-shade"></div>
      </div>
    </div>
    <div class="pv-pin pv-awards-pin"><div class="pv-stage">
      ${head(4, 'Prizes', 'THE HOARD', `${poolText} Scroll to unlock every realm, then crack open the loot chest.`, 'center pv-awards-head')}
      <div class="pv-xp-hud" aria-label="Prize pool scroll progress" data-pool-total="${c.pool.total}" data-pool-label="${esc(c.pool.short)}">
        <div class="pv-xp-meta">
          <span class="pv-xp-status">Scroll to unlock vault</span>
          <span class="pv-xp-total">₹0 / ${esc(c.pool.short)}</span>
        </div>
        <div class="pv-xp-row">
          <div class="pv-xp-bar" aria-hidden="true">${'<i></i>'.repeat(18)}</div>
          <span class="pv-xp-lvl">LVL <b>0</b></span>
        </div>
      </div>
      <div class="pv-podium">
        <div class="pv-orbit" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="pv-floaters" aria-hidden="true">${shards.map((ore, i) => `<i class="pv-cube pv-shard is-${ore}" style="--i:${i}">${ORE_ICON[ore] || ''}</i>`).join('')}</div>
        ${slot('trophy', 'fly', 'front', 'data-travel="fly" data-sticky data-move="orbit" data-scale="0.78"')}
        ${card(p1, 'p1', '1st place')}${card(p2, 'p2', '2nd place')}${card(p3, 'p3', '3rd place')}
        <div class="pv-podium-dais" aria-hidden="true"></div>
      </div>
      <p class="pv-awards-hint" aria-hidden="true">Scroll for Swag &amp; Special Biome Bounties ↓</p>
    </div></div>

    <div class="pv-wrap pv-awards-below">
      ${lootItems.length ? `
      <div class="pv-card pv-loot-zone" data-r="up">
        <span class="pv-mc-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <div class="pv-chest-stage">
          <button type="button" class="pv-chest-btn" aria-expanded="false" aria-controls="pvChestPanel" aria-label="Toggle PeakHacks loot chest">
            <span class="pv-chest-aura" aria-hidden="true"></span>
            <span class="pv-chest-sparks" aria-hidden="true"></span>
            <span class="pv-chest" aria-hidden="true">
              <span class="pv-chest-lid"><i></i></span>
              <span class="pv-chest-box"><span class="pv-chest-latch"></span></span>
            </span>
          </button>
          <span class="pv-chest-hint" aria-hidden="true"></span>
        </div>

        <div class="pv-chest-inspector">
          <p class="pv-kicker"><span>✦</span><i></i><b>All Hackers Receive</b></p>
          <h3>${esc(c.swag.title || 'Swag for All Hackers')}</h3>
          <div class="pv-hotbar" role="tablist" aria-label="Hacker loot inventory" style="--loot-cols:${lootItems.length};--loot-cols-sm:${lootItems.length > 4 ? 3 : lootItems.length}">
            ${lootItems.map((item, idx) => `
            <button type="button" id="pvLootTab${idx}" class="pv-slot-btn ${idx === 0 ? 'is-active' : ''}" role="tab" aria-selected="${idx === 0}" aria-controls="pvChestPanel" tabindex="${idx === 0 ? 0 : -1}" data-loot-idx="${idx}" data-name="${esc(item.name)}" data-rarity="${esc(item.rarity)}" data-tone="${esc(item.tone)}" data-stat="${esc(item.stat)}" data-desc="${esc(item.desc)}">
              <span class="pv-slot-num">${item.slot}</span>
              <span class="pv-slot-ico">${item.svg}</span>
              <span class="pv-slot-lbl">${esc(item.label)}</span>
            </button>`).join('')}
          </div>
          <div class="pv-mc-tooltip" id="pvChestPanel" role="tabpanel" aria-labelledby="pvLootTab0" aria-live="polite" hidden style="--tone:${esc(firstLoot.tone)}">
            <div class="pv-mc-tip-head">
              <strong class="pv-mc-tip-name">${esc(firstLoot.name)}</strong>
              <span class="pv-mc-tip-rarity">${esc(firstLoot.rarity)}</span>
            </div>
            <p class="pv-mc-tip-stat">${esc(firstLoot.stat)}</p>
            <p class="pv-mc-tip-desc">${esc(firstLoot.desc)}</p>
          </div>
        </div>
      </div>` : ''}

      <div class="pv-specials-wrap" data-r="up">
        <p class="pv-kicker pv-specials-kicker"><span>✦</span><i></i><b>Special Awards</b></p>
        <div class="pv-specials" data-stagger>
          ${specials.map((p, idx) => {
            const biome = SPECIAL_BIOME[p.ore] || ['overworld', 'sift', 'nether', 'sulfur'][idx % 4];
            return `
          <article class="pv-bounty-board pv-biome--${biome}" data-r="up" data-tilt data-biome="${biome}" data-ore="${esc(p.ore)}" data-val="${p.value}" style="--i:${idx}">
            <div class="pv-bounty-crest" aria-hidden="true">${BIOME_TOPPERS[biome]}</div>
            <div class="pv-bounty-frame">
              <span class="pv-mc-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
              <div class="pv-bounty-inner">
                <div class="pv-special-head">
                  <span class="pv-special-ore">${ORE_ICON[p.ore] || ORE_ICON.gold}</span>
                  <span class="pv-special-rarity">${esc(p.rarity)}</span>
                  <p class="pv-prize-amt" data-count>${esc(p.amount)}</p>
                </div>
                <h3>${esc(p.title)}</h3>
                <p class="pv-special-desc">${esc(p.text)}</p>
              </div>
            </div>
            <div class="pv-bounty-ground" aria-hidden="true">${BIOME_BASES[biome]}</div>
          </article>`;
          }).join('')}
        </div>
      </div>
    </div>
  </section>`;
}

const CREW_RANKS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];

function crewRank(role = '', idx = 0) {
  if (/^co-?lead$|^lead$|lead\s*organi[sz]|head|captain|convener/i.test(role)) return 'r1';
  if (/tech|dev|engineer|system|web|ai/i.test(role)) return 'r2';
  if (/pr\b|outreach|sponsor|community/i.test(role)) return 'r6';
  if (/operations|ops/i.test(role)) return 'r5';
  if (/coord|manage/i.test(role)) return 'r3';
  if (/design|ui|ux|art|creative|media/i.test(role)) return 'r4';
  return CREW_RANKS[idx % CREW_RANKS.length];
}

// Hierarchical pixel mob motifs (expressed visually with zero mob names in DOM or UI).
const CREW_CRESTS = {
  // Rank 1: Obsidian winged dragon silhouette with horns & magenta eyes
  r1: `<svg class="pv-crew-crest-svg" viewBox="0 0 64 24" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Wing silhouettes -->
    <rect x="4" y="6" width="12" height="3" fill="#180d26"/><rect x="8" y="9" width="10" height="4" fill="#2a1642"/>
    <rect x="4" y="9" width="4" height="5" fill="#12091c"/><rect x="12" y="13" width="6" height="5" fill="#180d26"/>
    <rect x="48" y="6" width="12" height="3" fill="#180d26"/><rect x="46" y="9" width="10" height="4" fill="#2a1642"/>
    <rect x="56" y="9" width="4" height="5" fill="#12091c"/><rect x="46" y="13" width="6" height="5" fill="#180d26"/>
    <!-- Horns -->
    <rect x="20" y="0" width="4" height="6" fill="#3a3347"/><rect x="22" y="0" width="2" height="4" fill="#6b5d82"/>
    <rect x="40" y="0" width="4" height="6" fill="#3a3347"/><rect x="40" y="0" width="2" height="4" fill="#6b5d82"/>
    <!-- Head & snout -->
    <rect x="18" y="6" width="28" height="18" fill="#140c1f"/><rect x="20" y="8" width="24" height="14" fill="#221533"/>
    <rect x="24" y="16" width="16" height="8" fill="#2d1d42"/>
    <!-- Glowing magenta eyes & breath crest -->
    <rect x="21" y="11" width="6" height="3" fill="#d946ef"/><rect x="23" y="11" width="2" height="3" fill="#fdf4ff"/>
    <rect x="37" y="11" width="6" height="3" fill="#d946ef"/><rect x="39" y="11" width="2" height="3" fill="#fdf4ff"/>
    <rect x="29" y="6" width="6" height="3" fill="#9333ea"/><rect x="27" y="18" width="3" height="2" fill="#4c1d95"/><rect x="34" y="18" width="3" height="2" fill="#4c1d95"/>
  </svg>`,

  // Rank 2: Deep dark sculk guardian with teal sensor antlers & sonic core
  r2: `<svg class="pv-crew-crest-svg" viewBox="0 0 64 24" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Sculk sensor antlers -->
    <rect x="8" y="2" width="4" height="8" fill="#0d9488"/><rect x="12" y="4" width="4" height="6" fill="#2dd4bf"/>
    <rect x="14" y="8" width="6" height="4" fill="#0f3d47"/><rect x="9" y="0" width="2" height="2" fill="#99f6e4"/>
    <rect x="52" y="2" width="4" height="8" fill="#0d9488"/><rect x="48" y="4" width="4" height="6" fill="#2dd4bf"/>
    <rect x="44" y="8" width="6" height="4" fill="#0f3d47"/><rect x="53" y="0" width="2" height="2" fill="#99f6e4"/>
    <!-- Head plate -->
    <rect x="18" y="5" width="28" height="19" fill="#071920"/><rect x="20" y="7" width="24" height="15" fill="#0d2a33"/>
    <!-- Pale bone crown & wide sculk mouth -->
    <rect x="22" y="7" width="20" height="3" fill="#94a3b8"/><rect x="24" y="8" width="16" height="2" fill="#cbd5e1"/>
    <rect x="23" y="13" width="18" height="7" fill="#030b0f"/>
    <rect x="26" y="15" width="12" height="4" fill="#14b8a6"/><rect x="29" y="16" width="6" height="2" fill="#ccfbf1"/>
  </svg>`,

  // Rank 3: Heavy forged iron sentinel with brow, climbing vine & red poppy
  r3: `<svg class="pv-crew-crest-svg" viewBox="0 0 64 24" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Red pixel poppy & stem on left -->
    <rect x="11" y="2" width="6" height="6" fill="#dc2626"/><rect x="13" y="4" width="2" height="2" fill="#fef08a"/>
    <rect x="13" y="8" width="2" height="8" fill="#16a34a"/>
    <!-- Forged iron head -->
    <rect x="19" y="4" width="26" height="20" fill="#94a3b8"/><rect x="21" y="6" width="22" height="16" fill="#cbd5e1"/>
    <!-- Heavy iron brow & eyes -->
    <rect x="21" y="10" width="22" height="3" fill="#64748b"/>
    <rect x="23" y="13" width="4" height="3" fill="#1e293b"/><rect x="24" y="14" width="2" height="2" fill="#ef4444"/>
    <rect x="37" y="13" width="4" height="3" fill="#1e293b"/><rect x="38" y="14" width="2" height="2" fill="#ef4444"/>
    <!-- Long iron nose & climbing moss vine -->
    <rect x="29" y="13" width="6" height="9" fill="#94a3b8"/><rect x="30" y="14" width="4" height="7" fill="#e2e8f0"/>
    <rect x="41" y="6" width="4" height="6" fill="#4ade80"/><rect x="43" y="12" width="2" height="6" fill="#22c55e"/>
  </svg>`,

  // Rank 4: Classic green mosaic pixel head with iconic dark eyes & frown
  r4: `<svg class="pv-crew-crest-svg" viewBox="0 0 64 24" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Mosaic leaf-green head -->
    <rect x="20" y="2" width="24" height="22" fill="#15803d"/>
    <rect x="22" y="4" width="20" height="18" fill="#22c55e"/>
    <rect x="22" y="4" width="5" height="4" fill="#4ade80"/><rect x="35" y="6" width="7" height="4" fill="#16a34a"/>
    <rect x="24" y="16" width="4" height="4" fill="#86efac"/><rect x="36" y="16" width="4" height="4" fill="#16a34a"/>
    <!-- Iconic dark pixel face -->
    <rect x="25" y="8" width="4" height="4" fill="#052e16"/>
    <rect x="35" y="8" width="4" height="4" fill="#052e16"/>
    <rect x="29" y="12" width="6" height="4" fill="#052e16"/>
    <rect x="27" y="14" width="10" height="4" fill="#052e16"/>
    <rect x="27" y="18" width="3" height="2" fill="#052e16"/><rect x="34" y="18" width="3" height="2" fill="#052e16"/>
    <!-- Gunpowder spark pixels -->
    <rect x="13" y="9" width="3" height="3" fill="#86efac"/><rect x="48" y="7" width="3" height="3" fill="#4ade80"/>
  </svg>`,

  // Rank 5 fallback: Golden rod-ringed flame head
  r5: `<svg class="pv-crew-crest-svg" viewBox="0 0 64 24" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="11" y="6" width="3" height="14" fill="#f59e0b"/><rect x="50" y="6" width="3" height="14" fill="#f59e0b"/>
    <rect x="12" y="8" width="1" height="10" fill="#fef08a"/><rect x="51" y="8" width="1" height="10" fill="#fef08a"/>
    <rect x="20" y="4" width="24" height="20" fill="#b45309"/><rect x="22" y="6" width="20" height="16" fill="#fbbf24"/>
    <rect x="24" y="12" width="4" height="3" fill="#1c1917"/><rect x="36" y="12" width="4" height="3" fill="#1c1917"/>
    <rect x="25" y="12" width="2" height="2" fill="#fef9c3"/><rect x="37" y="12" width="2" height="2" fill="#fef9c3"/>
  </svg>`,

  // Rank 6 fallback: Winged sky-azure sprite
  r6: `<svg class="pv-crew-crest-svg" viewBox="0 0 64 24" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="8" y="6" width="12" height="8" fill="#bae6fd"/><rect x="44" y="6" width="12" height="8" fill="#bae6fd"/>
    <rect x="21" y="4" width="22" height="20" fill="#0284c7"/><rect x="23" y="6" width="18" height="16" fill="#38bdf8"/>
    <rect x="26" y="11" width="3" height="5" fill="#ffffff"/><rect x="35" y="11" width="3" height="5" fill="#ffffff"/>
  </svg>`,
  // Open Source Lead: the three-headed wither crest image.
  wither: '<img class="pv-crew-crest-img" src="assets/ui/crew-wither.webp" alt="" width="236" height="93" decoding="async">',
};

// Extra layers for the wither (boss) card: an aura round the frame and soul
// sparks rising along its edges. Decorative only; CSS animates them.
const BOSS_FX = '<span class="pv-boss-aura" aria-hidden="true"></span><span class="pv-boss-souls" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>';

function crewHTML(c) {
  const people = [
    ...TEAM.map(p => ({ ...p })),
    ...c.roles
      .filter(r => !TEAM.some(t => t.name === r.name && t.role === r.role))
      .map(r => ({ name: /^team$/i.test(r.name) ? 'Announcing soon' : r.name, role: r.role, tba: /^team$/i.test(r.name) })),
  ];
  const card = (p, i) => {
    const rank = p.rank || crewRank(p.role, i);
    const boss = rank === 'wither';
    const portrait = p.photo
      ? `<img class="pv-player-photo" src="${esc(p.photo)}" alt="${esc(p.name)} — ${esc(p.role)}" decoding="async" width="500" height="500">`
      : p.empty
        ? '<div class="pv-player-slot" aria-hidden="true"></div>'
        : `<canvas data-face="${esc(p.name)}" width="8" height="8"></canvas>`;
    return `
    <figure class="pv-player ${p.tba ? 'is-tba' : ''} ${p.empty && !p.photo ? 'is-empty-slot' : ''}" data-rank="${rank}" style="--i:${i}">
      ${boss ? '<span class="pv-boss-halo" aria-hidden="true"></span>' : ''}
      <div class="pv-player-crest" aria-hidden="true">${CREW_CRESTS[rank]}</div>
      <div class="pv-player-frame">
        ${boss ? BOSS_FX : ''}
        <span class="pv-mc-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="pv-player-tag"><i></i>${p.tba ? 'Slot locked' : 'Player ready'}</span>
        <div class="pv-player-portrait">
          ${portrait}
          ${p.tba && !p.photo ? '<span class="pv-player-mystery" aria-hidden="true">?</span>' : ''}
        </div>
        ${boss ? '<span class="pv-boss-bar" aria-hidden="true"><i></i></span>' : ''}
        <figcaption><b>${esc(p.name)}</b><span>${esc(p.role)}</span></figcaption>
      </div>
    </figure>`;
  };
  const set = people.map(card).join('');
  return `
  <section class="pv-sec pv-crew" id="crew" data-sect="crew">
    <div class="pv-crew-wrap-bg" aria-hidden="true">
      <div class="pv-crew-bg">
        <div class="pv-crew-media"></div>
        <div class="pv-crew-glow"></div>
        <canvas class="pv-crew-fx"></canvas>
        <div class="pv-crew-shade"></div>
      </div>
    </div>
    <div class="pv-wrap pv-crew-inner">
      ${head(5, 'Team', 'The crew', 'Organised by Google Developer Groups on Campus, NIT Hamirpur.', 'pv-crew-head')}
    </div>
    <div class="pv-film">
      ${slot('crew', 'ride', 'right', 'data-travel="fly"')}
      <div class="pv-film-strip" role="list" aria-label="Organising team"><div class="pv-film-track">${set}${set.replace(/<figure /g, '<figure aria-hidden="true" ')}${set.replace(/<figure /g, '<figure aria-hidden="true" ')}</div></div>
    </div>
  </section>`;
}

// Line icons for past events and community stats.
const LINE = {
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9.5a2 2 0 0 1 4 0V11"/>',
  branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-6 3-11.2 7.5"/>',
  seed: '<path d="M12 21v-8M12 13c0-4 3-7 8-7 0 5-3 7-8 7zM12 15c0-3-2.5-5-6.5-5 0 4 2.5 5 6.5 5z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7 9 3 3-3 3M12.5 15H17"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c.6-3.3 3-5 6-5s5.4 1.7 6 5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16.5 14.6c2.4.2 4 1.7 4.5 4.4"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
};
const line = (k, w = 1.7) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINE[k] || LINE.flag}</svg>`;

const VILLAGE_KIND = {
  shield: 'fortress',
  branch: 'smith',
  seed: 'square',
  flag: 'board',
  terminal: 'dungeon',
};

const VILLAGE_PROP = {
  fortress: `
    <svg class="pv-bldg-svg" viewBox="0 0 120 48" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Left & Right Crenellated Towers -->
      <rect x="4" y="6" width="8" height="6" fill="#646a64"/><rect x="16" y="6" width="8" height="6" fill="#646a64"/>
      <rect x="4" y="12" width="22" height="36" fill="#4c514c"/><rect x="4" y="12" width="22" height="2" fill="#7c827b"/>
      <rect x="6" y="18" width="4" height="4" fill="#557544"/><rect x="18" y="30" width="6" height="4" fill="#557544"/>
      <rect x="12" y="18" width="3" height="8" fill="#161412"/>
      <rect x="96" y="6" width="8" height="6" fill="#646a64"/><rect x="108" y="6" width="8" height="6" fill="#646a64"/>
      <rect x="94" y="12" width="22" height="36" fill="#4c514c"/><rect x="94" y="12" width="22" height="2" fill="#7c827b"/>
      <rect x="108" y="20" width="4" height="4" fill="#557544"/><rect x="96" y="34" width="6" height="4" fill="#557544"/>
      <rect x="105" y="18" width="3" height="8" fill="#161412"/>
      <!-- Hanging Heraldic Banners -->
      <g class="pv-bldg-banner">
        <rect x="10" y="29" width="8" height="14" fill="#9c2c20"/><rect x="12" y="31" width="4" height="8" fill="#e6b85c"/><rect x="10" y="43" width="3" height="2" fill="#5e1a13"/><rect x="15" y="43" width="3" height="2" fill="#5e1a13"/>
        <rect x="102" y="29" width="8" height="14" fill="#9c2c20"/><rect x="104" y="31" width="4" height="8" fill="#e6b85c"/><rect x="102" y="43" width="3" height="2" fill="#5e1a13"/><rect x="107" y="43" width="3" height="2" fill="#5e1a13"/>
      </g>
      <!-- Center Battlement Wall & Gatehouse -->
      <rect x="26" y="16" width="68" height="32" fill="#3f433f"/>
      <rect x="28" y="12" width="10" height="4" fill="#646963"/><rect x="44" y="12" width="10" height="4" fill="#646963"/><rect x="66" y="12" width="10" height="4" fill="#646963"/><rect x="82" y="12" width="10" height="4" fill="#646963"/>
      <rect x="26" y="16" width="68" height="2" fill="#6d726c"/>
      <rect x="34" y="20" width="8" height="4" fill="#515651"/><rect x="76" y="22" width="8" height="4" fill="#515651"/>
      <!-- Gate Arch & Dark Interior -->
      <rect x="42" y="24" width="36" height="24" fill="#272a27"/>
      <rect x="46" y="26" width="28" height="22" fill="#121010"/>
      <!-- Wall Torches inside Arch -->
      <g class="pv-bldg-torch">
        <rect x="48" y="36" width="2" height="5" fill="#5c3d24"/><rect x="48" y="33" width="2" height="3" fill="#f59e0b"/><rect x="48" y="32" width="2" height="1" fill="#fde68a"/>
        <rect x="70" y="36" width="2" height="5" fill="#5c3d24"/><rect x="70" y="33" width="2" height="3" fill="#f59e0b"/><rect x="70" y="32" width="2" height="1" fill="#fde68a"/>
      </g>
      <!-- Iron Portcullis Grate -->
      <g class="pv-bldg-gate">
        <rect x="48" y="26" width="2" height="20" fill="#6e767c"/><rect x="55" y="26" width="2" height="20" fill="#6e767c"/><rect x="63" y="26" width="2" height="20" fill="#6e767c"/><rect x="70" y="26" width="2" height="20" fill="#6e767c"/>
        <rect x="46" y="30" width="28" height="2" fill="#4b5257"/><rect x="46" y="38" width="28" height="2" fill="#4b5257"/>
      </g>
    </svg>`,
  smith: `
    <svg class="pv-bldg-svg" viewBox="0 0 120 48" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Chimney & Animated Smoke -->
      <g class="pv-bldg-smoke">
        <rect x="94" y="2" width="4" height="3" fill="#a8a29e" opacity=".6"/>
        <rect x="91" y="6" width="5" height="3" fill="#8f8983" opacity=".75"/>
      </g>
      <rect x="88" y="10" width="14" height="38" fill="#514d48"/><rect x="86" y="10" width="18" height="3" fill="#6b655f"/>
      <rect x="90" y="16" width="4" height="4" fill="#3b3733"/><rect x="96" y="22" width="4" height="4" fill="#645e57"/>
      <!-- Stepped Dark Oak Roof -->
      <rect x="14" y="16" width="88" height="4" fill="#6e462a"/><rect x="10" y="20" width="96" height="4" fill="#54341d"/><rect x="6" y="24" width="104" height="4" fill="#3a2313"/>
      <rect x="18" y="16" width="80" height="2" fill="#8b5c39"/>
      <!-- Timber Posts & Back Wall -->
      <rect x="14" y="28" width="84" height="20" fill="#2f261e"/>
      <rect x="14" y="28" width="6" height="20" fill="#593a22"/><rect x="52" y="28" width="6" height="20" fill="#593a22"/><rect x="84" y="28" width="6" height="20" fill="#593a22"/>
      <!-- Glowing Brick Forge Furnace -->
      <rect x="64" y="30" width="20" height="18" fill="#56524d"/><rect x="66" y="32" width="16" height="3" fill="#736e67"/>
      <rect x="68" y="37" width="12" height="9" fill="#17110d"/>
      <g class="pv-bldg-forge">
        <rect x="70" y="40" width="8" height="6" fill="#dc5922"/><rect x="71" y="41" width="6" height="4" fill="#fb9d3a"/><rect x="73" y="42" width="2" height="2" fill="#fef08a"/>
      </g>
      <!-- Iron Anvil & Water Quench Barrel -->
      <rect x="26" y="38" width="14" height="3" fill="#646a72"/><rect x="29" y="41" width="8" height="3" fill="#42474d"/><rect x="27" y="44" width="12" height="4" fill="#272a2e"/>
      <rect x="42" y="38" width="8" height="10" fill="#724c2e"/><rect x="42" y="40" width="8" height="2" fill="#4c5156"/><rect x="44" y="38" width="4" height="2" fill="#588ea4"/>
      <!-- Hanging Lantern -->
      <g class="pv-bldg-lantern">
        <rect x="24" y="28" width="2" height="3" fill="#24272a"/>
        <rect x="22" y="31" width="6" height="6" fill="#2c3034"/><rect x="23" y="32" width="4" height="4" fill="#f5b046"/><rect x="24" y="33" width="2" height="2" fill="#fef08a"/>
      </g>
    </svg>`,
  square: `
    <svg class="pv-bldg-svg" viewBox="0 0 120 44" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Village Well / Gathering Canopy -->
      <rect x="38" y="10" width="44" height="4" fill="#7b5231"/><rect x="34" y="14" width="52" height="3" fill="#5a3b22"/>
      <rect x="40" y="17" width="4" height="20" fill="#664327"/><rect x="76" y="17" width="4" height="20" fill="#664327"/>
      <!-- Hanging Lantern & Bucket Rope -->
      <g class="pv-bldg-lantern">
        <rect x="59" y="17" width="2" height="5" fill="#8b6f4d"/>
        <rect x="57" y="22" width="6" height="6" fill="#2c3034"/><rect x="58" y="23" width="4" height="4" fill="#f5b046"/><rect x="59" y="24" width="2" height="2" fill="#fef08a"/>
      </g>
      <!-- Cobblestone Well Curb -->
      <rect x="38" y="34" width="44" height="10" fill="#565b54"/><rect x="40" y="34" width="40" height="2" fill="#7b8176"/>
      <rect x="44" y="36" width="32" height="4" fill="#325f74" opacity=".85"/>
      <rect x="44" y="38" width="6" height="4" fill="#567d46"/><rect x="70" y="37" width="6" height="4" fill="#567d46"/>
      <!-- Fence Posts & Saplings / Flowers -->
      <g class="pv-bldg-foliage">
        <rect x="8" y="28" width="4" height="16" fill="#684629"/><rect x="24" y="28" width="4" height="16" fill="#684629"/>
        <rect x="8" y="32" width="24" height="2" fill="#845a37"/><rect x="8" y="38" width="24" height="2" fill="#845a37"/>
        <rect x="14" y="20" width="12" height="10" fill="#4e803c"/><rect x="16" y="16" width="8" height="4" fill="#6aa352"/>
        <rect x="18" y="30" width="4" height="14" fill="#573920"/>
        <rect x="90" y="28" width="4" height="16" fill="#684629"/><rect x="108" y="28" width="4" height="16" fill="#684629"/>
        <rect x="90" y="32" width="22" height="2" fill="#845a37"/><rect x="90" y="38" width="22" height="2" fill="#845a37"/>
        <rect x="94" y="24" width="12" height="8" fill="#548940"/><rect x="97" y="21" width="6" height="3" fill="#74b15b"/>
        <rect x="96" y="28" width="2" height="2" fill="#f3c754"/><rect x="102" y="26" width="2" height="2" fill="#e06c5a"/>
      </g>
    </svg>`,
  board: `
    <svg class="pv-bldg-svg" viewBox="0 0 120 46" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Tall Oak Shingle Roof -->
      <rect x="20" y="8" width="80" height="4" fill="#7d5331"/><rect x="14" y="12" width="92" height="4" fill="#613f24"/><rect x="10" y="16" width="100" height="4" fill="#452c17"/>
      <rect x="24" y="8" width="72" height="2" fill="#9a6941"/>
      <!-- Heavy Oak Frame Posts -->
      <rect x="18" y="20" width="6" height="26" fill="#55371f"/><rect x="96" y="20" width="6" height="26" fill="#55371f"/>
      <!-- Cork & Oak Backing Board -->
      <rect x="24" y="20" width="72" height="22" fill="#7a5334"/><rect x="26" y="22" width="68" height="18" fill="#654428"/>
      <!-- Pinned Mini Quest Flyers & Wax Seals -->
      <g class="pv-bldg-scroll">
        <rect x="30" y="25" width="18" height="12" fill="#e6d7b2"/><rect x="38" y="24" width="2" height="2" fill="#b9382c"/>
        <rect x="33" y="29" width="12" height="2" fill="#7b654a"/><rect x="33" y="33" width="8" height="2" fill="#988060"/>
        <rect x="54" y="24" width="20" height="14" fill="#efe2c0"/><rect x="63" y="23" width="2" height="2" fill="#b9382c"/>
        <rect x="57" y="28" width="14" height="2" fill="#65523c"/><rect x="57" y="32" width="10" height="2" fill="#897254"/>
        <rect x="78" y="26" width="12" height="10" fill="#d8c59b"/><rect x="83" y="25" width="2" height="2" fill="#547a44"/>
      </g>
      <!-- Hooked Lantern on Right Post -->
      <rect x="102" y="22" width="8" height="2" fill="#452c17"/>
      <g class="pv-bldg-lantern">
        <rect x="107" y="24" width="2" height="3" fill="#24272a"/>
        <rect x="105" y="27" width="6" height="6" fill="#2c3034"/><rect x="106" y="28" width="4" height="4" fill="#f5b046"/><rect x="107" y="29" width="2" height="2" fill="#fef08a"/>
      </g>
      <!-- Supply Crate at Base -->
      <rect x="6" y="36" width="10" height="10" fill="#835937"/><rect x="7" y="37" width="8" height="8" fill="#644227"/><rect x="8" y="40" width="6" height="2" fill="#422b18"/>
    </svg>`,
  dungeon: `
    <svg class="pv-bldg-svg" viewBox="0 0 120 46" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Overgrown End/Chorus Moss Turf Overhang -->
      <rect x="2" y="8" width="116" height="6" fill="#4e7342"/><rect x="6" y="6" width="26" height="2" fill="#679355"/><rect x="74" y="6" width="38" height="2" fill="#679355"/>
      <rect x="2" y="14" width="116" height="6" fill="#4c3626"/>
      <!-- Dangling Pixel Vines -->
      <g class="pv-bldg-vines">
        <rect x="18" y="14" width="3" height="12" fill="#496e39"/><rect x="21" y="20" width="2" height="6" fill="#5f8b4b"/>
        <rect x="96" y="14" width="3" height="14" fill="#496e39"/><rect x="93" y="18" width="3" height="7" fill="#5f8b4b"/>
      </g>
      <!-- Sunken Deepslate & Mossy Stone Crypt -->
      <rect x="12" y="20" width="96" height="26" fill="#313533"/>
      <rect x="16" y="22" width="10" height="6" fill="#444a46"/><rect x="92" y="24" width="12" height="6" fill="#444a46"/>
      <rect x="22" y="32" width="8" height="6" fill="#516d43"/><rect x="88" y="34" width="8" height="6" fill="#516d43"/>
      <!-- Recessed Dark Passage & Treasure Glint -->
      <rect x="34" y="24" width="52" height="22" fill="#181b1a"/>
      <rect x="38" y="26" width="44" height="20" fill="#0b0d0d"/>
      <rect x="54" y="40" width="12" height="6" fill="#644225"/><rect x="58" y="42" width="4" height="2" fill="#e2b457"/>
      <!-- Soul Flame Crypt Wall Torches -->
      <g class="pv-bldg-torch">
        <rect x="26" y="30" width="2" height="7" fill="#5a3c23"/><rect x="25" y="26" width="4" height="4" fill="#4fd1c5"/><rect x="26" y="27" width="2" height="2" fill="#ccfbf1"/>
        <rect x="92" y="30" width="2" height="7" fill="#5a3c23"/><rect x="91" y="26" width="4" height="4" fill="#4fd1c5"/><rect x="92" y="27" width="2" height="2" fill="#ccfbf1"/>
      </g>
      <!-- Iron Dungeon Gate Bars -->
      <g class="pv-bldg-gate">
        <rect x="42" y="26" width="2" height="20" fill="#5f676e"/><rect x="50" y="26" width="2" height="20" fill="#5f676e"/><rect x="68" y="26" width="2" height="20" fill="#5f676e"/><rect x="76" y="26" width="2" height="20" fill="#5f676e"/>
        <rect x="38" y="31" width="44" height="2" fill="#3f454a"/><rect x="38" y="39" width="44" height="2" fill="#3f454a"/>
      </g>
    </svg>`,
};

const META_ICO_CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
const META_ICO_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>';

function formatEventMeta(meta) {
  const parts = String(meta || '').split('·').map(s => s.trim()).filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) return `<p class="pv-event-meta"><span>${META_ICO_CAL}${esc(parts[0])}</span></p>`;
  return `<p class="pv-event-meta"><span>${META_ICO_CAL}${esc(parts[0])}</span><span>${META_ICO_PIN}${esc(parts.slice(1).join(' · '))}</span></p>`;
}

function pastHTML() {
  return `
  <section class="pv-sec pv-past pv-pin" id="past" data-sect="past">
    <div class="pv-stage pv-past-stage">
      <div class="pv-past-bg" aria-hidden="true"></div>
      <div class="pv-wrap">${head(6, 'Past events', 'Echoes in the maze', 'Events the chapter has run before PeakHacks.')}</div>
      <div class="pv-past-rail">
        <ol class="pv-past-track">
          ${PAST.map((e, i) => {
            const kind = VILLAGE_KIND[e.icon] || 'board';
            return `
          <li class="pv-event pv-bldg pv-bldg--${kind} ${e.boss ? 'is-boss' : ''}" data-kind="${kind}" data-tilt style="--i:${i}">
            <div class="pv-bldg-sky" aria-hidden="true">
              <span class="pv-bldg-num">${pad(i + 1)}</span>
              ${e.boss ? '<b class="pv-event-boss">Boss level</b>' : ''}
              ${VILLAGE_PROP[kind] || ''}
            </div>
            <div class="pv-bldg-sign">
              <p class="pv-tier">${esc(e.boss ? e.tag.replace(/^Boss level\s*·\s*/, '') : e.tag)}</p>
              <h3>${esc(e.title)}</h3>
              ${e.meta ? formatEventMeta(e.meta) : ''}
              <p class="pv-event-text">${esc(e.text)}</p>
              ${e.stats?.length ? `<ul class="pv-event-stats">${e.stats.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
            </div>
            <div class="pv-bldg-base" aria-hidden="true"></div>
          </li>`;
          }).join('')}
        </ol>
      </div>
      <div class="pv-ledge" aria-hidden="true">${slot('past', 'run', 'right', 'data-travel="run" data-sticky data-move="treadmill"')}</div>
      <div class="pv-past-foot">
        <p class="pv-past-count" aria-hidden="true"><b>01</b> / ${pad(PAST.length)}</p>
        <div class="pv-past-pips" aria-hidden="true">${PAST.map((_, i) => `<i${i === 0 ? ' class="is-active"' : ''}></i>`).join('')}</div>
      </div>
    </div>
  </section>`;
}

// Official dark-bg-ready partner logos (no text labels in marquee; hover shows brand name).
const BACKER_LOGOS = {
  'Major League Hacking': { src: 'assets/backers/mlh.svg', alt: 'Major League Hacking logo', wide: true },
  'ElevenLabs': { src: 'assets/backers/elevenlabs.svg', alt: 'ElevenLabs logo', wide: true },
  'n8n': { src: 'assets/backers/n8n.webp', alt: 'n8n logo', wide: true },
  '169Pi': { src: 'assets/backers/169pi.svg', alt: '169Pi logo', wide: true },
  'Risers Cre8': { src: 'assets/backers/riserscre8.webp', alt: 'Risers Cre8 logo', wide: false },
  'webcmd by Slab Technology': { src: 'assets/backers/webcmd.svg', alt: 'webcmd by Slab Technology logo', wide: false },
  'CipherSchools': { src: 'assets/backers/cipherschools.webp', alt: 'CipherSchools logo', wide: false },
  '.xyz': { src: 'assets/backers/xyz.svg', alt: '.xyz logo', wide: false },
  'Softgear Technologies': { src: 'assets/backers/softgear.svg', alt: 'Softgear Technologies logo', wide: true },
  'MeitY, Govt. of India': { src: 'assets/backers/meity.webp', alt: 'MeitY, Govt. of India logo', wide: true },
  'ISEA': { src: 'assets/backers/isea.webp', alt: 'ISEA logo', wide: false },
  'Devfolio': { src: 'assets/devfolio-logo.svg', alt: 'DEVFOLIO LOGO', wide: true },
};

// The chapter in numbers, and the partners of past events (two logo rows that drift
// in opposite directions, pausing on hover so tooltips read cleanly).
function legacyHTML() {
  const chip = (n, clone = false) => {
    const logo = BACKER_LOGOS[n];
    const attrs = clone ? 'aria-hidden="true"' : `tabindex="0" role="img" aria-label="${esc(n)}"`;
    const cls = logo?.wide ? 'pv-backer-logo is-wide' : 'pv-backer-logo';
    const img = logo ? `<img class="${cls}" src="${esc(logo.src)}" alt="${esc(logo.alt)}" loading="lazy" decoding="async">` : '';
    return `<span class="pv-backer" data-name="${esc(n)}" title="${esc(n)}" ${attrs}>${img}</span>`;
  };
  const half = Math.ceil(BACKERS.length / 2);
  const rowA = BACKERS.slice(0, half).map(n => chip(n, false)).join('');
  const rowAClone = BACKERS.slice(0, half).map(n => chip(n, true)).join('');
  const rowB = BACKERS.slice(half).map(n => chip(n, false)).join('');
  const rowBClone = BACKERS.slice(half).map(n => chip(n, true)).join('');
  return `
  <section class="pv-sec pv-legacy" id="legacy" data-sect="legacy">
    <div class="pv-legacy-wrap-bg" aria-hidden="true">
      <div class="pv-legacy-bg">
        <div class="pv-legacy-media"></div>
        <div class="pv-legacy-glow"></div>
        <div class="pv-legacy-fireflies">
          <i style="--x:16%;--y:60%;--d:6.4s;--sd:-.8s"></i>
          <i style="--x:27%;--y:74%;--d:7.6s;--sd:-3.1s"></i>
          <i style="--x:38%;--y:52%;--d:5.8s;--sd:-2.2s"></i>
          <i style="--x:47%;--y:82%;--d:8.2s;--sd:-5s"></i>
          <i style="--x:53%;--y:68%;--d:6.9s;--sd:-1.6s"></i>
          <i style="--x:62%;--y:48%;--d:7.1s;--sd:-4.3s"></i>
          <i style="--x:71%;--y:77%;--d:6.1s;--sd:-.3s"></i>
          <i style="--x:82%;--y:58%;--d:8.6s;--sd:-2.8s"></i>
          <i style="--x:89%;--y:72%;--d:5.4s;--sd:-3.9s"></i>
          <i style="--x:50%;--y:34%;--d:9.2s;--sd:-1.4s"></i>
        </div>
        <div class="pv-legacy-shade"></div>
      </div>
    </div>
    <div class="pv-wrap">
      ${head(7, 'Community', 'Our community', 'The chapter over the past year.')}
      <ul class="pv-legacy-stats" data-stagger>
        ${COMMUNITY.map((s, i) => `
        <li class="pv-card" data-r="up" data-tilt style="--i:${i}">
          <span class="pv-legacy-icon">${line(s.icon)}</span>
          <span class="pv-legacy-val"><b data-count>${esc(s.val)}</b><small>${esc(s.lbl)}</small></span>
          <i class="pv-legacy-bars" aria-hidden="true">${'<i></i>'.repeat(12)}</i>
        </li>`).join('')}
      </ul>
      <div class="pv-legacy-backed">
        <p class="pv-kicker" data-r="fade"><span>✦</span><i></i><b data-scramble>Backed by</b></p>
        <p class="pv-sub" data-r="up">Sponsors and partners of our past events.</p>
      </div>
    </div>
    <div class="pv-marquee" data-dir="-1" aria-label="Past partners"><div class="pv-marquee-track">${rowA}${rowAClone}${rowAClone}</div></div>
    <div class="pv-marquee" data-dir="1"><div class="pv-marquee-track">${rowB}${rowBClone}${rowBClone}</div></div>
  </section>`;
}

// A line icon for each track, from its title.
const TRACK_ICONS = [
  [/agent|ai\b|autonom/i, '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><rect x="7" y="7" width="10" height="10" rx="3"/><circle cx="10.5" cy="11" r="1"/><circle cx="13.5" cy="11" r="1"/><path d="M10 14h4"/>'],
  [/decentral|chain|zero/i, '<rect x="3" y="9" width="8" height="6" rx="3"/><rect x="13" y="9" width="8" height="6" rx="3"/><path d="M9 12h6M7 5l1.5 2M17 5l-1.5 2M7 19l1.5-2M17 19l-1.5-2"/>'],
  [/3d|spatial|web/i, '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/><path d="M8 5.3 16 9.8" opacity=".5"/>'],
  [/./, '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/><path d="M12 7v3l2 1" opacity=".6"/>'],
];
const trackIcon = title => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRACK_ICONS.find(([re]) => re.test(title))[1]}</svg>`;

const TRACK_BIOME_KEYS = ['frost', 'void', 'sky', 'woodland'];

// Layered voxel diorama art headers + matching stone trim & corner lantern/crystal per track biome.
const TRACK_SCENES = {
  frost: `<svg class="pv-quest-svg" viewBox="0 0 260 116" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="trFrostSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06162c"/><stop offset=".55" stop-color="#0d2b4e"/><stop offset="1" stop-color="#143d63"/></linearGradient>
      <radialGradient id="trFrostGlow" cx=".52" cy=".58" r=".42"><stop offset="0" stop-color="#7dd3fc" stop-opacity=".85"/><stop offset=".55" stop-color="#0284c7" stop-opacity=".28"/><stop offset="1" stop-color="#0284c7" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="260" height="116" fill="url(#trFrostSky)"/>
    <!-- Aurora & snowy mountains -->
    <polygon points="0,84 36,44 68,68 102,38 140,66 176,34 218,62 260,42 260,116 0,116" fill="#09213c"/>
    <polygon points="102,38 114,48 94,48" fill="#bae6fd"/><polygon points="176,34 190,46 164,46" fill="#bae6fd"/>
    <ellipse cx="136" cy="64" rx="84" ry="42" fill="url(#trFrostGlow)"/>
    <!-- Ice pine silhouettes -->
    <g fill="#081b31"><rect x="18" y="64" width="12" height="32"/><rect x="14" y="74" width="20" height="18"/><rect x="34" y="72" width="10" height="24"/><rect x="218" y="62" width="14" height="34"/><rect x="214" y="72" width="22" height="20"/><rect x="238" y="70" width="10" height="26"/></g>
    <!-- Frost AI Citadel -->
    <g shape-rendering="crispEdges">
      <rect x="88" y="54" width="84" height="46" fill="#0c2846"/>
      <rect x="92" y="38" width="16" height="62" fill="#123a63"/><rect x="90" y="34" width="6" height="6" fill="#7dd3fc"/><rect x="102" y="34" width="6" height="6" fill="#7dd3fc"/>
      <rect x="152" y="38" width="16" height="62" fill="#123a63"/><rect x="150" y="34" width="6" height="6" fill="#7dd3fc"/><rect x="162" y="34" width="6" height="6" fill="#7dd3fc"/>
      <rect x="112" y="24" width="36" height="76" fill="#154778"/>
      <rect x="120" y="14" width="20" height="12" fill="#1e5c96"/><rect x="126" y="8" width="8" height="8" fill="#bae6fd"/>
      <!-- Glowing Ice Windows & Core -->
      <rect x="124" y="36" width="12" height="16" fill="#0ea5e9"/><rect x="126" y="38" width="8" height="12" fill="#e0f2fe"/>
      <rect x="97" y="48" width="6" height="10" fill="#7dd3fc"/><rect x="157" y="48" width="6" height="10" fill="#7dd3fc"/>
      <rect x="122" y="66" width="16" height="28" fill="#071a2f"/><rect x="126" y="70" width="8" height="20" fill="#38bdf8"/>
      <!-- Snowy ground -->
      <rect x="0" y="94" width="260" height="22" fill="#0f2f4d"/>
      <rect x="0" y="92" width="260" height="4" fill="#7dd3fc" opacity=".65"/>
      <!-- Frost stars / particles -->
      <rect x="52" y="22" width="3" height="3" fill="#bae6fd"/><rect x="196" y="20" width="3" height="3" fill="#e0f2fe"/><rect x="74" y="54" width="2" height="2" fill="#7dd3fc"/><rect x="184" y="58" width="2" height="2" fill="#bae6fd"/>
    </g>
  </svg>`,

  void: `<svg class="pv-quest-svg" viewBox="0 0 260 116" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="trVoidSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d061c"/><stop offset=".6" stop-color="#1e1038"/><stop offset="1" stop-color="#2b144d"/></linearGradient>
      <radialGradient id="trPortalGlow" cx=".5" cy=".58" r=".42"><stop offset="0" stop-color="#e879f9" stop-opacity=".95"/><stop offset=".45" stop-color="#9333ea" stop-opacity=".48"/><stop offset="1" stop-color="#581c87" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="260" height="116" fill="url(#trVoidSky)"/>
    <polygon points="0,88 42,50 84,72 130,44 178,70 220,46 260,76 260,116 0,116" fill="#140b29"/>
    <ellipse cx="130" cy="66" rx="74" ry="44" fill="url(#trPortalGlow)"/>
    <g shape-rendering="crispEdges">
      <!-- Obsidian side pillars -->
      <rect x="46" y="42" width="14" height="58" fill="#160f24"/><rect x="48" y="46" width="4" height="8" fill="#9333ea"/>
      <rect x="200" y="44" width="14" height="56" fill="#160f24"/><rect x="206" y="50" width="4" height="8" fill="#a855f7"/>
      <!-- Ruined Nether Portal Gate -->
      <rect x="94" y="24" width="72" height="72" fill="#12091c"/>
      <rect x="98" y="28" width="64" height="64" fill="#2e1065"/>
      <rect x="104" y="34" width="52" height="58" fill="#a855f7"/>
      <rect x="110" y="40" width="40" height="52" fill="#e879f9" opacity=".88"/>
      <rect x="118" y="48" width="24" height="36" fill="#fae8ff" opacity=".65"/>
      <!-- Portal frame highlights & stone steps -->
      <rect x="94" y="24" width="12" height="6" fill="#c084fc"/><rect x="154" y="24" width="12" height="6" fill="#c084fc"/>
      <rect x="82" y="92" width="96" height="8" fill="#1c1230"/><rect x="0" y="98" width="260" height="18" fill="#130a22"/>
      <!-- Amethyst ground crystals -->
      <polygon points="24,98 30,82 36,98" fill="#c084fc"/><polygon points="222,98 228,80 236,98" fill="#a855f7"/>
      <rect x="68" y="24" width="3" height="3" fill="#f0abfc"/><rect x="186" y="26" width="3" height="3" fill="#e879f9"/><rect x="78" y="64" width="2" height="2" fill="#fae8ff"/>
    </g>
  </svg>`,

  sky: `<svg class="pv-quest-svg" viewBox="0 0 260 116" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="trSkyBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#28160c"/><stop offset=".52" stop-color="#7c3312"/><stop offset="1" stop-color="#d97706"/></linearGradient>
      <radialGradient id="trSunGlow" cx=".5" cy=".42" r=".48"><stop offset="0" stop-color="#fef08a" stop-opacity=".95"/><stop offset=".5" stop-color="#f59e0b" stop-opacity=".38"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="260" height="116" fill="url(#trSkyBg)"/>
    <ellipse cx="130" cy="48" rx="88" ry="44" fill="url(#trSunGlow)"/>
    <polygon points="0,98 48,74 102,90 162,70 218,88 260,72 260,116 0,116" fill="#451a03" opacity=".7"/>
    <g shape-rendering="crispEdges">
      <!-- Horizon clouds -->
      <rect x="18" y="34" width="40" height="8" fill="#fb923c" opacity=".55"/><rect x="198" y="28" width="44" height="8" fill="#fdba74" opacity=".5"/>
      <!-- Floating Voxel Sky Island -->
      <rect x="72" y="64" width="116" height="10" fill="#4d7c0f"/><rect x="70" y="62" width="120" height="4" fill="#84cc16"/>
      <rect x="80" y="74" width="100" height="12" fill="#57534e"/>
      <rect x="94" y="86" width="72" height="10" fill="#44403c"/>
      <rect x="112" y="96" width="36" height="10" fill="#292524"/>
      <!-- Cascading Waterfall -->
      <rect x="122" y="68" width="12" height="48" fill="#38bdf8" opacity=".88"/>
      <rect x="126" y="70" width="4" height="46" fill="#e0f2fe" opacity=".7"/>
      <!-- Sky Sanctuary Pagoda on island -->
      <rect x="108" y="42" width="34" height="20" fill="#78350f"/>
      <rect x="102" y="36" width="46" height="6" fill="#9a3412"/><rect x="110" y="30" width="30" height="6" fill="#c2410c"/>
      <rect x="120" y="48" width="10" height="10" fill="#fef08a"/>
      <!-- Bonsai tree on island -->
      <rect x="158" y="48" width="6" height="14" fill="#451a03"/>
      <rect x="148" y="36" width="24" height="14" fill="#f59e0b"/><rect x="152" y="32" width="16" height="6" fill="#fbbf24"/>
      <!-- Fireflies -->
      <rect x="64" y="46" width="3" height="3" fill="#fef08a"/><rect x="192" y="54" width="3" height="3" fill="#fde047"/>
    </g>
  </svg>`,

  woodland: `<svg class="pv-quest-svg" viewBox="0 0 260 116" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="trWoodSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071a12"/><stop offset=".58" stop-color="#113824"/><stop offset="1" stop-color="#1d5233"/></linearGradient>
      <radialGradient id="trCottageGlow" cx=".5" cy=".62" r=".42"><stop offset="0" stop-color="#fde047" stop-opacity=".75"/><stop offset=".55" stop-color="#22c55e" stop-opacity=".28"/><stop offset="1" stop-color="#15803d" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="260" height="116" fill="url(#trWoodSky)"/>
    <ellipse cx="130" cy="68" rx="88" ry="44" fill="url(#trCottageGlow)"/>
    <g shape-rendering="crispEdges">
      <!-- Pine forest backdrop -->
      <polygon points="24,96 42,36 60,96" fill="#0b2819"/><polygon points="200,96 220,32 240,96" fill="#0b2819"/>
      <rect x="14" y="58" width="22" height="38" fill="#133d27"/><rect x="226" y="56" width="22" height="40" fill="#133d27"/>
      <!-- Cozy Woodland Cottage -->
      <rect x="150" y="30" width="10" height="22" fill="#44403c"/><rect x="152" y="22" width="6" height="6" fill="#86efac" opacity=".4"/>
      <rect x="92" y="56" width="76" height="40" fill="#5c3a21"/>
      <polygon points="84,56 130,28 176,56" fill="#3b2313"/>
      <polygon points="90,56 130,32 170,56" fill="#4f301a"/>
      <!-- Glowing cottage door & windows -->
      <rect x="122" y="68" width="16" height="28" fill="#2b1708"/><rect x="125" y="72" width="10" height="12" fill="#fde047"/>
      <rect x="100" y="68" width="14" height="14" fill="#facc15"/><rect x="146" y="68" width="14" height="14" fill="#facc15"/>
      <!-- Lush mossy lawn -->
      <rect x="0" y="94" width="260" height="22" fill="#143a20"/>
      <rect x="0" y="92" width="260" height="4" fill="#4ade80" opacity=".55"/>
      <!-- Emerald fireflies -->
      <rect x="66" y="42" width="3" height="3" fill="#86efac"/><rect x="190" y="44" width="3" height="3" fill="#4ade80"/><rect x="78" y="72" width="2" height="2" fill="#bef264"/><rect x="178" y="74" width="2" height="2" fill="#86efac"/>
    </g>
  </svg>`,
};

const TRACK_ORNAMENTS = {
  frost: `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><polygon points="12,2 19,9 17,22 7,22 5,9" fill="#0284c7"/><polygon points="12,2 17,9 15,20 9,20 7,9" fill="#38bdf8"/><rect x="10" y="7" width="4" height="9" fill="#e0f2fe"/></svg>`,
  void: `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><polygon points="12,2 19,10 17,22 7,22 5,10" fill="#7e22ce"/><polygon points="12,3 17,10 15,20 9,20 7,10" fill="#c084fc"/><rect x="10" y="8" width="4" height="8" fill="#fae8ff"/></svg>`,
  sky: `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="4" width="10" height="3" fill="#44403c"/><rect x="6" y="7" width="12" height="13" fill="#78350f"/><rect x="8" y="9" width="8" height="9" fill="#f59e0b"/><rect x="10" y="11" width="4" height="5" fill="#fef08a"/><rect x="6" y="20" width="12" height="2" fill="#292524"/></svg>`,
  woodland: `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="4" width="10" height="3" fill="#292524"/><rect x="6" y="7" width="12" height="13" fill="#14532d"/><rect x="8" y="9" width="8" height="9" fill="#22c55e"/><rect x="10" y="11" width="4" height="5" fill="#dcfce7"/><rect x="6" y="20" width="12" height="2" fill="#143a20"/></svg>`,
};

function questsHTML(c) {
  return `
  <section class="pv-sec pv-quests pv-pin" id="quests" data-sect="quests">
    <div class="pv-stage pv-quests-stage">
      <div class="pv-wrap pv-quests-head">${head(8, 'Tracks', 'Choose your path', `${c.tracks.length} tracks. Pick one and forge it in a night.`)}
        ${slot('quests', 'glide', 'left', 'data-travel="fly" data-sticky data-hold-end="0.72"')}</div>
      <div class="pv-fan">
        ${c.tracks.map((t, i) => {
          const biome = TRACK_BIOME_KEYS[i] || 'frost';
          return `
        <article class="pv-quest" data-biome="${biome}" style="--i:${i};--c:${esc(t.color)}" tabindex="0">
          <div class="pv-quest-in">
            <div class="pv-quest-back" aria-hidden="true"><i></i><span>${pad(i + 1)}</span><small>Track</small></div>
            <div class="pv-quest-front">
              <div class="pv-quest-scene">
                ${TRACK_SCENES[biome]}
                <div class="pv-quest-scene-top">
                  <span class="pv-quest-badge"><span class="pv-quest-icon">${trackIcon(t.title)}</span><b>Track ${pad(i + 1)}</b></span>
                  <span class="pv-quest-n" aria-hidden="true">${pad(i + 1)}</span>
                </div>
              </div>
              <div class="pv-quest-body">
                <p class="pv-quest-k">${esc(t.tag)}</p>
                <h3>${esc(t.title)}</h3>
                <p class="pv-quest-d">${esc(t.text)}</p>
                <a class="pv-quest-go" href="#contact" data-to="contact" data-track="${esc(t.title)}">Pick this track <b aria-hidden="true">→</b></a>
              </div>
              <span class="pv-quest-gem" aria-hidden="true">${TRACK_ORNAMENTS[biome]}</span>
            </div>
          </div>
        </article>`;
        }).join('')}
      </div>
      <div class="pv-quest-dots" aria-hidden="true">${c.tracks.map(() => '<i></i>').join('')}</div>
    </div>
  </section>`;
}

function numbersHTML(c) {
  return `
  <section class="pv-sec pv-numbers" id="numbers" data-sect="numbers" aria-label="PeakHacks in numbers">
    <div class="pv-wrap">
      ${slot('numbers', 'run', 'right', 'data-travel="fly" data-move="hurdle"')}
      <ul class="pv-stats" data-stagger>${c.stats.map((s, i) => `
        <li data-r="up" style="--i:${i}"><b data-count>${esc(s.val)}</b><span>${esc(s.lbl)}</span><i></i></li>`).join('')}
      </ul>
    </div>
  </section>`;
}

const NETHER_VINE_SVG = `<svg class="pv-nether-vine" viewBox="0 0 24 20" shape-rendering="crispEdges" aria-hidden="true">
  <rect x="2" y="0" width="2" height="5" fill="#1b9c6e"/><rect x="4" y="2" width="2" height="6" fill="#2dd4bf"/>
  <rect x="6" y="0" width="2" height="4" fill="#15803d"/><rect x="5" y="7" width="2" height="5" fill="#1b9c6e"/>
  <rect x="10" y="0" width="2" height="7" fill="#22c55e"/><rect x="12" y="3" width="2" height="7" fill="#16a34a"/>
  <rect x="11" y="9" width="2" height="4" fill="#4ade80"/><rect x="16" y="0" width="2" height="6" fill="#15803d"/>
  <rect x="18" y="2" width="2" height="8" fill="#22c55e"/><rect x="17" y="10" width="2" height="4" fill="#16a34a"/>
  <rect x="20" y="0" width="2" height="5" fill="#14532d"/>
  <rect x="4" y="8" width="2" height="2" fill="#facc15"/><rect x="12" y="12" width="2" height="2" fill="#fb923c"/>
  <rect x="18" y="13" width="2" height="2" fill="#facc15"/>
</svg>`;

function contactHTML(c) {
  return `
  <section class="pv-sec pv-contact" id="contact" data-sect="contact">
    <div class="pv-contact-bg" aria-hidden="true">
      <div class="pv-contact-media">
        <img class="pv-contact-img" src="assets/contact-nether-bg.jpg" alt="" decoding="async" fetchpriority="low">
      </div>
      <div class="pv-contact-portal-glow"></div>
      <div class="pv-contact-lava-glow"></div>
      <canvas class="pv-contact-fx"></canvas>
      <div class="pv-contact-shade"></div>
    </div>
    <div class="pv-wrap pv-contact-inner">
      ${head(9, 'Contact', 'Join the run', 'Register your team, or send the organisers a message.', 'center pv-contact-head')}
      <div class="pv-contact-grid">
        <div class="pv-contact-main">
          <div class="pv-card pv-forms pv-nether-card" data-r="up">
            <span class="pv-mc-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            ${NETHER_VINE_SVG}
            <div class="pv-tabs" role="tablist" aria-label="Contact">
              <button role="tab" id="pvTabReg" aria-controls="pvPanelReg" aria-selected="true">Register</button>
              <button role="tab" id="pvTabMsg" aria-controls="pvPanelMsg" aria-selected="false" tabindex="-1">Message us</button>
              <i class="pv-tabs-ink" aria-hidden="true"></i>
            </div>
            <div class="pv-panel" id="pvPanelReg" role="tabpanel" aria-labelledby="pvTabReg"></div>
            <div class="pv-panel" id="pvPanelMsg" role="tabpanel" aria-labelledby="pvTabMsg" hidden><p class="pv-muted">Loading the message form…</p></div>
          </div>
        </div>
        <aside class="pv-contact-side">
          <div class="pv-card pv-venue pv-nether-card" data-r="up" data-tilt>
            <span class="pv-mc-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            ${NETHER_VINE_SVG}
            <p class="pv-tier">Venue</p>
            <h3>${esc(c.venue.place)}</h3>
            <p>${esc(c.venue.address)}</p>
            ${c.venue.map ? `<a class="pv-btn pv-btn-ghost pv-btn-sm pv-venue-map" href="${esc(c.venue.map)}" target="_blank" rel="noopener"><span>Open in Google Maps</span><b aria-hidden="true">↗</b></a>` : ''}
            <ul class="pv-travel">${c.venue.travel.map(t => `<li><b>${esc(t.title)}</b><span>${esc(t.text)}</span></li>`).join('')}</ul>
          </div>
          <div class="pv-faq" data-r="up"><p class="pv-tier">FAQ</p></div>
        </aside>
      </div>
    </div>
    ${slot('contact', 'idle', 'front', 'data-travel="run"')}
  </section>`;
}

function voidHTML() {
  return `
  <footer class="pv-void" id="void" data-sect="void">
    <div class="pv-pin pv-void-pin"><div class="pv-stage pv-void-stage">
      <canvas class="pv-end-canvas" aria-hidden="true"></canvas>
      ${slot('crater', 'flail', 'front', 'data-sticky data-move="crater" data-travel="jump"')}
    </div>
    <div class="pv-void-over"><div class="pv-void-over-in">
      <div class="pv-void-copy">
        <p class="pv-kicker"><span>∞</span><i></i>The way in</p>
        <h2 class="pv-h">See you inside PeakHacks</h2>
        <div class="pv-hero-cta">
          <div class="pv-devfolio-wrap"></div>
          <a class="pv-btn pv-btn-ghost" href="${esc(threeDHref())}" data-3d><span>Explore our world</span><b aria-hidden="true">◈</b></a>
        </div>
      </div>
    </div></div>
    </div>
    <div class="pv-foot">
      <div class="pv-wrap pv-foot-grid">
        <p class="pv-foot-brand"><img src="assets/favicon.png" alt="" width="28" height="28"><b>PeakHacks</b><span>Organised by Google Developer Groups on Campus, NIT Hamirpur.</span></p>
        <nav class="pv-foot-links" aria-label="Footer">${SECTIONS.map(s => `<a href="#${s.id}" data-to="${s.id}">${esc(s.label)}</a>`).join('')}<a href="${esc(threeDHref())}" data-3d>3D world</a></nav>
        <button class="pv-top" type="button" data-to="top"><span>Back to top</span><b aria-hidden="true">↑</b></button>
      </div>
    </div>
  </footer>`;
}

const NAV_ICONS = {
  about:
    '<circle cx="12" cy="12" r="9.2" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.2"/>' +
    '<circle cx="12" cy="12" r="6.8" fill="#6b3d07" opacity=".45"/>' +
    '<polygon points="15.4 8.6 13.6 13.8 8.4 15.6 10.4 10.4" fill="#fff7cc" stroke="#2c1704" stroke-width=".9" stroke-linejoin="round"/>' +
    '<circle cx="12" cy="12" r="1.2" fill="#231203"/>',
  timeline:
    '<rect x="9.5" y="2" width="5" height="2.4" rx=".8" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width=".9"/>' +
    '<path d="M16.8 5.2 18.6 3.6l1.4 1.4-1.8 1.6z" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width=".8"/>' +
    '<circle cx="12" cy="13.2" r="8.2" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.2"/>' +
    '<circle cx="12" cy="13.2" r="5.6" fill="#2b1907" opacity=".78"/>' +
    '<path d="M12 9.4v4l2.8 1.6" fill="none" stroke="#fde68a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  partners:
    '<path d="M7.5 4.2h9v5.2a4.5 4.5 0 0 1-9 0z" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.1"/>' +
    '<path d="M7.5 5.4H4.2a2.2 2.2 0 0 0 0 4.2h3.3M16.5 5.4h3.3a2.2 2.2 0 0 1 0 4.2h-3.3" fill="none" stroke="url(#pvGoldMetal)" stroke-width="1.8"/>' +
    '<rect x="10.4" y="13.8" width="3.2" height="4.2" fill="url(#pvGoldShade)" stroke="#231203" stroke-width=".9"/>' +
    '<rect x="7" y="18" width="10" height="3" rx=".8" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1"/>',
  awards:
    '<path d="M12 7.5C9.2 7.5 7.4 5.9 7.4 4.3a1.9 1.9 0 0 1 3.8 0c0 .6.4 1.6.8 3.2zM12 7.5c2.8 0 4.6-1.6 4.6-3.2a1.9 1.9 0 0 0-3.8 0c0 .6-.4 1.6-.8 3.2z" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1"/>' +
    '<rect x="3.4" y="7.8" width="17.2" height="4" rx=".8" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.1"/>' +
    '<rect x="4.8" y="11.8" width="14.4" height="8.8" rx="1" fill="url(#pvGoldShade)" stroke="#231203" stroke-width="1.1"/>' +
    '<rect x="10.4" y="7.8" width="3.2" height="12.8" fill="#5b3205" stroke="#231203" stroke-width=".8"/>',
  crew:
    '<circle cx="15.8" cy="7.8" r="3" fill="url(#pvGoldShade)" stroke="#231203" stroke-width="1"/>' +
    '<path d="M11.6 19.8v-1.6a4.2 4.2 0 0 1 8.4 0v1.6z" fill="url(#pvGoldShade)" stroke="#231203" stroke-width="1"/>' +
    '<circle cx="9.2" cy="7" r="3.4" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.1"/>' +
    '<path d="M3.2 20.4v-2.2a5.8 5.8 0 0 1 11.6 0v2.2z" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.1"/>',
  past:
    '<polygon points="12 2.4 14.9 8.3 21.4 9.2 16.7 13.8 17.8 20.3 12 17.2 6.2 20.3 7.3 13.8 2.6 9.2 9.1 8.3" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.1" stroke-linejoin="round"/>' +
    '<polygon points="12 4.6 13.8 8.8 18.2 9.4 15 12.6 15.8 17 12 14.9" fill="#fff7cc" opacity=".32"/>',
  quests:
    '<path d="M6.4 17.6C6.4 14 10 13.2 12 12s5.6-2 5.6-5.6" fill="none" stroke="#22c55e" stroke-width="2.6" stroke-linecap="round"/>' +
    '<path d="M6.4 17.6C6.4 14 10 13.2 12 12s5.6-2 5.6-5.6" fill="none" stroke="#bbf7d0" stroke-width="1" stroke-linecap="round"/>' +
    '<circle cx="6.4" cy="17.6" r="3" fill="url(#pvEmeraldFill)" stroke="#052e16" stroke-width="1"/>' +
    '<circle cx="17.6" cy="6.4" r="3" fill="url(#pvEmeraldFill)" stroke="#052e16" stroke-width="1"/>' +
    '<circle cx="12" cy="12" r="2.2" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width=".9"/>',
  contact:
    '<rect x="2.8" y="4.8" width="18.4" height="14.4" rx="1.5" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.1"/>' +
    '<path d="m3.4 5.6 8.6 6.8 8.6-6.8" fill="none" stroke="#532d04" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="m3.8 18.2 5.4-5.2M20.2 18.2l-5.4-5.2" fill="none" stroke="#754308" stroke-width="1.2"/>',
};
const navIcon = id => `<svg class="pv-nav-ico" viewBox="0 0 24 24" aria-hidden="true">${NAV_ICONS[id] || ''}</svg>`;

function barHTML() {
  const cubeIcon = '<svg class="pv-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4z"/><path d="m4 7.4 8 4.6 8-4.6M12 12v9.2"/></svg>';
  const boltIcon = '<svg class="pv-ico pv-bolt-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 4.5 13.6H11L9.8 22l9.7-12H12.8z" fill="url(#pvGoldMetal)" stroke="#231203" stroke-width="1.1" stroke-linejoin="round"/></svg>';
  const svgDefs = `
    <svg class="pv-bar-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <linearGradient id="pvGoldMetal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style="stop-color:var(--ico-hi, #fff4b8)"/>
          <stop offset="35%" style="stop-color:var(--ico-mid, #f2c043)"/>
          <stop offset="78%" style="stop-color:var(--ico-lo, #c4821a)"/>
          <stop offset="100%" style="stop-color:var(--ico-sh, #7c4b08)"/>
        </linearGradient>
        <linearGradient id="pvGoldShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style="stop-color:var(--ico-s0, #e5aa32)"/>
          <stop offset="60%" style="stop-color:var(--ico-s1, #a86a12)"/>
          <stop offset="100%" style="stop-color:var(--ico-s2, #5d3605)"/>
        </linearGradient>
        <linearGradient id="pvEmeraldFill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" style="stop-color:var(--track-hi, #bbf7d0)"/>
          <stop offset="45%" style="stop-color:var(--track-mid, #22c55e)"/>
          <stop offset="100%" style="stop-color:var(--track-lo, #065f46)"/>
        </linearGradient>
      </defs>
    </svg>`;
  const links = SECTIONS.map(s => `<a href="#${s.id}" data-to="${s.id}">${navIcon(s.id)}<span>${esc(s.label)}</span></a>`).join('');
  return `
  <header class="pv-bar is-top" id="pvBar" data-biome="snow">
    ${svgDefs}
    <i class="pv-bar-frame" aria-hidden="true"></i>
    <i class="pv-bar-trim" aria-hidden="true"></i>
    <a class="pv-brand" href="#top" data-to="top"><img class="pv-crest" src="assets/ui/peakhacks-crest.webp" alt="" width="38" height="38"><span class="pv-brand-word" data-text="PeakHacks">PeakHacks</span></a>
    <nav class="pv-nav" aria-label="Sections">${links}<i class="pv-nav-ink" aria-hidden="true"></i></nav>
    <div class="pv-bar-end">
      <a class="pv-btn pv-btn-ghost pv-btn-sm pv-hide-sm" href="${esc(threeDHref())}" data-3d><i class="pv-btn-frame" aria-hidden="true"></i><span>Explore 3D</span></a>
      <a class="pv-btn pv-btn-fire pv-btn-sm" href="#contact" data-to="contact"><i class="pv-reg-bg" aria-hidden="true"></i><i class="pv-btn-frame" aria-hidden="true"></i><i class="pv-reg-prong pv-reg-prong-t" aria-hidden="true"></i><i class="pv-reg-prong pv-reg-prong-b" aria-hidden="true"></i><i class="pv-reg-sheen" aria-hidden="true"></i>${boltIcon}<span>Register</span></a>
      <button class="pv-burger" type="button" aria-expanded="false" aria-controls="pvMenu" aria-label="Open menu"><i></i><i></i></button>
    </div>
  </header>
  <div class="pv-menu" id="pvMenu" hidden>
    <nav aria-label="Menu">${SECTIONS.map((s, i) => `<a href="#${s.id}" data-to="${s.id}" style="--i:${i}">${navIcon(s.id)}<span>${pad(i + 1)}</span><b>${esc(s.label)}</b></a>`).join('')}</nav>
    <a class="pv-btn pv-btn-ghost" href="${esc(threeDHref())}" data-3d style="--i:${SECTIONS.length}"><span>Explore our world in 3D</span>${cubeIcon}</a>
  </div>
  <div class="pv-progress" aria-hidden="true"><i></i></div>`;
}

export function build({ mail = '' } = {}) {
  const c = read();
  // The landing page already painted the hero. Use the same template on 3D fallback.
  const template = $('#pvTemplate');
  const root = $('#pv') || template.content.firstElementChild.cloneNode(true);
  const main = $('#pvMain', root);
  root.insertAdjacentHTML('afterbegin', barHTML());
  main.insertAdjacentHTML('beforeend', aboutHTML(c) + timelineHTML(c) + partnersHTML(c) + awardsHTML(c) +
    crewHTML(c) + pastHTML() + legacyHTML() + questsHTML(c) + numbersHTML(c) + contactHTML(c));
  root.insertAdjacentHTML('beforeend', voidHTML());
  $('.pv-hero [data-3d]', root).href = threeDHref();
  $('.pv-eyebrow span', root).textContent = txt($('#hero .hero-eyebrow'));
  const apply = $('.pv-devfolio-wrap', template.content);
  $('.pv-void .pv-devfolio-wrap', root).replaceWith(apply.cloneNode(true));
  const portalUrl = $('a', apply).href;
  const mark = $('svg', apply).outerHTML;
  if (!root.isConnected) ($('#appShift') || document.body).prepend(root);

  // Number the timeline cards.
  $$('.pv-tl-item .pv-num', root).forEach((el, i) => { el.textContent = pad(i + 1) + '.'; });

  // Move the live forms and FAQ items in: they keep their behaviour and ids.
  const form = $('#register form.signup');
  if (form) {
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.innerHTML = `${mark}<span>Apply with Devfolio</span><b aria-hidden="true">↗</b>`;
    const foot = form.querySelector('.mailbox-foot');
    if (foot && !foot.querySelector('.pv-devfolio-direct')) {
      const note = document.createElement('p');
      note.className = 'pv-devfolio-note';
      note.innerHTML = `Registrations run on Devfolio · <a class="pv-devfolio-direct" href="${portalUrl}" target="_blank" rel="noopener">Open portal directly ↗</a>`;
      foot.after(note);
    }
    $('#pvPanelReg', root).append(form);
  }
  const faq = $('.pv-faq', root);
  for (const d of $$('#faq details')) faq.append(d);
  messageForm($('#pvPanelMsg', root), mail);
  sponsorModal(root, mail);
  initDevfolioFallback(root);
  return { root, content: c };
}

// Keep the Devfolio Blue fallback visible unless that specific Devfolio iframe boots on an allowed host.
function initDevfolioFallback(root) {
  const wraps = $$('.pv-devfolio-wrap', root);
  if (!wraps.length) return;
  const isLocal = location.hostname === 'localhost' || location.hostname.endsWith('.localhost');
  if (isLocal) wraps.forEach(w => w.classList.add('is-devfolio-preview'));
  if (!isLocal && location.protocol !== 'https:') return;

  let hostAllowed = isLocal;
  const loadedWindows = new WeakSet();

  const tryReveal = () => {
    if (!hostAllowed) return;
    for (const w of wraps) {
      if (w.classList.contains('is-sdk-ready')) continue;
      const frame = w.querySelector('iframe.devfolio-button-iframe');
      if (frame?.contentWindow && loadedWindows.has(frame.contentWindow)) {
        setTimeout(() => w.classList.add('is-sdk-ready'), 900);
      }
    }
  };

  window.addEventListener('message', e => {
    if (e.origin === 'https://apply.devfolio.co' && e.data?.type === 'BUTTON_IFRAME_LOADED' && e.source) {
      loadedWindows.add(e.source);
      tryReveal();
    }
  });

  // Both buttons and the message listener must exist before the SDK runs.
  const sdk = document.createElement('script');
  sdk.async = true;
  sdk.src = 'https://apply.devfolio.co/v2/sdk.js';
  document.body.append(sdk);

  if (!isLocal) {
    fetch('https://api.devfolio.co/api/hackathons/peakhacks-2027', { mode: 'cors' })
      .then(() => { hostAllowed = true; tryReveal(); })
      .catch(() => { hostAllowed = false; });
  }
}

// The guestbook opens the visitor's email app (AGENTS.md "Guestbook").
function messageForm(panel, email) {
  if (!email) { panel.innerHTML = `<p class="pv-muted">Use the Register tab to reach the organisers.</p>`; return; }
  panel.innerHTML = `
    <form class="signup pv-msg">
      <input name="name" maxlength="80" required placeholder="Your name" aria-label="Your name" autocomplete="name">
      <input name="email" type="email" maxlength="120" required placeholder="Your email" aria-label="Your email" autocomplete="email">
      <textarea name="message" rows="5" maxlength="1500" required placeholder="Your message" aria-label="Your message"></textarea>
      <div class="mailbox-foot"><button class="pv-btn pv-btn-fire" type="submit"><span>Send message</span><b aria-hidden="true">→</b></button></div>
    </form>`;
  panel.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const subject = `PeakHacks: message from ${f.get('name')}`;
    const body = `${f.get('message')}\n\n${f.get('name')} <${f.get('email')}>`;
    location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}

// A themed popup for sponsor inquiries, opened from the Sponsors section's
// "Become a partner" button. Same mailto mechanism as the guestbook message
// form above — just its own fields and subject line, so organisers can tell
// sponsor inquiries apart from general messages at a glance.
function sponsorModal(root, email) {
  const dialog = document.createElement('dialog');
  dialog.className = 'pv-modal pv-sponsor-modal';
  dialog.id = 'pvSponsorModal';
  dialog.setAttribute('aria-labelledby', 'pvSponsorModalTitle');
  dialog.innerHTML = `
    <div class="pv-card pv-sponsor-card" data-tilt>
      <span class="pv-mc-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <button class="pv-modal-close" type="button" data-close-modal aria-label="Close">×</button>
      <p class="pv-kicker"><span>✦</span><i></i><b>Partner with us</b></p>
      <h3 id="pvSponsorModalTitle">Become a PeakHacks partner</h3>
      <p class="pv-muted">Tell us about your company and how you'd like to support PeakHacks 2027 — we'll get back to you.</p>
      ${email ? `
      <form class="signup pv-msg pv-sponsor-form">
        <input name="company" maxlength="120" required placeholder="Company / organisation" aria-label="Company or organisation" autocomplete="organization">
        <input name="email" type="email" maxlength="120" required placeholder="Contact email" aria-label="Contact email" autocomplete="email">
        <select name="tier" aria-label="Which tier interests you">
          <option value="">Which tier interests you?</option>
          <option>Title Partner</option>
          <option>Diamond Partner</option>
          <option>Gold Partner</option>
          <option>Silver Partner</option>
          <option>Not sure yet</option>
        </select>
        <textarea name="message" rows="4" maxlength="1500" required placeholder="How would you like to support PeakHacks?" aria-label="Your message"></textarea>
        <div class="mailbox-foot"><button class="pv-btn pv-btn-fire" type="submit"><span>Send inquiry</span><b aria-hidden="true">→</b></button></div>
      </form>` : `<p class="pv-muted">Use the Contact section to reach the organisers.</p>`}
    </div>`;
  root.append(dialog);

  const close = () => dialog.close();
  dialog.querySelector('[data-close-modal]').addEventListener('click', close);
  // A click that lands on the dialog element itself (not its card) is a click on the backdrop.
  dialog.addEventListener('click', e => { if (e.target === dialog) close(); });

  const form = dialog.querySelector('form.pv-sponsor-form');
  form?.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const company = String(f.get('company') || '').trim();
    const tier = String(f.get('tier') || '').trim();
    const subject = `PeakHacks Sponsorship: ${company}`;
    const body = `${f.get('message')}\n\n${tier ? `Interested in: ${tier}\n` : ''}${company} <${f.get('email')}>`;
    location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    close();
  });

  for (const btn of root.querySelectorAll('[data-open-sponsor-modal]')) {
    btn.addEventListener('click', () => dialog.showModal());
  }
}
