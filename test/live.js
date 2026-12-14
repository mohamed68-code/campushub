const puppeteer = require('puppeteer-core');
const PAGES = ['index','departments','courses','schedule','student-life','dashboard','contact'];
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto('https://mohamed68-code.github.io/campushub/', { waitUntil:'networkidle2' });
  await page.evaluate(() => { localStorage.setItem('campushub.onboarding','true'); });
  const out = [];
  for (const name of PAGES) {
    const url = 'https://mohamed68-code.github.io/campushub/' + (name === 'index' ? '' : name + '.html');
    const resp = await page.goto(url, { waitUntil:'networkidle2', timeout: 45000 });
    await new Promise(r => setTimeout(r, 600));
    const info = await page.evaluate(() => ({
      title: document.title,
      h1: (document.querySelector('h1') || {}).textContent,
      cssLoaded: getComputedStyle(document.body).backgroundColor,
      jsLoaded: typeof window.CampusI18n !== 'undefined' && typeof window.CampusUI !== 'undefined',
      imgs: Array.from(document.images).filter(i => !(i.complete && i.naturalWidth>0)).length,
      courses: document.querySelectorAll('.course-row').length,
      depts: document.querySelectorAll('.dept-row').length
    }));
    out.push({ page: name, status: resp.status(), ...info, h1: (info.h1||'').trim().slice(0,40) });
    if (name === 'index' || name === 'courses') await page.screenshot({ path: '/downloads/shots/live-' + name + '.png' });
  }
  console.log(JSON.stringify(out, null, 1));
  console.log('errors:', JSON.stringify(errs.slice(0,5)));
  await browser.close();
})();
