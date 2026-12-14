/* ==========================================================================
   CampusHub — validation.js
   Client-side validation for the registration form on contact.html.
   The browser validates too (required, type, pattern, minlength); this layer
   adds friendlier messages, per-field state and a confirmation panel.
   Nothing is uploaded: a successful submission is stored in LocalStorage.
   ========================================================================== */
(function () {
  'use strict';

  var t = function (key, vars) { return window.CampusI18n.t(key, vars); };
  var UI = window.CampusUI;

  var form = document.getElementById('registrationForm');
  if (!form) { return; }

  var submitted = false;

  var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var studentIdPattern = /^[0-9]{4}-[A-Za-z]{2}-[0-9]{4}$/;
  var namePattern = /^[\u0600-\u06FFA-Za-z][\u0600-\u06FFA-Za-z\s'.-]{1,59}$/;

  function value(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }

  function checkedValues(name) {
    return Array.prototype.slice.call(form.querySelectorAll('input[name="' + name + '"]:checked'))
      .map(function (input) { return input.value; });
  }

  /* ------------------------------------------------------------- validators -- */
  var rules = {
    fullName: function () {
      var v = value('fullName');
      if (!v) { return 'err.nameRequired'; }
      if (v.length < 3) { return 'err.nameShort'; }
      if (v.length > 60) { return 'err.nameLong'; }
      if (!namePattern.test(v)) { return 'err.nameInvalid'; }
      return null;
    },
    email: function () {
      var v = value('email');
      if (!v) { return 'err.emailRequired'; }
      if (!emailPattern.test(v)) { return 'err.emailInvalid'; }
      return null;
    },
    password: function () {
      var v = value('password');
      if (!v) { return 'err.passwordRequired'; }
      if (v.length < 8) { return 'err.passwordShort'; }
      if (!/[0-9]/.test(v)) { return 'err.passwordNumber'; }
      return null;
    },
    studentId: function () {
      var v = value('studentId');
      if (!v) { return null; } // optional
      if (!studentIdPattern.test(v)) { return 'err.studentIdFormat'; }
      return null;
    },
    department: function () {
      return value('department') ? null : 'err.deptRequired';
    },
    level: function () {
      return value('level') ? null : 'err.levelRequired';
    },
    studyMode: function () {
      return checkedValues('studyMode').length ? null : 'err.modeRequired';
    },
    interests: function () {
      return checkedValues('interests').length ? null : 'err.interestsRequired';
    },
    message: function () {
      var v = value('message');
      if (!v) { return 'err.messageRequired'; }
      if (v.length < 20) { return 'err.messageShort'; }
      return null;
    },
    terms: function () {
      var box = document.getElementById('terms');
      return box && box.checked ? null : 'err.termsRequired';
    }
  };

  var errorIds = {
    fullName: 'fullNameError',
    email: 'emailError',
    password: 'passwordError',
    studentId: 'studentIdError',
    department: 'departmentError',
    level: 'levelError',
    studyMode: 'studyModeError',
    interests: 'interestsError',
    message: 'messageError',
    terms: 'termsError'
  };

  function fieldOf(name) {
    var el = document.getElementById(name) ||
      form.querySelector('input[name="' + name + '"]');
    return el ? el.closest('.field') : null;
  }

  function showError(name, key) {
    var field = fieldOf(name);
    var errorEl = document.getElementById(errorIds[name]);
    if (errorEl) { errorEl.textContent = t(key); }
    if (field) {
      field.classList.add('invalid');
      field.classList.remove('valid');
      if (submitted) {
        field.classList.add('shake');
        window.setTimeout(function () { field.classList.remove('shake'); }, 340);
      }
    }
    var input = document.getElementById(name) || form.querySelector('[name="' + name + '"]');
    if (input) { input.setAttribute('aria-invalid', 'true'); }
  }

  function clearError(name) {
    var field = fieldOf(name);
    var errorEl = document.getElementById(errorIds[name]);
    if (errorEl) { errorEl.textContent = ''; }
    if (field) {
      field.classList.remove('invalid');
      field.classList.add('valid');
    }
    var input = document.getElementById(name) || form.querySelector('[name="' + name + '"]');
    if (input) { input.removeAttribute('aria-invalid'); }
  }

  function validateField(name) {
    var key = rules[name]();
    if (key) {
      showError(name, key);
      return false;
    }
    clearError(name);
    return true;
  }

  function validateAll() {
    var firstInvalid = null;
    Object.keys(rules).forEach(function (name) {
      var ok = validateField(name);
      if (!ok && !firstInvalid) { firstInvalid = name; }
    });
    return firstInvalid;
  }

  /* --------------------------------------------------------------- status -- */
  function setStatus(kind, message) {
    var status = document.getElementById('formStatus');
    if (!status) { return; }
    status.className = 'form-status is-visible ' + kind;
    status.textContent = message;
  }

  function clearStatus() {
    var status = document.getElementById('formStatus');
    if (!status) { return; }
    status.className = 'form-status';
    status.textContent = '';
  }

  /* ------------------------------------------------------------ interaction -- */
  Object.keys(rules).forEach(function (name) {
    var field = fieldOf(name);
    if (!field) { return; }

    field.addEventListener('focusout', function () {
      if (submitted) { validateField(name); }
    });

    field.addEventListener('input', function () {
      if (submitted) { validateField(name); }
    });

    field.addEventListener('change', function () {
      if (submitted) { validateField(name); }
    });
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    submitted = true;
    clearStatus();

    var firstInvalid = validateAll();

    if (firstInvalid) {
      setStatus('err', t('toast.formErr'));
      UI.toast(t('toast.formErr'), 'err');
      var field = fieldOf(firstInvalid);
      if (field) {
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        var input = field.querySelector('input, select, textarea');
        if (input) { input.focus({ preventScroll: true }); }
      }
      return;
    }

    var record = {
      fullName: value('fullName'),
      email: value('email'),
      studentId: value('studentId'),
      department: value('department'),
      level: value('level'),
      studyMode: checkedValues('studyMode')[0],
      interests: checkedValues('interests'),
      message: value('message'),
      createdAt: new Date().toISOString()
    };

    // The password is never stored: only a flag that one was set.
    record.hasPassword = value('password').length >= 8;

    UI.store.set('registration', record);

    programmaticReset = true;
    form.reset();
    programmaticReset = false;

    setStatus('ok', t('toast.formOk') + ' ' + record.fullName + ' — ' + record.email);
    UI.toast(t('toast.formOk'), 'ok');

    submitted = false;
    form.querySelectorAll('.field').forEach(function (field) {
      field.classList.remove('valid', 'invalid');
    });
    var counter = document.getElementById('messageCount');
    if (counter) { counter.textContent = '0 / 600'; }
  });

  var programmaticReset = false;

  form.addEventListener('reset', function () {
    submitted = false;
    if (!programmaticReset) { clearStatus(); }
    window.setTimeout(function () {
      form.querySelectorAll('.field').forEach(function (field) {
        field.classList.remove('valid', 'invalid');
      });
      form.querySelectorAll('.error').forEach(function (el) { el.textContent = ''; });
      var counter = document.getElementById('messageCount');
      if (counter) { counter.textContent = '0 / 600'; }
    }, 0);
  });

  /* --------------------------------------------------------- password peek -- */
  var peek = document.getElementById('togglePassword');
  var password = document.getElementById('password');
  if (peek && password) {
    peek.addEventListener('click', function () {
      var showing = password.getAttribute('type') === 'text';
      password.setAttribute('type', showing ? 'password' : 'text');
      peek.textContent = showing ? '👁' : '🙈';
      peek.setAttribute('aria-label', showing ? t('contact.showPassword') : t('contact.hidePassword'));
    });
  }

  /* -------------------------------------------------------- message counter -- */
  var message = document.getElementById('message');
  var messageCount = document.getElementById('messageCount');
  if (message && messageCount) {
    message.addEventListener('input', function () {
      messageCount.textContent = message.value.length + ' / 600';
    });
  }
})();
