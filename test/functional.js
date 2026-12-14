const puppeteer = require('puppeteer-core');
const fs = require('fs');
const BASE = 'http://localhost:8123/';
const PAGES = ['index','departments','courses','schedule','student-life','dashboard','contact'];
const results = [];
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + JSON.stringify(detail) : '')); }
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  const seed = async (extra = {}) => {
    await page.evaluateOnNewDocument((o) => {
      localStorage.setItem('campushub.lang', o.lang || 'en');
      localStorage.setItem('campushub.theme', o.theme || 'dark');
      localStorage.setItem('campushub.onboarding', 'true');
      localStorage.removeItem('campushub.enrollments');
      localStorage.removeItem('campushub.gpa');
      localStorage.removeItem('campushub.registration');
    }, extra);
  };

  // ---------- 1. overflow at three widths ----------
  for (const w of [390, 768, 1440]) {
    await page.setViewport({ width: w, height: 900 });
    for (const name of PAGES) {
      await seed();
      await page.goto(BASE + name + '.html', { waitUntil: 'networkidle2' });
      await wait(500);
      const over = await page.evaluate(() => {
        const docW = document.documentElement.clientWidth;
        const out = [];
        document.querySelectorAll('body *').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && (r.right > docW + 2 || r.left < -2)) {
            const style = getComputedStyle(el);
            if (style.position === 'fixed') return;
            if (el.closest('.table-wrap, .club-strip')) return;
            out.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40), right: Math.round(r.right), left: Math.round(r.left) });
          }
        });
        return { scrollW: document.documentElement.scrollWidth, docW, sample: out.slice(0, 6) };
      });
      check(`no horizontal overflow ${name}@${w}`, over.scrollW <= over.docW + 2, over.scrollW > over.docW + 2 ? over : undefined);
    }
  }

  // ---------- 2. course enrolment ----------
  await page.setViewport({ width: 1440, height: 900 });
  await seed();
  await page.goto(BASE + 'courses.html', { waitUntil: 'networkidle2' });
  await wait(600);
  await page.click('.course-row [data-enroll]');
  await wait(300);
  let state = await page.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem('campushub.enrollments') || '[]'),
    label: document.querySelector('.course-row [data-enroll]').textContent.trim(),
    badge: document.getElementById('enrolledCount').textContent,
    toast: document.querySelector('.toast') ? document.querySelector('.toast').textContent : null
  }));
  check('enrol stores one course', state.stored.length === 1, state.stored);
  check('enrol button switches to Enrolled', /Enrolled/i.test(state.label), state.label);
  check('enrolled counter updates', state.badge === '1', state.badge);

  await page.reload({ waitUntil: 'networkidle2' });
  await wait(600);
  state = await page.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem('campushub.enrollments') || '[]'),
    badge: document.getElementById('enrolledCount').textContent
  }));
  check('enrolment survives reload', state.stored.length === 1 && state.badge === '1', state);

  // duplicate prevention: click the same row again = drop, then re-enrol and try double click
  await page.evaluate(() => { localStorage.setItem('campushub.enrollments', JSON.stringify(['cs-301'])); });
  await page.reload({ waitUntil: 'networkidle2' });
  await wait(500);
  const dup = await page.evaluate(() => {
    const api = window.CampusCourses;
    const first = api.enroll('cs-301');   // already enrolled -> must be refused
    const second = api.enroll('cs-410');  // new -> allowed
    return { first, second, stored: JSON.parse(localStorage.getItem('campushub.enrollments') || '[]') };
  });
  check('duplicate enrolment refused', dup.first === false && dup.stored.length === 2, dup);

  // ---------- 3. dashboard: enrolled list + GPA ----------
  await page.goto(BASE + 'dashboard.html', { waitUntil: 'networkidle2' });
  await wait(700);
  const dash = await page.evaluate(() => ({
    items: document.querySelectorAll('.enrolled-item').length,
    statCourses: document.getElementById('statCourses').textContent,
    statCredits: document.getElementById('statCredits').textContent
  }));
  check('dashboard lists enrolled courses', dash.items === 2, dash);
  check('dashboard credit total', dash.statCredits === '6', dash);

  // GPA: two rows -> 3 credits A (4.0) and 4 credits B (3.0) => 24/7 = 3.43
  await page.evaluate(() => {
    const rows = document.querySelectorAll('#gpaRows .gpa-row:not(.is-head)');
    rows.forEach(r => r.remove());
    const add = () => document.getElementById('gpaAdd').click();
    add(); add();
    const all = document.querySelectorAll('#gpaRows .gpa-row:not(.is-head)');
    all[0].querySelector('.gpa-name').value = 'Web Development';
    all[0].querySelector('.gpa-credits').value = '3';
    all[0].querySelector('.gpa-grade').value = 'A';
    all[1].querySelector('.gpa-name').value = 'Mobile Apps';
    all[1].querySelector('.gpa-credits').value = '4';
    all[1].querySelector('.gpa-grade').value = 'B';
    all[0].querySelector('.gpa-credits').dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('gpaCalc').click();
  });
  await wait(300);
  let gpa = await page.evaluate(() => ({
    value: document.getElementById('gpaValue').textContent,
    credits: document.getElementById('gpaCredits').textContent,
    courses: document.getElementById('gpaCourses').textContent,
    standing: document.getElementById('gpaStanding').textContent
  }));
  check('GPA weighted maths = 3.43', gpa.value === '3.43', gpa);
  check('GPA totals correct', gpa.credits === '7' && gpa.courses === '2', gpa);

  await page.click('#gpaSave');
  await wait(200);
  const savedGpa = await page.evaluate(() => JSON.parse(localStorage.getItem('campushub.gpa') || 'null'));
  check('GPA saved to localStorage', savedGpa && Math.abs(savedGpa.gpa - 24/7) < 0.01, savedGpa && savedGpa.gpa);
  await page.reload({ waitUntil: 'networkidle2' });
  await wait(700);
  const gpaAfter = await page.evaluate(() => ({
    rows: document.querySelectorAll('#gpaRows .gpa-row:not(.is-head)').length,
    value: document.getElementById('gpaValue').textContent
  }));
  check('GPA persists after reload', gpaAfter.rows === 2 && gpaAfter.value === '3.43', gpaAfter);

  // invalid GPA input
  const invalid = await page.evaluate(() => {
    const row = document.querySelector('#gpaRows .gpa-row:not(.is-head)');
    row.querySelector('.gpa-credits').value = '99';
    document.getElementById('gpaCalc').click();
    return { value: document.getElementById('gpaValue').textContent, invalid: !!document.querySelector('#gpaRows .invalid') };
  });
  check('GPA rejects invalid credits', invalid.invalid === true, invalid);

  // ---------- 4. contact form ----------
  await page.goto(BASE + 'contact.html', { waitUntil: 'networkidle2' });
  await wait(600);
  await page.click('#registrationForm button[type="submit"]');
  await wait(300);
  const emptySubmit = await page.evaluate(() => ({
    invalidFields: document.querySelectorAll('#registrationForm .field.invalid').length,
    firstError: (document.getElementById('fullNameError').textContent || '').trim(),
    status: document.getElementById('formStatus').className
  }));
  check('empty form blocked with errors', emptySubmit.invalidFields >= 8 && emptySubmit.firstError.length > 0, emptySubmit);

  await page.evaluate(() => {
    const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    set('fullName', 'Mohamed Esam');
    set('email', 'not-an-email');
    set('password', 'short');
    set('message', 'too short');
    document.querySelector('#registrationForm button[type="submit"]').click();
  });
  await wait(250);
  const badValues = await page.evaluate(() => ({
    email: document.getElementById('emailError').textContent.trim(),
    password: document.getElementById('passwordError').textContent.trim(),
    message: document.getElementById('messageError').textContent.trim()
  }));
  check('invalid email rejected', /valid|صحيح/.test(badValues.email), badValues.email);
  check('short password rejected', badValues.password.length > 0, badValues.password);
  check('short message rejected', badValues.message.length > 0, badValues.message);

  await page.evaluate(() => {
    const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    set('email', 'student@university.edu');
    set('password', 'Passw0rd123');
    set('studentId', '2023-CS-0417');
    set('message', 'I would like to join the computer science department this semester.');
    document.getElementById('department').value = 'cs';
    document.getElementById('department').dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('level').value = '3';
    document.getElementById('level').dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('input[name="studyMode"][value="campus"]').click();
    document.querySelector('input[name="interests"][value="web"]').click();
    document.getElementById('terms').click();
  });
  await wait(200);
  await page.click('#registrationForm button[type="submit"]');
  await wait(400);
  const okSubmit = await page.evaluate(() => {
    const rec = JSON.parse(localStorage.getItem('campushub.registration') || 'null');
    return {
      status: document.getElementById('formStatus').className,
      text: document.getElementById('formStatus').textContent.slice(0, 60),
      record: rec,
      passwordStored: rec ? Object.prototype.hasOwnProperty.call(rec, 'password') : null
    };
  });
  check('valid form submits with confirmation', /is-visible ok/.test(okSubmit.status), okSubmit.status);
  check('registration stored without the password', okSubmit.record && okSubmit.record.fullName === 'Mohamed Esam' && okSubmit.passwordStored === false, okSubmit.record);

  // ---------- 5. language + theme persistence ----------
  await seed();
  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' });
  await wait(500);
  await page.click('#langToggle');
  await wait(300);
  const ar = await page.evaluate(() => ({
    lang: document.documentElement.lang, dir: document.documentElement.dir,
    nav: document.querySelector('.nav-menu a').textContent.trim(),
    stored: localStorage.getItem('campushub.lang')
  }));
  check('language switch to Arabic + RTL', ar.lang === 'ar' && ar.dir === 'rtl' && ar.stored === 'ar', ar);
  await page.click('#themeToggle');
  await wait(300);
  const th = await page.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), stored: localStorage.getItem('campushub.theme') }));
  check('theme toggle to light', th.theme === 'light' && th.stored === 'light', th);
  await page.reload({ waitUntil: 'networkidle2' });
  await wait(500);
  const persisted = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, theme: document.documentElement.getAttribute('data-theme') }));
  check('language + theme persist after reload', persisted.lang === 'ar' && persisted.dir === 'rtl' && persisted.theme === 'light', persisted);

  // arabic text present on every page
  for (const name of PAGES) {
    await page.goto(BASE + name + '.html', { waitUntil: 'networkidle2' });
    await wait(350);
    const t = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const arabic = /[\u0600-\u06FF]/.test(h1 ? h1.textContent : '');
      const latinLeft = Array.from(document.querySelectorAll('[data-i18n]')).filter(el => /^[A-Za-z ,.]{12,}$/.test(el.textContent.trim())).map(el => el.getAttribute('data-i18n'));
      return { arabic, latinLeft: latinLeft.slice(0, 5) };
    });
    check(`arabic heading on ${name}`, t.arabic && t.latinLeft.length === 0, t);
  }

  // ---------- 6. assistant ----------
  await seed();
  await page.goto(BASE + 'courses.html', { waitUntil: 'networkidle2' });
  await wait(600);
  await page.click('.assistant-fab');
  await wait(700);
  const chat = await page.evaluate(() => ({
    open: document.querySelector('.assistant-panel').classList.contains('is-open'),
    messages: Array.from(document.querySelectorAll('.chat-log .msg')).map(m => m.textContent.trim().slice(0, 40)),
    quick: document.querySelectorAll('.quick-actions button').length
  }));
  check('assistant opens with welcome + page context', chat.open && chat.messages.length >= 2 && chat.quick >= 3, chat);
  await page.evaluate(() => document.querySelector('.quick-actions button').click());
  await wait(1200);
  const answered = await page.evaluate(() => Array.from(document.querySelectorAll('.chat-log .msg.bot')).map(m => m.textContent.trim()).slice(-1)[0]);
  check('assistant answers a quick action', answered && answered.length > 40, answered && answered.slice(0, 80));

  // onboarding on a fresh profile
  await page.evaluateOnNewDocument(() => { localStorage.removeItem('campushub.onboarding'); localStorage.setItem('campushub.lang','en'); });
  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' });
  await wait(2200);
  const onb = await page.evaluate(() => ({
    open: document.querySelector('.onboarding').classList.contains('is-open'),
    steps: document.querySelectorAll('.onb-step').length,
    active: document.querySelectorAll('.onb-step.is-active').length
  }));
  check('first-visit onboarding appears', onb.open && onb.steps === 4 && onb.active === 1, onb);
  await page.evaluate(() => document.querySelector('[data-onb="next"]').click());
  await wait(200);
  const step2 = await page.evaluate(() => document.querySelectorAll('.onb-step.is-active').length);
  check('onboarding advances', step2 === 1, step2);
  await page.evaluate(() => document.querySelector('[data-onb="skip"]').click());
  await wait(300);
  const skipped = await page.evaluate(() => ({ open: document.querySelector('.onboarding').classList.contains('is-open'), stored: localStorage.getItem('campushub.onboarding') }));
  check('onboarding skips and is remembered', !skipped.open && skipped.stored === 'true', skipped);
  await page.reload({ waitUntil: 'networkidle2' });
  await wait(2000);
  const noRepeat = await page.evaluate(() => document.querySelector('.onboarding').classList.contains('is-open'));
  check('onboarding does not repeat', noRepeat === false, noRepeat);

  // ---------- 7. schedule widgets ----------
  await seed();
  await page.goto(BASE + 'schedule.html', { waitUntil: 'networkidle2' });
  await wait(600);
  const sched = await page.evaluate(() => ({
    todayCells: document.querySelectorAll('#timetable .is-today').length,
    nextName: document.getElementById('nextClassName').textContent.trim(),
    nextCount: document.getElementById('nextCount').textContent.trim(),
    rowspans: document.querySelectorAll('#timetable td[rowspan]').length,
    colspans: document.querySelectorAll('#timetable td[colspan], #timetable th[colspan]').length,
    zebra: getComputedStyle(document.querySelector('#timetable tbody tr:nth-child(even) td')).backgroundColor
  }));
  check('schedule highlights today or a class', sched.todayCells >= 0 && sched.nextName.length > 0, sched);
  check('schedule uses rowspan and colspan', sched.rowspans >= 2 && sched.colspans >= 2, sched);

  // ---------- 8. student life interactions ----------
  await page.goto(BASE + 'student-life.html', { waitUntil: 'networkidle2' });
  await wait(600);
  await page.evaluate(() => document.querySelector('[data-club]').click());
  await wait(200);
  await page.evaluate(() => document.querySelector('[data-event]').click());
  await wait(200);
  const life = await page.evaluate(() => ({
    clubs: JSON.parse(localStorage.getItem('campushub.clubs') || '[]'),
    events: JSON.parse(localStorage.getItem('campushub.events') || '[]'),
    clubLabel: document.querySelector('[data-club]').textContent.trim(),
    eventLabel: document.querySelector('[data-event]').textContent.trim()
  }));
  check('club join + event register persist', life.clubs.length === 1 && life.events.length === 1, life);
  check('buttons reflect state', /Joined/i.test(life.clubLabel) && /Registered/i.test(life.eventLabel), life);
  await page.evaluate(() => document.querySelector('#lifeGallery button').click());
  await wait(400);
  const lb = await page.evaluate(() => document.querySelector('#lightbox').classList.contains('is-open'));
  check('gallery lightbox opens', lb === true, lb);

  // ---------- 9. mobile nav ----------
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle2' });
  await wait(600);
  await page.click('#navToggle');
  await wait(400);
  const nav = await page.evaluate(() => ({
    open: document.getElementById('navMenu').classList.contains('is-open'),
    visible: getComputedStyle(document.getElementById('navMenu')).visibility,
    expanded: document.getElementById('navToggle').getAttribute('aria-expanded')
  }));
  check('mobile navigation opens', nav.open && nav.visible === 'visible' && nav.expanded === 'true', nav);

  // ---------- 10. departments search/filter ----------
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(BASE + 'departments.html', { waitUntil: 'networkidle2' });
  await wait(600);
  const deptAll = await page.evaluate(() => document.querySelectorAll('.dept-row').length);
  await page.click('[data-filter="business"]');
  await wait(300);
  const deptFiltered = await page.evaluate(() => ({ rows: document.querySelectorAll('.dept-row').length, count: document.getElementById('deptCount').textContent }));
  check('department filter narrows the list', deptAll === 4 && deptFiltered.rows === 1, { deptAll, deptFiltered });
  await page.evaluate(() => { const s = document.getElementById('deptSearch'); s.value = 'zzzz'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(300);
  const deptEmpty = await page.evaluate(() => ({ hidden: document.getElementById('deptEmpty').hidden, rows: document.querySelectorAll('.dept-row').length }));
  check('empty state shows for no matches', deptEmpty.hidden === false && deptEmpty.rows === 0, deptEmpty);
  await page.evaluate(() => document.getElementById('deptReset').click());
  await wait(300);
  const deptReset = await page.evaluate(() => document.querySelectorAll('.dept-row').length);
  check('reset restores all departments', deptReset === 4, deptReset);
  await page.evaluate(() => document.querySelector('[data-dept-details]').click());
  await wait(400);
  const deptModal = await page.evaluate(() => ({ open: document.getElementById('deptModal').classList.contains('is-open'), title: document.getElementById('deptModalTitle').textContent }));
  check('department details modal opens', deptModal.open && deptModal.title.length > 3, deptModal);

  // ---------- 11. course modal ----------
  await page.goto(BASE + 'courses.html', { waitUntil: 'networkidle2' });
  await wait(500);
  await page.evaluate(() => document.querySelector('[data-details]').click());
  await wait(400);
  const courseModal = await page.evaluate(() => ({
    open: document.getElementById('courseModal').classList.contains('is-open'),
    title: document.getElementById('courseModalTitle').textContent,
    topics: document.querySelectorAll('#courseModalTopics li').length
  }));
  check('course details modal opens with topics', courseModal.open && courseModal.topics >= 4, courseModal);

  const jsErrors = errors.filter(e => !/favicon/.test(e));
  check('no JavaScript errors during the whole run', jsErrors.length === 0, jsErrors.slice(0, 6));

  await browser.close();
  fs.writeFileSync('/downloads/shots/functional.json', JSON.stringify(results, null, 2));
  const failed = results.filter(r => !r.pass);
  console.log('\n==== ' + (results.length - failed.length) + '/' + results.length + ' passed ====');
  if (failed.length) console.log('FAILURES:\n' + failed.map(f => '- ' + f.name + ' :: ' + JSON.stringify(f.detail)).join('\n'));
})();
