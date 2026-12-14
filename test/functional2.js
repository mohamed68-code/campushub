const puppeteer = require('puppeteer-core');
const fs = require('fs');
const BASE = 'http://localhost:8123/';
const PAGES = ['index','departments','courses','schedule','student-life','dashboard','contact'];
const results = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? ' :: ' + JSON.stringify(detail) : '')); }

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars'] });
  const errors = [];

  async function fresh(opts = {}) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.setViewport({ width: opts.width || 1440, height: opts.height || 900 });
    await page.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' });
    await page.evaluate((o) => {
      localStorage.clear();
      localStorage.setItem('campushub.lang', o.lang || 'en');
      localStorage.setItem('campushub.theme', o.theme || 'dark');
      localStorage.setItem('campushub.onboarding', o.onboarding === false ? 'false' : 'true');
      if (o.enrollments) localStorage.setItem('campushub.enrollments', JSON.stringify(o.enrollments));
    }, opts);
    return { page, ctx };
  }

  // ---- 1. enrolment persistence & duplicates ----
  {
    const { page, ctx } = await fresh();
    await page.goto(BASE + 'courses.html', { waitUntil: 'networkidle2' }); await wait(600);
    await page.click('.course-row [data-enroll]'); await wait(300);
    const afterClick = await page.evaluate(() => JSON.parse(localStorage.getItem('campushub.enrollments') || '[]'));
    await page.reload({ waitUntil: 'networkidle2' }); await wait(600);
    const afterReload = await page.evaluate(() => ({
      stored: JSON.parse(localStorage.getItem('campushub.enrollments') || '[]'),
      badge: document.getElementById('enrolledCount').textContent,
      label: document.querySelector('.course-row [data-enroll]').textContent.trim(),
      cls: document.querySelector('.course-row').className
    }));
    check('enrolment persists after reload', afterClick.length === 1 && afterReload.stored.length === 1 && afterReload.badge === '1', { afterClick, afterReload });
    check('enrolled row is marked', /is-enrolled/.test(afterReload.cls) && /Enrolled/.test(afterReload.label), afterReload);

    const dup = await page.evaluate(() => {
      const api = window.CampusCourses;
      const first = api.enroll('cs-301');
      const second = api.enroll('cs-410');
      return { first, second, stored: JSON.parse(localStorage.getItem('campushub.enrollments') || '[]') };
    });
    check('duplicate enrolment refused', dup.first === false && dup.second === true && dup.stored.length === 2, dup);

    await page.goto(BASE + 'dashboard.html', { waitUntil: 'networkidle2' }); await wait(700);
    const dash = await page.evaluate(() => ({
      items: document.querySelectorAll('.enrolled-item').length,
      statCourses: document.getElementById('statCourses').textContent,
      statCredits: document.getElementById('statCredits').textContent,
      empty: document.getElementById('enrolledEmpty').hidden
    }));
    check('dashboard lists the enrolled courses', dash.items === 2 && dash.empty === true, dash);
    check('dashboard totals credits', dash.statCredits === '6' && dash.statCourses === '2', dash);

    await page.evaluate(() => document.querySelector('.enrolled-item .drop').click()); await wait(300);
    const dropped = await page.evaluate(() => ({ items: document.querySelectorAll('.enrolled-item').length, stored: JSON.parse(localStorage.getItem('campushub.enrollments') || '[]') }));
    check('dropping a course updates list + storage', dropped.items === 1 && dropped.stored.length === 1, dropped);
    await ctx.close();
  }

  // ---- 2. GPA persistence ----
  {
    const { page, ctx } = await fresh();
    await page.goto(BASE + 'dashboard.html', { waitUntil: 'networkidle2' }); await wait(600);
    await page.evaluate(() => {
      const rows = document.querySelectorAll('#gpaRows .gpa-row:not(.is-head)');
      rows.forEach(r => r.remove());
      document.getElementById('gpaAdd').click();
      document.getElementById('gpaAdd').click();
      const all = document.querySelectorAll('#gpaRows .gpa-row:not(.is-head)');
      all[0].querySelector('.gpa-credits').value = '3';
      all[0].querySelector('.gpa-grade').value = 'A';
      all[1].querySelector('.gpa-credits').value = '4';
      all[1].querySelector('.gpa-grade').value = 'B';
      document.getElementById('gpaCalc').click();
    });
    await wait(300);
    const before = await page.evaluate(() => document.getElementById('gpaValue').textContent);
    await page.click('#gpaSave'); await wait(250);
    await page.reload({ waitUntil: 'networkidle2' }); await wait(700);
    const after = await page.evaluate(() => ({
      rows: document.querySelectorAll('#gpaRows .gpa-row:not(.is-head)').length,
      value: document.getElementById('gpaValue').textContent,
      stat: document.getElementById('statGpa').textContent
    }));
    check('GPA saved and restored after reload', before === '3.43' && after.rows === 2 && after.value === '3.43', { before, after });
    check('GPA feeds the dashboard stat', after.stat === '3.43', after.stat);

    await page.click('#gpaReset'); await wait(300);
    const reset = await page.evaluate(() => ({ rows: document.querySelectorAll('#gpaRows .gpa-row:not(.is-head)').length, stored: localStorage.getItem('campushub.gpa'), value: document.getElementById('gpaValue').textContent }));
    check('GPA reset clears rows and storage', reset.rows === 3 && reset.stored === null && reset.value === '—', reset);
    await ctx.close();
  }

  // ---- 3. form validation ----
  {
    const { page, ctx } = await fresh();
    await page.goto(BASE + 'contact.html', { waitUntil: 'networkidle2' }); await wait(500);
    await page.click('#registrationForm button[type="submit"]'); await wait(300);
    const empty = await page.evaluate(() => ({ invalid: document.querySelectorAll('#registrationForm .field.invalid').length, err: document.getElementById('fullNameError').textContent.trim() }));
    check('empty form blocked with per-field errors', empty.invalid >= 8 && empty.err.length > 0, empty);

    await page.evaluate(() => {
      const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
      set('fullName', 'Mohamed Esam'); set('email', 'bad@@mail'); set('password', 'short'); set('message', 'too short');
      document.querySelector('#registrationForm button[type="submit"]').click();
    });
    await wait(250);
    const bad = await page.evaluate(() => ({ email: document.getElementById('emailError').textContent.trim(), pass: document.getElementById('passwordError').textContent.trim(), msg: document.getElementById('messageError').textContent.trim() }));
    check('invalid email rejected', bad.email.length > 0 && /email/i.test(bad.email), bad.email);
    check('weak password rejected', /8 characters/.test(bad.pass), bad.pass);
    check('short message rejected', bad.msg.length > 0, bad.msg);

    await page.evaluate(() => {
      const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
      set('email', 'student@university.edu'); set('password', 'Passw0rd123'); set('studentId', '2023-CS-0417');
      set('message', 'I would like to join the computer science department this semester.');
      document.getElementById('department').value = 'cs'; document.getElementById('department').dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('level').value = '3'; document.getElementById('level').dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('input[name="studyMode"][value="campus"]').click();
      document.querySelector('input[name="interests"][value="web"]').click();
      document.getElementById('terms').click();
    });
    await wait(200);
    await page.click('#registrationForm button[type="submit"]'); await wait(400);
    const ok = await page.evaluate(() => ({
      status: document.getElementById('formStatus').className,
      text: document.getElementById('formStatus').textContent.trim().slice(0, 50),
      rec: JSON.parse(localStorage.getItem('campushub.registration') || 'null'),
      cleared: document.getElementById('fullName').value
    }));
    check('valid form shows a success confirmation', /is-visible/.test(ok.status) && /ok/.test(ok.status), ok.status);
    check('success message names the student', ok.rec && ok.rec.fullName === 'Mohamed Esam', ok.text);
    check('form clears after success', ok.cleared === '', ok.cleared);
    check('password never stored', ok.rec && !('password' in ok.rec) && ok.rec.hasPassword === true, ok.rec && Object.keys(ok.rec));

    await page.evaluate(() => { const el = document.getElementById('studentId'); el.value = 'WRONG'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.evaluate(() => { document.querySelector('#registrationForm button[type="submit"]').click(); });
    await wait(250);
    const sid = await page.evaluate(() => document.getElementById('studentIdError').textContent.trim());
    check('student ID pattern enforced', sid.length > 0, sid);
    await ctx.close();
  }

  // ---- 4. language + theme across every page ----
  {
    const { page, ctx } = await fresh({ lang: 'ar', theme: 'light' });
    let allArabic = true; const detail = [];
    for (const name of PAGES) {
      await page.goto(BASE + name + '.html', { waitUntil: 'networkidle2' }); await wait(350);
      const t = await page.evaluate(() => {
        const h1 = document.querySelector('h1');
        const latin = Array.from(document.querySelectorAll('[data-i18n]'))
          .filter(el => /^[A-Za-z][A-Za-z ,.'-]{8,}$/.test(el.textContent.trim()))
          .map(el => el.getAttribute('data-i18n'));
        return { lang: document.documentElement.lang, dir: document.documentElement.dir, theme: document.documentElement.getAttribute('data-theme'), arabicH1: /[\u0600-\u06FF]/.test(h1.textContent), latin: latin.slice(0, 4) };
      });
      const ok = t.lang === 'ar' && t.dir === 'rtl' && t.theme === 'light' && t.arabicH1 && t.latin.length === 0;
      if (!ok) { allArabic = false; detail.push({ page: name, ...t }); }
    }
    check('every page renders Arabic RTL in light theme', allArabic, detail);

    await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' }); await wait(400);
    await page.click('#langToggle'); await wait(300);
    await page.click('#themeToggle'); await wait(300);
    const live = await page.evaluate(() => ({ lang: document.documentElement.lang, theme: document.documentElement.getAttribute('data-theme'), nav: document.querySelector('.nav-menu a').textContent.trim() }));
    await page.reload({ waitUntil: 'networkidle2' }); await wait(500);
    const afterReload = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, theme: document.documentElement.getAttribute('data-theme') }));
    check('live switch to EN + dark works', live.lang === 'en' && live.theme === 'dark' && /Home/.test(live.nav), live);
    check('language + theme persist after reload', afterReload.lang === 'en' && afterReload.dir === 'ltr' && afterReload.theme === 'dark', afterReload);

    await page.goto(BASE + 'courses.html', { waitUntil: 'networkidle2' }); await wait(500);
    await page.click('#langToggle'); await wait(400);
    const dyn = await page.evaluate(() => ({
      title: document.querySelector('.course-row h3').textContent.trim(),
      enroll: document.querySelector('.course-row [data-enroll]').textContent.trim(),
      count: document.getElementById('courseCount').textContent.trim()
    }));
    check('catalog re-renders in Arabic', /[\u0600-\u06FF]/.test(dyn.title) && /[\u0600-\u06FF]/.test(dyn.enroll), dyn);
    await ctx.close();
  }

  // ---- 5. assistant ----
  {
    const { page, ctx } = await fresh();
    await page.goto(BASE + 'dashboard.html', { waitUntil: 'networkidle2' }); await wait(600);
    await page.click('.assistant-fab'); await wait(800);
    const open = await page.evaluate(() => ({
      open: document.querySelector('.assistant-panel').classList.contains('is-open'),
      msgs: Array.from(document.querySelectorAll('.chat-log .msg')).map(m => m.textContent.trim().slice(0, 30)),
      quick: Array.from(document.querySelectorAll('.quick-actions button')).map(b => b.textContent.trim())
    }));
    check('assistant opens with welcome + page-aware intro', open.open && open.msgs.length === 2 && /dashboard/i.test(open.msgs[1]), open);

    await page.evaluate(() => { const i = document.getElementById('chatInput'); i.value = 'how does the gpa calculator work'; document.getElementById('chatForm').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); });
    await wait(1100);
    const answer = await page.evaluate(() => Array.from(document.querySelectorAll('.chat-log .msg.bot')).map(m => m.textContent.trim()).slice(-1)[0]);
    check('assistant answers a typed question', answer && /GPA|credits/i.test(answer) && answer.length > 60, answer && answer.slice(0, 70));

    // a quick action that performs an action (not a navigation)
    await page.evaluate(() => { const i = document.getElementById('chatInput'); i.value = 'change the theme please'; document.getElementById('chatForm').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); });
    await wait(1200);
    const themed = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    check('assistant action really toggles the theme', themed === 'light', themed);

    // Arabic answer that does not navigate
    await page.evaluate(() => window.CampusI18n.setLang('ar')); await wait(300);
    await page.evaluate(() => { const i = document.getElementById('chatInput'); i.value = 'مين انت'; document.getElementById('chatForm').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); });
    await wait(1200);
    const arAnswer = await page.evaluate(() => Array.from(document.querySelectorAll('.chat-log .msg.bot')).map(m => m.textContent.trim()).slice(-1)[0]);
    check('assistant answers in Arabic', arAnswer && /[\u0600-\u06FF]/.test(arAnswer), arAnswer && arAnswer.slice(0, 50));

    // a guiding answer navigates to the right page
    await page.evaluate(() => { const i = document.getElementById('chatInput'); i.value = 'كورسات'; document.getElementById('chatForm').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); });
    await wait(1800);
    const guided = await page.evaluate(() => location.pathname).catch(() => 'navigating');
    check('assistant guides to the courses page', /courses\.html/.test(guided), guided);
    await ctx.close();
  }

  // ---- 6. onboarding ----
  {
    const { page, ctx } = await fresh({ onboarding: false });
    await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' });
    await wait(2300);
    const shown = await page.evaluate(() => ({ open: document.querySelector('.onboarding').classList.contains('is-open'), steps: document.querySelectorAll('.onb-step').length }));
    check('first-visit onboarding appears once', shown.open && shown.steps === 4, shown);
    await page.evaluate(() => document.querySelector('[data-onb="next"]').click()); await wait(200);
    const step = await page.evaluate(() => Array.from(document.querySelectorAll('.onb-step')).findIndex(s => s.classList.contains('is-active')));
    check('onboarding moves to step 2', step === 1, step);
    await page.evaluate(() => document.querySelector('[data-onb="skip"]').click()); await wait(300);
    await page.reload({ waitUntil: 'networkidle2' }); await wait(2200);
    const repeat = await page.evaluate(() => document.querySelector('.onboarding').classList.contains('is-open'));
    check('onboarding remembered and not repeated', repeat === false, repeat);
    await ctx.close();
  }

  // ---- 7. mobile ----
  {
    const { page, ctx } = await fresh({ width: 390, height: 844 });
    const overflow = [];
    for (const name of PAGES) {
      await page.goto(BASE + name + '.html', { waitUntil: 'networkidle2' }); await wait(400);
      const o = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const bad = [];
        document.querySelectorAll('body *').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.right > w + 2 && getComputedStyle(el).position !== 'fixed' && !el.closest('.table-wrap, .club-strip')) bad.push(el.tagName + '.' + (el.className || '').toString().slice(0, 24));
        });
        return { scrollW: document.documentElement.scrollWidth, w, bad: bad.slice(0, 4) };
      });
      if (o.scrollW > o.w + 2) overflow.push({ page: name, ...o });
    }
    check('no horizontal overflow at 390px', overflow.length === 0, overflow);
    await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' }); await wait(500);
    await page.click('#navToggle'); await wait(400);
    const nav = await page.evaluate(() => ({ open: document.getElementById('navMenu').classList.contains('is-open'), vis: getComputedStyle(document.getElementById('navMenu')).visibility }));
    check('mobile menu opens', nav.open && nav.vis === 'visible', nav);
    await page.click('#navMenu a[href="courses.html"]'); await wait(900);
    const landed = await page.evaluate(() => location.pathname);
    check('mobile menu link navigates', /courses\.html/.test(landed), landed);
    await ctx.close();
  }

  // ---- 8. schedule + student life ----
  {
    const { page, ctx } = await fresh();
    await page.goto(BASE + 'schedule.html', { waitUntil: 'networkidle2' }); await wait(600);
    const s = await page.evaluate(() => ({
      today: document.querySelectorAll('#timetable .is-today').length,
      next: document.getElementById('nextClassName').textContent.trim(),
      count: document.getElementById('nextCount').textContent.trim(),
      rowspan: document.querySelectorAll('#timetable td[rowspan]').length,
      colspan: document.querySelectorAll('#timetable td[colspan],#timetable th[colspan]').length,
      examRows: document.querySelectorAll('.exams tbody tr').length
    }));
    check('timetable highlights today and shows next class', s.today > 0 && s.next.length > 3 && s.count.length > 0, s);
    check('tables demonstrate rowspan + colspan', s.rowspan >= 2 && s.colspan >= 2 && s.examRows === 5, s);

    await page.goto(BASE + 'student-life.html', { waitUntil: 'networkidle2' }); await wait(600);
    await page.evaluate(() => { document.querySelector('[data-club]').click(); document.querySelector('[data-event]').click(); });
    await wait(300);
    const life = await page.evaluate(() => ({
      clubs: JSON.parse(localStorage.getItem('campushub.clubs') || '[]'),
      events: JSON.parse(localStorage.getItem('campushub.events') || '[]'),
      clubLabel: document.querySelector('[data-club]').textContent.trim(),
      eventLabel: document.querySelector('[data-event]').textContent.trim(),
      video: !!document.querySelector('video source'),
      iframe: !!document.querySelector('iframe')
    }));
    check('club join and event registration save', life.clubs.length === 1 && life.events.length === 1 && /Joined/.test(life.clubLabel) && /Registered/.test(life.eventLabel), life);
    check('video and iframe present', life.video && life.iframe, life);
    await page.reload({ waitUntil: 'networkidle2' }); await wait(600);
    const lifeAfter = await page.evaluate(() => ({ label: document.querySelector('[data-club]').textContent.trim(), reg: document.querySelector('[data-event]').textContent.trim() }));
    check('club/event state survives reload', /Joined/.test(lifeAfter.label) && /Registered/.test(lifeAfter.reg), lifeAfter);
    await ctx.close();
  }

  // ---- 9. newsletter ----
  {
    const { page, ctx } = await fresh();
    await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' }); await wait(500);
    await page.evaluate(() => { const i = document.getElementById('newsletterEmail'); i.value = 'bad'; document.getElementById('newsletterForm').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); });
    await wait(300);
    const badMail = await page.evaluate(() => document.querySelector('.toast') ? document.querySelector('.toast').textContent : '');
    await page.evaluate(() => { const i = document.getElementById('newsletterEmail'); i.value = 'me@example.com'; document.getElementById('newsletterForm').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); });
    await wait(300);
    const goodMail = await page.evaluate(() => ({ toasts: document.querySelectorAll('.toast').length, stored: localStorage.getItem('campushub.newsletter') }));
    check('newsletter rejects bad email', /valid|صحيح/i.test(badMail), badMail);
    check('newsletter accepts good email', goodMail.stored === '"me@example.com"', goodMail);
    await ctx.close();
  }

  const jsErrors = errors.filter(e => !/favicon/.test(e));
  check('no JavaScript errors across the run', jsErrors.length === 0, jsErrors.slice(0, 8));

  await browser.close();
  fs.writeFileSync('/downloads/shots/functional2.json', JSON.stringify(results, null, 2));
  const failed = results.filter(r => !r.pass);
  console.log('\n==== ' + (results.length - failed.length) + '/' + results.length + ' passed ====');
  if (failed.length) console.log('FAILURES:\n' + failed.map(f => '- ' + f.name + ' :: ' + JSON.stringify(f.detail)).join('\n'));
})();
