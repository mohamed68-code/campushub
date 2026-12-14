const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox','--disable-dev-shm-usage'] });
  const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto('https://mohamed68-code.github.io/campushub/courses.html', { waitUntil:'networkidle2' });
  await new Promise(r=>setTimeout(r,900));
  const c = await p.evaluate(() => ({ rows: document.querySelectorAll('.course-row').length, count: (document.getElementById('courseCount')||{}).textContent }));
  await p.goto('https://mohamed68-code.github.io/campushub/departments.html', { waitUntil:'networkidle2' });
  await new Promise(r=>setTimeout(r,900));
  const d = await p.evaluate(() => ({ rows: document.querySelectorAll('.dept-row').length }));
  console.log('courses:', JSON.stringify(c), 'departments:', JSON.stringify(d));
  await b.close();
})();
