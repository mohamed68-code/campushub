const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars'] });
  const p = await b.newPage();
  async function shot(name, w, h, lang, scroll) {
    await p.setViewport({ width:w, height:h });
    await p.goto('http://localhost:8123/index.html', { waitUntil:'domcontentloaded' });
    await p.evaluate((l) => { localStorage.clear(); localStorage.setItem('campushub.lang', l); localStorage.setItem('campushub.theme','dark'); localStorage.setItem('campushub.onboarding','true'); }, lang);
    await p.goto('http://localhost:8123/' + (name.startsWith('schedule') ? 'schedule.html' : 'index.html'), { waitUntil:'networkidle2' });
    await new Promise(r=>setTimeout(r,1100));
    if (scroll) { await p.evaluate((s) => window.scrollTo(0, s), scroll); await new Promise(r=>setTimeout(r,600)); }
    await p.screenshot({ path:'/downloads/shots/' + name + '.png' });
    console.log('shot', name);
  }
  await shot('fix-schedule-1440', 1440, 900, 'en', 0);
  await shot('fix-schedule-1280', 1280, 860, 'en', 0);
  await shot('fix-home-390-en', 390, 844, 'en', 0);
  await shot('fix-home-390-ar', 390, 844, 'ar', 0);
  await b.close();
})();
