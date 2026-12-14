/* ==========================================================================
   CampusHub — theme.js
   Loaded in <head> and runs before the first paint, so the page never flashes
   the wrong theme. Stores the choice in LocalStorage under campushub.theme.
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'campushub.theme';
  var root = document.documentElement;

  function read() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function write(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* storage may be blocked */ }
  }

  function systemTheme() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        return 'light';
      }
    } catch (e) { /* ignore */ }
    return 'dark';
  }

  var current = read() === 'light' || read() === 'dark' ? read() : systemTheme();
  root.setAttribute('data-theme', current);
  root.setAttribute('data-theme-source', read() ? 'stored' : 'system');

  var CampusTheme = {
    get: function () { return root.getAttribute('data-theme'); },

    apply: function (theme, animate) {
      current = theme === 'light' ? 'light' : 'dark';
      if (animate) {
        root.classList.add('theme-anim');
        window.setTimeout(function () { root.classList.remove('theme-anim'); }, 420);
      }
      root.setAttribute('data-theme', current);
      root.setAttribute('data-theme-source', 'stored');
      write(current);
      syncButtons();
      document.dispatchEvent(new CustomEvent('campushub:theme', { detail: { theme: current } }));
    },

    toggle: function () {
      CampusTheme.apply(CampusTheme.get() === 'dark' ? 'light' : 'dark', true);
    }
  };

  function syncButtons() {
    var btn = document.getElementById('themeToggle');
    if (!btn) { return; }
    var isDark = CampusTheme.get() === 'dark';
    btn.textContent = isDark ? '☾' : '☀';
    btn.setAttribute('aria-pressed', String(!isDark));
    btn.setAttribute('data-tip', isDark ? 'Switch to light' : 'Switch to dark');
    btn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
  }

  window.CampusTheme = CampusTheme;

  document.addEventListener('DOMContentLoaded', function () {
    syncButtons();
    var btn = document.getElementById('themeToggle');
    if (btn) {
      btn.addEventListener('click', function () { CampusTheme.toggle(); });
    }
  });

  // Follow the operating system only while the visitor has not chosen a theme.
  try {
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function (event) {
        if (!read()) {
          current = event.matches ? 'light' : 'dark';
          root.setAttribute('data-theme', current);
        }
      });
    }
  } catch (e) { /* older browsers */ }
})();
