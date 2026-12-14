const puppeteer = require('puppeteer-core');
const PAGES = ['index','departments','courses','schedule','student-life','dashboard','contact'];
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--font-render-hinting=none'] });
  const page = await browser.newPage();
  const combos = [ {lang:'en',theme:'dark',w:1440,h:900,tag:'d-en'}, {lang:'ar',theme:'light',w:1440,h:900,tag:'d-ar-light'}, {lang:'en',theme:'dark',w:390,h:844,tag:'m-en'} ];
  for (const c of combos) {
    await page.setViewport({ width:c.w, height:c.h, deviceScaleFactor:1 });
    await page.evaluateOnNewDocument((l,th)=>{ localStorage.setItem('campushub.lang',l); localStorage.setItem('campushub.theme',th); localStorage.setItem('campushub.onboarding','true'); }, c.lang, c.theme);
    for (const name of PAGES) {
      await page.goto('http://localhost:8123/'+name+'.html', { waitUntil:'networkidle2' });
      await new Promise(r=>setTimeout(r,700));
      await page.screenshot({ path:'/downloads/shots/'+c.tag+'-'+name+'.png' });
    }
  }
  // one full page capture of the home page
  await page.setViewport({ width:1440, height:900 });
  await page.evaluateOnNewDocument(()=>{ localStorage.setItem('campushub.lang','en'); localStorage.setItem('campushub.theme','dark'); localStorage.setItem('campushub.onboarding','true'); });
  await page.goto('http://localhost:8123/index.html', { waitUntil:'networkidle2' });
  await new Promise(r=>setTimeout(r,900));
  await page.screenshot({ path:'/downloads/shots/full-index.png', fullPage:true });
  await browser.close();
  console.log('shots done');
})();
