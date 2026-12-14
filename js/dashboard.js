/* ==========================================================================
   CampusHub — dashboard.js
   Renders the enrolled-course list from the catalog module and runs the
   weighted GPA calculator.
   GPA = Σ (credit hours × grade points) / Σ (credit hours)
   The grading scale below is illustrative and configurable: change the points
   to match your faculty's official scale.
   ========================================================================== */
(function () {
  'use strict';

  var t = function (key, vars) { return window.CampusI18n.t(key, vars); };
  var UI = window.CampusUI;

  /* -------------------------------------------------------------- grading -- */
  var SCALE = [
    { grade: 'A', points: 4.0 },
    { grade: 'A-', points: 3.7 },
    { grade: 'B+', points: 3.3 },
    { grade: 'B', points: 3.0 },
    { grade: 'B-', points: 2.7 },
    { grade: 'C+', points: 2.3 },
    { grade: 'C', points: 2.0 },
    { grade: 'C-', points: 1.7 },
    { grade: 'D', points: 1.0 },
    { grade: 'F', points: 0.0 }
  ];

  function pointsFor(grade) {
    for (var i = 0; i < SCALE.length; i += 1) {
      if (SCALE[i].grade === grade) { return SCALE[i].points; }
    }
    return null;
  }

  /* ------------------------------------------------------- enrolled courses -- */
  function renderEnrolled() {
    var list = document.getElementById('enrolledList');
    if (!list) { return; }

    var api = window.CampusCourses;
    if (!api) { return; }

    var ids = api.enrolledIds();
    var empty = document.getElementById('enrolledEmpty');
    list.innerHTML = '';

    var totalCredits = 0;

    ids.forEach(function (id) {
      var course = api.find(id);
      if (!course) { return; }
      totalCredits += course.credits;

      var row = document.createElement('div');
      row.className = 'enrolled-item';
      row.innerHTML =
        '<div><b>' + course.code + ' · ' + t(course.titleKey) + '</b>' +
        '<span>' + api.deptName(course.dept) + ' · ' + api.levelKey(course.level) + '</span></div>' +
        '<span class="course-credit">' + course.credits + ' ' + t('dash.credits') + '</span>' +
        '<button class="drop" type="button" data-drop="' + course.id + '">' + t('dash.drop') + '</button>';
      list.appendChild(row);
    });

    if (empty) { empty.hidden = ids.length !== 0; }

    var statCourses = document.getElementById('statCourses');
    if (statCourses) { statCourses.textContent = String(ids.length); }
    var statCredits = document.getElementById('statCredits');
    if (statCredits) { statCredits.textContent = String(totalCredits); }
  }

  function wireEnrolled() {
    var list = document.getElementById('enrolledList');
    if (!list) { return; }

    renderEnrolled();

    list.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-drop]');
      if (!btn || !window.CampusCourses) { return; }
      window.CampusCourses.drop(btn.getAttribute('data-drop'));
      renderEnrolled();
    });

    document.addEventListener('campushub:lang', renderEnrolled);
    document.addEventListener('campushub:enrollments', renderEnrolled);
  }

  /* ---------------------------------------------------------- GPA calculator -- */
  var rowsEl = null;

  function gradeOptions(selected) {
    var html = '<option value="">—</option>';
    SCALE.forEach(function (item) {
      html += '<option value="' + item.grade + '"' + (item.grade === selected ? ' selected' : '') + '>' +
        item.grade + ' (' + item.points.toFixed(1) + ')</option>';
    });
    return html;
  }

  function addRow(data) {
    if (!rowsEl) { return; }
    var row = document.createElement('div');
    row.className = 'gpa-row';
    row.innerHTML =
      '<input class="input gpa-name" type="text" placeholder="' + t('dash.gpaCoursePh') + '" aria-label="' + t('dash.gpaCourse') + '" value="' + (data && data.name ? data.name : '') + '">' +
      '<input class="input gpa-credits" type="number" min="1" max="6" step="1" placeholder="3" aria-label="' + t('dash.gpaCredits') + '" value="' + (data && data.credits ? data.credits : '3') + '">' +
      '<select class="select gpa-grade" aria-label="' + t('dash.gpaGrade') + '">' + gradeOptions(data && data.grade ? data.grade : '') + '</select>' +
      '<button class="remove-row" type="button" aria-label="' + t('dash.gpaReset') + '">✕</button>';
    rowsEl.appendChild(row);
  }

  function rowData() {
    var rows = [];
    if (!rowsEl) { return rows; }
    rowsEl.querySelectorAll('.gpa-row:not(.is-head)').forEach(function (row) {
      rows.push({
        name: row.querySelector('.gpa-name').value.trim(),
        credits: row.querySelector('.gpa-credits').value.trim(),
        grade: row.querySelector('.gpa-grade').value
      });
    });
    return rows;
  }

  function clearErrors() {
    if (!rowsEl) { return; }
    rowsEl.querySelectorAll('.invalid').forEach(function (el) { el.classList.remove('invalid'); });
  }

  function calculate(showErrors) {
    var rows = rowData();
    var creditsSum = 0;
    var pointsSum = 0;
    var counted = 0;
    var valid = true;

    clearErrors();

    rowsEl.querySelectorAll('.gpa-row:not(.is-head)').forEach(function (row, index) {
      var creditsInput = row.querySelector('.gpa-credits');
      var gradeInput = row.querySelector('.gpa-grade');
      var credits = parseInt(creditsInput.value, 10);
      var points = pointsFor(gradeInput.value);
      var rowValid = true;

      if (!credits || credits < 1 || credits > 6) {
        rowValid = false;
        if (showErrors) { creditsInput.classList.add('invalid'); }
      }
      if (points === null) {
        rowValid = false;
        if (showErrors) { gradeInput.classList.add('invalid'); }
      }

      if (!rowValid) { valid = false; return; }

      creditsSum += credits;
      pointsSum += credits * points;
      counted += 1;
    });

    var gpaValue = document.getElementById('gpaValue');
    var creditsEl = document.getElementById('gpaCredits');
    var coursesEl = document.getElementById('gpaCourses');
    var standingEl = document.getElementById('gpaStanding');

    if (!valid || counted === 0) {
      if (gpaValue) { gpaValue.textContent = '—'; }
      if (creditsEl) { creditsEl.textContent = '0'; }
      if (coursesEl) { coursesEl.textContent = '0'; }
      if (standingEl) { standingEl.textContent = '—'; }
      return null;
    }

    var gpa = pointsSum / creditsSum;

    if (gpaValue) { gpaValue.textContent = gpa.toFixed(2); }
    if (creditsEl) { creditsEl.textContent = String(creditsSum); }
    if (coursesEl) { coursesEl.textContent = String(counted); }
    if (standingEl) {
      standingEl.textContent =
        gpa >= 3.5 ? t('dash.standingExcellent') :
        gpa >= 3.0 ? t('dash.standingGood') :
        gpa >= 2.0 ? t('dash.standingFair') : t('dash.standingRisk');
    }

    return { gpa: gpa, credits: creditsSum, courses: counted, rows: rows };
  }

  function paintGpaStat(result) {
    var statGpa = document.getElementById('statGpa');
    if (!statGpa) { return; }
    if (result && result.gpa) { statGpa.textContent = result.gpa.toFixed(2); }
  }

  function saveGpa() {
    var result = calculate(true);
    if (!result) {
      UI.toast(t('toast.gpaInvalid'), 'err');
      return;
    }
    UI.store.set('gpa', { rows: result.rows, gpa: result.gpa, credits: result.credits, courses: result.courses });
    UI.toast(t('toast.gpaSaved'), 'ok');
    paintGpaStat(result);
  }

  function resetGpa() {
    if (!rowsEl) { return; }
    rowsEl.querySelectorAll('.gpa-row:not(.is-head)').forEach(function (row) { row.remove(); });
    addRow({ credits: '3' });
    addRow({ credits: '3' });
    addRow({ credits: '3' });
    UI.store.remove('gpa');
    ['gpaValue', 'gpaStanding'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.textContent = '—'; }
    });
    ['gpaCredits', 'gpaCourses'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.textContent = '0'; }
    });
    UI.toast(t('toast.gpaReset'), 'info');
  }

  function wireGpa() {
    rowsEl = document.getElementById('gpaRows');
    if (!rowsEl) { return; }

    var saved = UI.store.get('gpa', null);

    if (saved && Array.isArray(saved.rows) && saved.rows.length) {
      saved.rows.forEach(function (row) { addRow(row); });
    } else {
      addRow({ credits: '3' });
      addRow({ credits: '3' });
      addRow({ credits: '3' });
    }

    rowsEl.addEventListener('click', function (event) {
      var btn = event.target.closest('.remove-row');
      if (!btn) { return; }
      var row = btn.closest('.gpa-row');
      if (row) { row.remove(); }
      if (!rowsEl.querySelector('.gpa-row:not(.is-head)')) { addRow({ credits: '3' }); }
      calculate(false);
    });

    // Live recalculation as the student types.
    rowsEl.addEventListener('input', function () { calculate(false); });
    rowsEl.addEventListener('change', function () { calculate(false); });

    var addBtn = document.getElementById('gpaAdd');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        addRow({ credits: '3' });
        var rows = rowsEl.querySelectorAll('.gpa-row:not(.is-head)');
        var last = rows[rows.length - 1];
        if (last) { last.querySelector('.gpa-name').focus(); }
      });
    }

    var calcBtn = document.getElementById('gpaCalc');
    if (calcBtn) {
      calcBtn.addEventListener('click', function () {
        var result = calculate(true);
        if (result) {
          paintGpaStat(result);
          UI.toast(t('dash.gpaResultGpa') + ': ' + result.gpa.toFixed(2), 'ok');
        } else {
          UI.toast(t('toast.gpaInvalid'), 'err');
        }
      });
    }

    var saveBtn = document.getElementById('gpaSave');
    if (saveBtn) { saveBtn.addEventListener('click', saveGpa); }

    var resetBtn = document.getElementById('gpaReset');
    if (resetBtn) { resetBtn.addEventListener('click', resetGpa); }

    var result = calculate(false);
    if (saved && saved.gpa) {
      paintGpaStat(saved);
      var gpaValue = document.getElementById('gpaValue');
      if (gpaValue) { gpaValue.textContent = Number(saved.gpa).toFixed(2); }
    } else if (result) {
      paintGpaStat(result);
    }

    document.addEventListener('campushub:lang', function () {
      // Re-render the rows so placeholders and labels follow the language.
      var current = rowData();
      rowsEl.querySelectorAll('.gpa-row:not(.is-head)').forEach(function (row) { row.remove(); });
      if (current.length) {
        current.forEach(function (row) { addRow(row); });
      } else {
        addRow({ credits: '3' });
      }
      calculate(false);
    });
  }

  /* -------------------------------------------------------------- progress -- */
  function animateProgress() {
    var bars = document.querySelectorAll('.progress-bar[data-progress]');
    if (!bars.length) { return; }

    function fill(bar) {
      var value = Math.max(0, Math.min(100, parseInt(bar.getAttribute('data-progress'), 10) || 0));
      bar.style.width = value + '%';
    }

    if (!('IntersectionObserver' in window)) {
      bars.forEach(fill);
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          fill(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });

    bars.forEach(function (bar) { observer.observe(bar); });
  }

  function boot() {
    wireEnrolled();
    wireGpa();
    animateProgress();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
