/* ==========================================================================
   CampusHub — assistant.js
   "Campus AI — Your Personal University Guide".

   This is a local assistant: it matches what the student types against a set
   of intents and answers with predefined, bilingual replies. No AI model and
   no external API is connected, and nothing leaves the browser.

   To connect a real model later, replace the `reply()` function with a fetch
   call to your own backend endpoint (never put an API key in this file), and
   keep the same return shape: a string of text.
   ========================================================================== */
(function () {
  'use strict';

  var t = function (key, vars) { return window.CampusI18n.t(key, vars); };
  var UI = window.CampusUI;

  var page = document.body.getAttribute('data-page') || 'home';
  var opened = false;
  var history = [];

  /* ---------------------------------------------------------------- intents -- */
  var INTENTS = [
    {
      id: 'theme',
      words: ['theme', 'dark', 'light', 'night', 'وضع', 'ليلي', 'نهاري', 'الوضع', 'ثيم'],
      answer: 'ass.ans.theme',
      run: function () { window.CampusTheme.toggle(); }
    },
    {
      id: 'lang',
      words: ['language', 'arabic', 'english', 'rtl', 'لغة', 'عربي', 'انجليزي', 'إنجليزي', 'العربية'],
      answer: 'ass.ans.lang',
      run: function () { window.CampusI18n.toggle(); }
    },
    {
      id: 'gpa',
      words: ['gpa', 'grade', 'grades', 'calculator', 'معدل', 'المعدل', 'درجات', 'حاسبة'],
      answer: 'ass.ans.gpa',
      go: 'dashboard.html#gpa'
    },
    {
      id: 'enroll',
      words: ['enrol', 'enroll', 'register course', 'sign up', 'سجل', 'سجّل', 'تسجيل كورس', 'اسجل'],
      answer: 'ass.ans.enroll',
      go: 'courses.html'
    },
    {
      id: 'schedule',
      words: ['schedule', 'timetable', 'class', 'next class', 'جدول', 'الجدول', 'محاضرة', 'محاضرتي', 'الحصة'],
      answer: 'ass.ans.schedule',
      go: 'schedule.html'
    },
    {
      id: 'exams',
      words: ['exam', 'exams', 'midterm', 'امتحان', 'امتحانات', 'ميدتيرم'],
      answer: 'ass.ans.exams',
      go: 'schedule.html#exams'
    },
    {
      id: 'dashboard',
      words: ['dashboard', 'progress', 'لوحة', 'لوحة التحكم', 'تقدم', 'تقدّم'],
      answer: 'ass.ans.dashboard',
      go: 'dashboard.html'
    },
    {
      id: 'contact',
      words: ['contact', 'registration', 'signup', 'sign up', 'account', 'تواصل', 'تسجيل', 'حساب', 'اسجل في الموقع'],
      answer: 'ass.ans.contact',
      go: 'contact.html'
    },
    {
      id: 'departments',
      words: ['department', 'departments', 'faculty', 'قسم', 'أقسام', 'اقسام', 'كلية'],
      answer: 'ass.ans.departments',
      go: 'departments.html'
    },
    {
      id: 'courses',
      words: ['course', 'courses', 'catalog', 'كورس', 'كورسات', 'كتالوج', 'مادة', 'مواد'],
      answer: 'ass.ans.courses',
      go: 'courses.html'
    },
    {
      id: 'clubs',
      words: ['club', 'clubs', 'activity', 'activities', 'نشاط', 'أنشطة', 'انشطة', 'كلوب'],
      answer: 'ass.ans.clubs',
      go: 'student-life.html#clubs'
    },
    {
      id: 'life',
      words: ['student life', 'gallery', 'events', 'حياة الطالب', 'فعاليات', 'جاليري', 'صور'],
      answer: 'ass.ans.life',
      go: 'student-life.html'
    },
    {
      id: 'who',
      words: ['who are you', 'what are you', 'are you ai', 'مين انت', 'انت مين', 'ذكاء اصطناعي'],
      answer: 'ass.ans.who'
    },
    {
      id: 'hello',
      words: ['hi', 'hello', 'hey', 'salam', 'سلام', 'اهلا', 'أهلا', 'هاي'],
      answer: 'ass.ans.hello'
    },
    {
      id: 'thanks',
      words: ['thanks', 'thank you', 'شكرا', 'شكرًا', 'متشكر'],
      answer: 'ass.ans.thanks'
    },
    {
      id: 'bye',
      words: ['bye', 'goodbye', 'سلام', 'باي', 'مع السلامة'],
      answer: 'ass.ans.bye'
    }
  ];

  var PAGE_QUICK_ACTIONS = {
    home: ['ass.quick.tour', 'ass.quick.enroll', 'ass.quick.dashboard'],
    departments: ['ass.quick.page', 'ass.quick.enroll', 'ass.quick.contact'],
    courses: ['ass.quick.enroll', 'ass.quick.gpa', 'ass.quick.page'],
    schedule: ['ass.quick.schedule', 'ass.quick.gpa', 'ass.quick.page'],
    'student-life': ['ass.quick.page', 'ass.quick.tour', 'ass.quick.dashboard'],
    dashboard: ['ass.quick.gpa', 'ass.quick.enroll', 'ass.quick.page'],
    contact: ['ass.quick.contact', 'ass.quick.page', 'ass.quick.enroll']
  };

  function normalise(text) {
    return (text || '').toLowerCase().replace(/[؟?،,.!]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function matchIntent(text) {
    var clean = normalise(text);
    var best = null;
    INTENTS.forEach(function (intent) {
      intent.words.forEach(function (word) {
        if (clean.indexOf(word) !== -1) {
          if (!best || word.length > best.length) { best = { intent: intent, length: word.length }; }
        }
      });
    });
    return best ? best.intent : null;
  }

  /* ------------------------------------------------------------------- DOM -- */
  var fab = document.createElement('button');
  fab.className = 'assistant-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', t('ass.open'));
  fab.innerHTML = '<span class="fab-orb"></span><span class="fab-dot"></span>';

  var panel = document.createElement('section');
  panel.className = 'assistant-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', t('ass.name'));
  panel.setAttribute('aria-hidden', 'true');
  panel.innerHTML =
    '<header class="assistant-head">' +
      '<span class="assistant-orb" aria-hidden="true"></span>' +
      '<div><b>' + t('ass.name') + '</b><span><i></i>' + t('ass.subtitle') + '</span></div>' +
      '<button class="close-assistant" type="button" aria-label="' + t('ass.close') + '">✕</button>' +
    '</header>' +
    '<div class="chat-log" id="chatLog" role="log" aria-live="polite"></div>' +
    '<div class="quick-actions" id="quickActions"></div>' +
    '<form class="chat-input-row" id="chatForm">' +
      '<input type="text" id="chatInput" autocomplete="off" placeholder="' + t('ass.placeholder') + '" aria-label="' + t('ass.placeholder') + '">' +
      '<button type="submit" aria-label="' + t('ass.send') + '">➤</button>' +
    '</form>';

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  var log = panel.querySelector('#chatLog');
  var quickWrap = panel.querySelector('#quickActions');
  var chatForm = panel.querySelector('#chatForm');
  var chatInput = panel.querySelector('#chatInput');

  function scrollLog() {
    log.scrollTop = log.scrollHeight;
  }

  function addMessage(role, text) {
    var bubble = document.createElement('div');
    bubble.className = 'msg ' + role;
    bubble.textContent = text;
    log.appendChild(bubble);
    history.push({ role: role, text: text });
    scrollLog();
    return bubble;
  }

  function showTyping() {
    var bubble = document.createElement('div');
    bubble.className = 'msg bot';
    bubble.id = 'typingBubble';
    bubble.innerHTML = '<span class="typing" aria-label="' + t('ass.typing') + '"><i></i><i></i><i></i></span>';
    log.appendChild(bubble);
    scrollLog();
    return bubble;
  }

  function renderQuickActions() {
    var keys = PAGE_QUICK_ACTIONS[page] || PAGE_QUICK_ACTIONS.home;
    quickWrap.innerHTML = '';
    keys.forEach(function (key) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = t(key);
      btn.setAttribute('data-quick', key);
      quickWrap.appendChild(btn);
    });
  }

  /* --------------------------------------------------------------- replies -- */
  function reply(input) {
    var intent = matchIntent(input);

    if (!intent) {
      return { text: t('ass.ans.fallback'), action: null };
    }

    if (intent.run) {
      return { text: t(intent.answer), action: function () { intent.run(); } };
    }

    if (intent.go) {
      var destination = intent.go;
      return {
        text: t(intent.answer),
        action: function () { window.location.href = destination; }
      };
    }

    return { text: t(intent.answer), action: null };
  }

  function ask(text) {
    if (!text.trim()) { return; }
    addMessage('user', text);
    chatInput.value = '';

    var typing = showTyping();

    window.setTimeout(function () {
      typing.remove();
      var result = reply(text);
      addMessage('bot', result.text);
      if (result.action) {
        window.setTimeout(result.action, 420);
      }
    }, 620);
  }

  /* ------------------------------------------------------------ onboarding -- */
  var onb = document.createElement('div');
  onb.className = 'onboarding';
  onb.setAttribute('role', 'dialog');
  onb.setAttribute('aria-modal', 'true');
  onb.setAttribute('aria-label', t('ass.onbTitle'));
  onb.setAttribute('aria-hidden', 'true');
  document.body.appendChild(onb);

  var onbStep = 0;

  function renderOnboarding() {
    var steps = [
      { title: 'ass.onbStep1Title', text: 'ass.onbStep1Text', icon: '🧭' },
      { title: 'ass.onbStep2Title', text: 'ass.onbStep2Text', icon: '📚' },
      { title: 'ass.onbStep3Title', text: 'ass.onbStep3Text', icon: '📊' },
      { title: 'ass.onbStep4Title', text: 'ass.onbStep4Text', icon: '🚀' }
    ];

    var html =
      '<div class="onb-card">' +
        '<div class="spread" style="margin-block-end:var(--s-4);">' +
          '<span class="eyebrow">' + t('ass.name') + '</span>' +
          '<div class="onb-dots">' +
            steps.map(function (_, index) {
              return '<span class="' + (index === onbStep ? 'is-on' : '') + '"></span>';
            }).join('') +
          '</div>' +
        '</div>';

    steps.forEach(function (step, index) {
      html +=
        '<div class="onb-step ' + (index === onbStep ? 'is-active' : '') + '">' +
          '<div style="font-size:34px;margin-block-end:10px;">' + step.icon + '</div>' +
          '<h2 style="margin-block-end:10px;">' + t(step.title) + '</h2>' +
          '<p>' + t(step.text) + '</p>' +
          (index === steps.length - 1
            ? '<div class="row" style="margin-block-start:var(--s-5);">' +
                '<a class="btn btn-sm" href="courses.html">' + t('ass.onbPickCourses') + '</a>' +
                '<a class="btn btn-sm btn-ghost" href="dashboard.html">' + t('ass.onbPickDashboard') + '</a>' +
                '<a class="btn btn-sm btn-ghost" href="schedule.html">' + t('ass.onbPickSchedule') + '</a>' +
              '</div>'
            : '') +
        '</div>';
    });

    html +=
        '<div class="spread" style="margin-block-start:var(--s-5);">' +
          '<button class="btn btn-sm btn-ghost" type="button" data-onb="skip">' + t('ass.onbSkip') + '</button>' +
          '<div class="row">' +
            (onbStep > 0 ? '<button class="btn btn-sm btn-ghost" type="button" data-onb="back">' + t('ass.onbBack') + '</button>' : '') +
            (onbStep < steps.length - 1
              ? '<button class="btn btn-sm" type="button" data-onb="next">' + (onbStep === 0 ? t('ass.onbStart') : t('ass.onbNext')) + '</button>'
              : '<button class="btn btn-sm" type="button" data-onb="finish">' + t('ass.onbFinish') + '</button>') +
          '</div>' +
        '</div>' +
      '</div>';

    onb.innerHTML = html;
  }

  function openOnboarding() {
    onbStep = 0;
    renderOnboarding();
    onb.classList.add('is-open');
    onb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var first = onb.querySelector('button');
    if (first) { first.focus({ preventScroll: true }); }
  }

  function closeOnboarding() {
    onb.classList.remove('is-open');
    onb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    UI.store.set('onboarding', true);
  }

  onb.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-onb]');
    if (!btn) { return; }
    var action = btn.getAttribute('data-onb');
    if (action === 'skip' || action === 'finish') { closeOnboarding(); return; }
    if (action === 'next') { onbStep = Math.min(onbStep + 1, 3); }
    if (action === 'back') { onbStep = Math.max(onbStep - 1, 0); }
    renderOnboarding();
  });

  /* --------------------------------------------------------------- open/close */
  function openPanel() {
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    fab.style.display = 'none';

    if (!opened) {
      opened = true;
      renderQuickActions();
      addMessage('bot', t('ass.welcome'));
      window.setTimeout(function () { addMessage('bot', t('ass.page.' + page)); }, 320);
    }

    window.setTimeout(function () { chatInput.focus({ preventScroll: true }); }, 220);
  }

  function closePanel() {
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    fab.style.display = '';
  }

  fab.addEventListener('click', openPanel);
  panel.querySelector('.close-assistant').addEventListener('click', closePanel);

  chatForm.addEventListener('submit', function (event) {
    event.preventDefault();
    ask(chatInput.value);
  });

  quickWrap.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-quick]');
    if (!btn) { return; }
    var key = btn.getAttribute('data-quick');

    if (key === 'ass.quick.tour') { openOnboarding(); return; }
    if (key === 'ass.quick.page') { ask(t('ass.quick.page')); addMessage('bot', t('ass.page.' + page)); return; }
    if (key === 'ass.quick.dashboard') { window.location.href = 'dashboard.html'; return; }

    ask(t(key));
  });

  // Keep the assistant in the page language when the student switches.
  document.addEventListener('campushub:lang', function () {
    panel.setAttribute('aria-label', t('ass.name'));
    fab.setAttribute('aria-label', t('ass.open'));
    chatInput.placeholder = t('ass.placeholder');
    chatInput.setAttribute('aria-label', t('ass.placeholder'));
    renderQuickActions();
    if (onb.classList.contains('is-open')) { renderOnboarding(); }
  });

  /* ------------------------------------------------------------ first visit -- */
  function firstVisit() {
    var done = UI.store.get('onboarding', false);
    if (done) { return; }
    window.setTimeout(function () {
      if (document.body.classList.contains('is-leaving')) { return; }
      openOnboarding();
    }, 1400);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', firstVisit);
  } else {
    firstVisit();
  }

  window.CampusAssistant = {
    open: openPanel,
    close: closePanel,
    tour: openOnboarding,
    ask: ask
  };
})();
