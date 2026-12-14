const puppeteer = require('puppeteer-core');
const fs = require('fs');

const BASE = 'http://localhost:8123/';
const PAGES = ['index', 'departments', 'courses', 'schedule', 'student-life', 'dashboard', 'contact'];
const LANGS = ['en', 'ar'];
const THEMES = ['dark', 'light'];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--hide-scrollbars']
  });
  const report = { consoleErrors: [], pageErrors: [], failedRequests: [], images: [], links: [], pages: [] };

  const page = await browser.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') { report.consoleErrors.push({ url: page.url(), text: msg.text() }); }
  });
  page.on('pageerror', (err) => report.pageErrors.push({ url: page.url(), text: String(err) }));
  page.on('requestfailed', (req) => report.failedRequests.push({ url: req.url(), error: req.failure() && req.failure().errorText }));

  // ---- every page: load, images, links, console
  for (const name of PAGES) {
    await page.goto(BASE + name + '.html', { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 450));

    const info = await page.evaluate(() => {
      const imgs = Array.from(document.images).map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth }));
      const links = Array.from(document.querySelectorAll('a[href]')).map(a => a.getAttribute('href'));
      const missingI18n = [];
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (!el.textContent.trim()) missingI18n.push(key);
      });
      return {
        title: document.title,
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        theme: document.documentElement.getAttribute('data-theme'),
        imgs, links, missingI18n,
        h1: document.querySelectorAll('h1').length,
        brokenAnchors: links.filter(h => h.startsWith('#') && h.length > 1 && !document.querySelector(h))
      };
    });
    report.images.push(...info.imgs.filter(i => !i.ok).map(i => ({ page: name, ...i })));
    report.links.push(...info.brokenAnchors.map(h => ({ page: name, href: h })));
    report.pages.push({ page: name, title: info.title, lang: info.lang, dir: info.dir, theme: info.theme, h1: info.h1, missingI18n: info.missingI18n });

    // link targets resolve
    for (const href of [...new Set(info.links)]) {
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto') || href.startsWith('tel')) continue;
      const file = href.split('#')[0];
      if (!fs.existsSync('/downloads/CampusHub/' + file)) report.links.push({ page: name, href, missing: true });
    }
  }

  await browser.close();
  fs.writeFileSync('/downloads/shots/smoke.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    consoleErrors: report.consoleErrors.length,
    pageErrors: report.pageErrors.length,
    failedRequests: report.failedRequests.length,
    brokenImages: report.images.length,
    brokenLinks: report.links.length
  }, null, 2));
  console.log('consoleErrors:', JSON.stringify(report.consoleErrors.slice(0, 12), null, 1));
  console.log('pageErrors:', JSON.stringify(report.pageErrors.slice(0, 12), null, 1));
  console.log('failedRequests:', JSON.stringify(report.failedRequests.slice(0, 12), null, 1));
  console.log('brokenImages:', JSON.stringify(report.images.slice(0, 12), null, 1));
  console.log('brokenLinks:', JSON.stringify(report.links.slice(0, 12), null, 1));
  console.log('missingI18n:', JSON.stringify(report.pages.filter(p => p.missingI18n && p.missingI18n.length), null, 1));
})();
