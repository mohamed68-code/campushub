const puppeteer = require('puppeteer-core');
const BASE = 'http://localhost:8123/';
const wait = ms => new Promise(r => setTimeout(r, ms));
const out = [];
function log(name, pass, detail) { out.push({ name, pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + ' :: ' + JSON.stringify(detail)); }

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));

  async function prep(width, height, lang) {
    await page.setViewport({ width, height });
    await page.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' });
    await page.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem('campushub.lang', l);
      localStorage.setItem('campushub.theme', 'dark');
      localStorage.setItem('campushub.onboarding', 'true');
    }, lang);
  }

  // ---- schedule fits at desktop widths ----
  for (const w of [1440, 1280, 1080]) {
    await prep(w, 900, 'en');
    await page.goto(BASE + 'schedule.html', { waitUntil: 'networkidle2' });
    await wait(700);
    const fit = await page.evaluate(() => {
      const wrap = document.querySelector('.sched-main .table-wrap');
      const table = document.getElementById('timetable');
      const wrapR = wrap.getBoundingClientRect();
      const tableR = table.getBoundingClientRect();
      const lastTh = document.querySelector('#timetable thead th[data-day="4"]');
      const thR = lastTh.getBoundingClientRect();
      return {
        wrapW: Math.round(wrapR.width),
        tableW: Math.round(tableR.width),
        overflowPx: Math.round(tableR.right - wrapR.right),
        scrollable: wrap.scrollWidth > wrap.clientWidth + 1,
        lastHeader: lastTh.textContent.trim(),
        lastHeaderInside: Math.round(thR.right) <= Math.round(wrapR.right) + 1,
        hintShown: getComputedStyle(document.querySelector('.table-scroll-hint')).display !== 'none'
      };
    });
    log('schedule table fits its card at ' + w, fit.overflowPx <= 1 && fit.lastHeaderInside, fit);
  }

  // ---- 390: scrolls inside a styled wrapper, hint visible ----
  await prep(390, 844, 'en');
  await page.goto(BASE + 'schedule.html', { waitUntil: 'networkidle2' });
  await wait(700);
  const narrow = await page.evaluate(() => {
    const wrap = document.querySelector('.sched-main .table-wrap');
    return {
      scrollable: wrap.scrollWidth > wrap.clientWidth + 1,
      hintShown: getComputedStyle(document.querySelector('.table-scroll-hint')).display !== 'none',
      pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    };
  });
  log('schedule scrolls inside the card at 390 with a visible hint', narrow.scrollable && narrow.hintShown && !narrow.pageOverflow, narrow);

  // ---- 390 home: orb must not cover hero text (en + ar) ----
  for (const lang of ['en', 'ar']) {
    await prep(390, 844, lang);
    await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' });
    await wait(1400);
    const atTop = await page.evaluate(() => {
      const fab = document.querySelector('.assistant-fab');
      const para = document.querySelector('.hero-text');
      const fabR = fab.getBoundingClientRect();
      const pR = para.getBoundingClientRect();
      const opacity = parseFloat(getComputedStyle(fab).opacity);
      const geometric = !(fabR.right < pR.left || fabR.left > pR.right || fabR.bottom < pR.top || fabR.top > pR.bottom);
      // It only matters if the orb is actually painted over the paragraph.
      const overlap = geometric && opacity > 0.05;
      return { fabOpacity: opacity, geometricOverlap: geometric, paintedOverlap: overlap, fabVisible: fab.classList.contains('is-visible') };
    });
    log('orb hidden over the hero paragraph at 390 (' + lang + ')', atTop.paintedOverlap === false && atTop.fabOpacity === 0, atTop);

    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.2));
    await wait(700);
    const afterScroll = await page.evaluate(() => {
      const fab = document.querySelector('.assistant-fab');
      return { visible: fab.classList.contains('is-visible'), opacity: getComputedStyle(fab).opacity };
    });
    log('orb appears after scrolling past the hero at 390 (' + lang + ')', afterScroll.visible && afterScroll.opacity === '1', afterScroll);
  }

  // ---- the orb still opens the assistant on a phone ----
  await prep(390, 844, 'en');
  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' });
  await wait(1200);
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.2));
  await wait(600);
  await page.click('.assistant-fab');
  await wait(900);
  const panel = await page.evaluate(() => document.querySelector('.assistant-panel').classList.contains('is-open'));
  log('orb opens the assistant on a phone', panel === true, panel);

  // ---- desktop orb unchanged ----
  await prep(1440, 900, 'en');
  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' });
  await wait(900);
  const desk = await page.evaluate(() => {
    const fab = document.querySelector('.assistant-fab');
    return { opacity: getComputedStyle(fab).opacity, w: Math.round(fab.getBoundingClientRect().width) };
  });
  log('desktop orb still visible at full size', desk.opacity === '1' && desk.w === 62, desk);

  console.log('errors:', JSON.stringify(errs.slice(0, 4)));
  await browser.close();
  const failed = out.filter(o => !o.pass);
  console.log('==== ' + (out.length - failed.length) + '/' + out.length + ' passed ====');
})();
