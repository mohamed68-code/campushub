/* ==========================================================================
   CampusHub — main.js
   Shared behaviour for every page: loader, custom cursor, particles, mobile
   navigation, scroll reveal, counters, 3D tilt, magnetic buttons, toasts,
   modals, page transitions, and the small page-specific widgets (newsletter,
   gallery lightbox, club and event registration, schedule highlights).
   Everything is exposed on window.CampusUI so the other modules can reuse it.
   ========================================================================== */
(function () {
  'use strict';

  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { /* ignore */ }

  document.documentElement.classList.add('js-ready');

  /* ------------------------------------------------------------------ store */
  var PREFIX = 'campushub.';

  var Store = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(PREFIX + key);
        if (raw === null) { return fallback; }
        return JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },
    remove: function (key) {
      try { localStorage.removeItem(PREFIX + key); } catch (e) { /* ignore */ }
    }
  };

  /* ------------------------------------------------------------------ toasts */
  var toastWrap = null;

  function ensureToastWrap() {
    if (toastWrap) { return toastWrap; }
    toastWrap = document.createElement('div');
    toastWrap.className = 'toast-wrap';
    toastWrap.setAttribute('role', 'region');
    toastWrap.setAttribute('aria-live', 'polite');
    toastWrap.setAttribute('aria-label', 'Notifications');
    document.body.appendChild(toastWrap);
    return toastWrap;
  }

  function toast(message, type) {
    var wrap = ensureToastWrap();
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');

    var icon = document.createElement('span');
    icon.className = 'toast-icon';
    icon.textContent = type === 'err' ? '⚠' : (type === 'ok' ? '✓' : 'ℹ');

    var text = document.createElement('span');
    text.textContent = message;

    el.appendChild(icon);
    el.appendChild(text);
    wrap.appendChild(el);

    window.setTimeout(function () {
      el.classList.add('is-out');
      window.setTimeout(function () {
        if (el.parentNode) { el.parentNode.removeChild(el); }
      }, 320);
    }, 3600);
  }

  /* ------------------------------------------------------------------ modals */
  var lastFocused = null;

  function openModal(modal) {
    if (!modal) { return; }
    lastFocused = document.activeElement;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var focusable = modal.querySelector('[data-close-modal], button, a, input, select, textarea');
    if (focusable) { focusable.focus({ preventScroll: true }); }
  }

  function closeModal(modal) {
    if (!modal) { return; }
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocused && lastFocused.focus) { lastFocused.focus({ preventScroll: true }); }
  }

  function wireModals() {
    document.querySelectorAll('.modal').forEach(function (modal) {
      modal.addEventListener('click', function (event) {
        if (event.target === modal || event.target.closest('[data-close-modal]')) {
          closeModal(modal);
        }
      });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') { return; }
      document.querySelectorAll('.modal.is-open').forEach(closeModal);
      var lb = document.getElementById('lightbox');
      if (lb && lb.classList.contains('is-open')) { closeLightbox(); }
    });
  }

  /* ------------------------------------------------------------------ loader */
  function buildLoader() {
    var loader = document.createElement('div');
    loader.className = 'loader';
    loader.setAttribute('aria-hidden', 'true');
    loader.innerHTML =
      '<div class="loader-inner">' +
        '<img class="loader-logo" src="images/logo.svg" alt="">' +
        '<span class="loader-title">CampusHub</span>' +
        '<span class="loader-bar"></span>' +
      '</div>';
    document.body.appendChild(loader);

    function hide() {
      loader.classList.add('is-done');
      window.setTimeout(function () {
        if (loader.parentNode) { loader.parentNode.removeChild(loader); }
      }, 620);
    }

    if (document.readyState === 'complete') {
      window.setTimeout(hide, 320);
    } else {
      window.addEventListener('load', function () { window.setTimeout(hide, 320); });
    }
    // Safety net: never let the loader trap the page.
    window.setTimeout(hide, 2600);
  }

  /* ------------------------------------------------------------------ cursor */
  function buildCursor() {
    if (window.matchMedia('(hover: none), (pointer: coarse)').matches) { return; }
    var dot = document.createElement('div');
    dot.className = 'cursor-dot';
    var ring = document.createElement('div');
    ring.className = 'cursor-ring';
    dot.setAttribute('aria-hidden', 'true');
    ring.setAttribute('aria-hidden', 'true');
    document.body.appendChild(dot);
    document.body.appendChild(ring);

    var x = window.innerWidth / 2;
    var y = window.innerHeight / 2;
    var rx = x;
    var ry = y;

    document.addEventListener('mousemove', function (event) {
      x = event.clientX;
      y = event.clientY;
      document.body.classList.add('cursor-active');
      dot.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
      var hot = event.target.closest('a, button, .tilt, input, select, textarea, summary');
      ring.classList.toggle('is-hot', Boolean(hot));
    });

    document.addEventListener('mouseleave', function () {
      document.body.classList.remove('cursor-active');
    });

    (function loop() {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px) translate(-50%,-50%)';
      window.requestAnimationFrame(loop);
    }());
  }

  /* --------------------------------------------------------------- particles */
  function buildParticles() {
    var canvas = document.getElementById('particles');
    if (!canvas || reduceMotion) { return; }
    var ctx = canvas.getContext('2d');
    var points = [];
    var width = 0;
    var height = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.min(70, Math.round(width / 26));
      points = [];
      for (var i = 0; i < count; i += 1) {
        points.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25,
          r: Math.random() * 1.6 + 0.6
        });
      }
    }

    function color() {
      return document.documentElement.getAttribute('data-theme') === 'light'
        ? 'rgba(124, 58, 237,'
        : 'rgba(139, 92, 246,';
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      var base = color();
      for (var i = 0; i < points.length; i += 1) {
        var p = points[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) { p.vx *= -1; }
        if (p.y < 0 || p.y > height) { p.vy *= -1; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = base + '0.55)';
        ctx.fill();
        for (var j = i + 1; j < points.length; j += 1) {
          var q = points[j];
          var dx = p.x - q.x;
          var dy = p.y - q.y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = base + (0.16 * (1 - dist / 130)).toFixed(3) + ')';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      window.requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener('resize', resize);
    draw();
  }

  /* -------------------------------------------------------------- navigation */
  function wireNav() {
    var toggle = document.getElementById('navToggle');
    var menu = document.getElementById('navMenu');
    var header = document.querySelector('.site-header');

    if (toggle && menu) {
      toggle.addEventListener('click', function () {
        var open = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!open));
        menu.classList.toggle('is-open', !open);
      });

      menu.addEventListener('click', function (event) {
        if (event.target.closest('a')) {
          toggle.setAttribute('aria-expanded', 'false');
          menu.classList.remove('is-open');
        }
      });

      document.addEventListener('click', function (event) {
        if (!menu.classList.contains('is-open')) { return; }
        if (event.target.closest('.site-header')) { return; }
        toggle.setAttribute('aria-expanded', 'false');
        menu.classList.remove('is-open');
      });
    }

    if (header) {
      var onScroll = function () {
        header.classList.toggle('is-stuck', window.scrollY > 8);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    // Active navigation state from the page name on <body data-page="...">.
    var page = document.body.getAttribute('data-page');
    if (page) {
      var file = page === 'home' ? 'index.html' : page + '.html';
      document.querySelectorAll('.nav-menu a').forEach(function (link) {
        var href = link.getAttribute('href');
        if (href === file) {
          link.classList.add('active');
          link.setAttribute('aria-current', 'page');
        }
      });
    }

    // Smooth page transitions between internal pages.
    document.addEventListener('click', function (event) {
      var link = event.target.closest('a');
      if (!link) { return; }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) { return; }
      if (link.target && link.target !== '_self') { return; }
      var href = link.getAttribute('href');
      if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0 || href.indexOf('tel:') === 0) { return; }
      if (href.indexOf('http') === 0) { return; }
      if (reduceMotion) { return; }
      event.preventDefault();
      document.body.classList.add('is-leaving');
      window.setTimeout(function () { window.location.href = href; }, 190);
    });
  }

  /* ------------------------------------------------------------------ reveal */
  function wireReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) { return; }

    if (!('IntersectionObserver' in window) || reduceMotion) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    items.forEach(function (el) { observer.observe(el); });
  }

  /* ---------------------------------------------------------------- counters */
  function wireCounters() {
    var counters = document.querySelectorAll('[data-count]');
    if (!counters.length) { return; }

    function run(el) {
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduceMotion) {
        el.textContent = target.toLocaleString() + suffix;
        return;
      }
      var start = performance.now();
      var duration = 1500;

      function frame(now) {
        var progress = Math.min((now - start) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(target * eased).toLocaleString() + suffix;
        if (progress < 1) { window.requestAnimationFrame(frame); }
      }
      window.requestAnimationFrame(frame);
    }

    if (!('IntersectionObserver' in window)) {
      counters.forEach(run);
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          run(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });

    counters.forEach(function (el) { observer.observe(el); });
  }

  /* ------------------------------------------------------------ 3D tilt cards */
  function wireTilt() {
    if (reduceMotion) { return; }
    if (window.matchMedia('(hover: none), (pointer: coarse)').matches) { return; }

    document.querySelectorAll('.tilt').forEach(function (card) {
      card.addEventListener('mousemove', function (event) {
        var rect = card.getBoundingClientRect();
        var px = (event.clientX - rect.left) / rect.width - 0.5;
        var py = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.transform =
          'perspective(900px) rotateX(' + (-py * 9).toFixed(2) + 'deg) rotateY(' +
          (px * 11).toFixed(2) + 'deg) translateY(-3px)';
      });
      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  }

  /* ---------------------------------------------------------- magnetic buttons */
  function wireMagnetic() {
    if (reduceMotion) { return; }
    if (window.matchMedia('(hover: none), (pointer: coarse)').matches) { return; }

    document.querySelectorAll('.magnetic').forEach(function (btn) {
      btn.addEventListener('mousemove', function (event) {
        var rect = btn.getBoundingClientRect();
        var px = (event.clientX - rect.left) / rect.width - 0.5;
        var py = (event.clientY - rect.top) / rect.height - 0.5;
        btn.style.transform = 'translate(' + (px * 10).toFixed(1) + 'px,' + (py * 8).toFixed(1) + 'px)';
      });
      btn.addEventListener('mouseleave', function () {
        btn.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------- 3D hero scene */
  function wireHeroScene() {
    var scene = document.getElementById('heroScene');
    if (!scene || reduceMotion) { return; }

    var hero = scene.closest('.hero') || document.body;

    hero.addEventListener('mousemove', function (event) {
      var rect = hero.getBoundingClientRect();
      var px = (event.clientX - rect.left) / rect.width - 0.5;
      var py = (event.clientY - rect.top) / rect.height - 0.5;
      scene.style.transform =
        'rotateX(' + (-py * 16).toFixed(2) + 'deg) rotateY(' + (px * 20).toFixed(2) + 'deg)';
      // Parallax the floating chips in the opposite direction for depth.
      document.querySelectorAll('.hero-chip').forEach(function (chip, index) {
        var depth = (index + 1) * 6;
        chip.style.transform = 'translate(' + (px * depth).toFixed(1) + 'px,' + (py * depth).toFixed(1) + 'px)';
      });
    });

    hero.addEventListener('mouseleave', function () {
      scene.style.transform = '';
      document.querySelectorAll('.hero-chip').forEach(function (chip) { chip.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------- lightbox ---- */
  function closeLightbox() {
    var lb = document.getElementById('lightbox');
    if (!lb) { return; }
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function wireLightbox() {
    var gallery = document.getElementById('lifeGallery');
    var lb = document.getElementById('lightbox');
    if (!gallery || !lb) { return; }

    var img = document.getElementById('lightboxImg');
    var caption = document.getElementById('lightboxCaption');

    gallery.addEventListener('click', function (event) {
      var btn = event.target.closest('button[data-src]');
      if (!btn) { return; }
      img.src = btn.getAttribute('data-src');
      img.alt = btn.getAttribute('data-caption') || '';
      caption.textContent = btn.getAttribute('data-caption') || '';
      lb.classList.add('is-open');
      lb.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    });

    lb.addEventListener('click', function (event) {
      if (event.target === lb || event.target.closest('[data-close-lightbox]')) {
        closeLightbox();
      }
    });
  }

  /* --------------------------------------------------- clubs and events ----- */
  function wireStudentLife() {
    var t = window.CampusI18n.t;

    function paintClubs() {
      var joined = Store.get('clubs', []);
      document.querySelectorAll('[data-club]').forEach(function (btn) {
        var id = btn.getAttribute('data-club');
        var isIn = joined.indexOf(id) !== -1;
        btn.textContent = isIn ? t('life.joined') : t('life.join');
        btn.classList.toggle('btn-soft', !isIn);
        btn.classList.toggle('btn-ghost', isIn);
        btn.setAttribute('aria-pressed', String(isIn));
      });
    }

    function paintEvents() {
      var registered = Store.get('events', []);
      document.querySelectorAll('[data-event]').forEach(function (btn) {
        var id = btn.getAttribute('data-event');
        var isIn = registered.indexOf(id) !== -1;
        btn.textContent = isIn ? t('life.registered') : t('life.register');
        btn.classList.toggle('btn-ghost', isIn);
        var row = btn.closest('.event-row');
        if (row) { row.classList.toggle('is-registered', isIn); }
        btn.setAttribute('aria-pressed', String(isIn));
      });
    }

    var clubStrip = document.getElementById('clubStrip');
    if (clubStrip) {
      paintClubs();
      clubStrip.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-club]');
        if (!btn) { return; }
        var id = btn.getAttribute('data-club');
        var joined = Store.get('clubs', []);
        var index = joined.indexOf(id);
        if (index === -1) {
          joined.push(id);
          toast(t('toast.clubJoined'), 'ok');
        } else {
          joined.splice(index, 1);
          toast(t('toast.clubLeft'), 'info');
        }
        Store.set('clubs', joined);
        paintClubs();
      });
      document.addEventListener('campushub:lang', paintClubs);
    }

    var eventList = document.querySelector('.event-list');
    if (eventList) {
      paintEvents();
      eventList.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-event]');
        if (!btn) { return; }
        var id = btn.getAttribute('data-event');
        var registered = Store.get('events', []);
        var index = registered.indexOf(id);
        if (index === -1) {
          registered.push(id);
          toast(t('toast.registered'), 'ok');
        } else {
          registered.splice(index, 1);
          toast(t('toast.cancelled'), 'info');
        }
        Store.set('events', registered);
        paintEvents();
      });
      document.addEventListener('campushub:lang', paintEvents);
    }
  }

  /* ------------------------------------------------------------ newsletter --- */
  function wireNewsletter() {
    var form = document.getElementById('newsletterForm');
    if (!form) { return; }
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var t = window.CampusI18n.t;
      var input = document.getElementById('newsletterEmail');
      var value = (input.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        toast(t('toast.invalidEmail'), 'err');
        input.focus();
        return;
      }
      Store.set('newsletter', value);
      toast(t('toast.subscribed'), 'ok');
      form.reset();
    });
  }

  /* -------------------------------------------------------- schedule widgets - */
  function wireSchedule() {
    var table = document.getElementById('timetable');
    if (!table) { return; }

    var dayMap = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4 }; // Sunday..Thursday
    var now = new Date();
    var today = dayMap[now.getDay()];
    var minutesNow = now.getHours() * 60 + now.getMinutes();

    // Highlight today's column (only on a teaching day).
    if (typeof today === 'number') {
      table.querySelectorAll('[data-day="' + today + '"]').forEach(function (cell) {
        cell.classList.add('is-today');
      });
    }

    var nameEl = document.getElementById('nextClassName');
    var metaEl = document.getElementById('nextClassMeta');
    var countEl = document.getElementById('nextCount');
    if (!nameEl || !metaEl || !countEl) { return; }

    function toMinutes(text) {
      var parts = (text || '0:0').split(':');
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    }

    function readCell(cell) {
      var name = cell.querySelector('.slot b');
      var small = cell.querySelector('.slot span');
      return {
        name: name ? name.textContent.trim() : '',
        meta: small ? small.textContent.trim() : '',
        start: toMinutes(cell.getAttribute('data-start')),
        end: toMinutes(cell.getAttribute('data-end'))
      };
    }

    var found = null;
    if (typeof today === 'number') {
      var cells = Array.prototype.slice.call(table.querySelectorAll('td[data-day="' + today + '"][data-start]'));
      cells.sort(function (a, b) {
        return toMinutes(a.getAttribute('data-start')) - toMinutes(b.getAttribute('data-start'));
      });
      for (var i = 0; i < cells.length; i += 1) {
        var info = readCell(cells[i]);
        if (info.end > minutesNow) {
          info.ongoing = info.start <= minutesNow;
          found = info;
          break;
        }
      }
    }

    var t = window.CampusI18n.t;
    var dayName = ['day.sun', 'day.mon', 'day.tue', 'day.wed', 'day.thu'];

    if (found) {
      nameEl.textContent = found.name;
      metaEl.textContent = t(dayName[today]) + ' · ' + found.meta;
      if (found.ongoing) {
        countEl.textContent = t('sched.now');
      } else {
        countEl.textContent = t('sched.inMin', { n: found.start - minutesNow });
      }
    } else if (typeof today === 'number') {
      nameEl.textContent = t('sched.noMore');
      metaEl.textContent = t('sched.nextWeek');
      countEl.textContent = '—';
    }
  }

  /* ------------------------------------------------------------- page boot --- */
  function boot() {
    buildLoader();
    buildCursor();
    buildParticles();
    wireNav();
    wireReveal();
    wireCounters();
    wireTilt();
    wireMagnetic();
    wireHeroScene();
    wireModals();
    wireLightbox();
    wireStudentLife();
    wireNewsletter();
    wireSchedule();

    // Phone: the assistant orb only appears once the hero is scrolled away.
    var fab = document.querySelector('.assistant-fab');
    if (fab) {
      var narrow = window.matchMedia('(max-width: 760px)');
      var syncFab = function () {
        if (!narrow.matches) { fab.classList.add('is-visible'); return; }
        fab.classList.toggle('is-visible', window.scrollY > window.innerHeight * 0.7);
      };
      syncFab();
      window.addEventListener('scroll', syncFab, { passive: true });
      window.addEventListener('resize', syncFab);
    }

    var year = document.getElementById('year');
    if (year) { year.textContent = String(new Date().getFullYear()); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.CampusUI = {
    store: Store,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal
  };
})();
