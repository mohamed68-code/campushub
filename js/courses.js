/* ==========================================================================
   CampusHub — courses.js
   The data layer for the catalog and the department directory, plus the
   search / filter / enrolment logic and both detail modals.
   Enrolments live in LocalStorage under campushub.enrollments.
   ========================================================================== */
(function () {
  'use strict';

  var t = function (key, vars) { return window.CampusI18n.t(key, vars); };
  var UI = window.CampusUI;

  /* ------------------------------------------------------------------ data -- */
  var DEPARTMENTS = [
    {
      id: 'cs',
      tag: 'technology',
      tagKey: 'home.deptTagTech',
      nameKey: 'dept.csName',
      shortKey: 'dept.csShort',
      longKey: 'dept.csLong',
      image: 'images/dept-cs.svg',
      students: '1,240',
      labs: 2,
      years: 4,
      programs: ['Software Engineering', 'Artificial Intelligence', 'Data Science', 'Cyber Security', 'Computer Graphics', 'Information Systems']
    },
    {
      id: 'it',
      tag: 'technology',
      tagKey: 'home.deptTagTech',
      nameKey: 'dept.itName',
      shortKey: 'dept.itShort',
      longKey: 'dept.itLong',
      image: 'images/dept-it.svg',
      students: '980',
      labs: 3,
      years: 4,
      programs: ['Network Engineering', 'Cloud Computing', 'Systems Administration', 'IT Support', 'Database Administration']
    },
    {
      id: 'eng',
      tag: 'engineering',
      tagKey: 'home.deptTagEng',
      nameKey: 'dept.engName',
      shortKey: 'dept.engShort',
      longKey: 'dept.engLong',
      image: 'images/dept-eng.svg',
      students: '1,510',
      labs: 4,
      years: 5,
      programs: ['Mechatronics', 'Electronics', 'Control Systems', 'Civil Engineering', 'Embedded Design', 'Materials', 'Robotics']
    },
    {
      id: 'biz',
      tag: 'business',
      tagKey: 'home.deptTagBiz',
      nameKey: 'dept.bizName',
      shortKey: 'dept.bizShort',
      longKey: 'dept.bizLong',
      image: 'images/dept-biz.svg',
      students: '1,120',
      labs: 1,
      years: 4,
      programs: ['Accounting', 'Marketing', 'Entrepreneurship', 'Operations']
    }
  ];

  var COURSES = [
    {
      id: 'cs-301', code: 'CS-301', dept: 'cs', level: 'beginner', credits: 3, hours: 3,
      icon: '🌐', tagKey: 'course.mostPopular', seats: 12, instructor: 'Dr. A. Fathy',
      titleKey: 'course.webTitle', shortKey: 'course.webShort', descKey: 'course.webDesc',
      topics: ['Semantic HTML5', 'Flexbox and Grid', 'CSS variables and themes', 'DOM scripting', 'Accessibility review']
    },
    {
      id: 'cs-410', code: 'CS-410', dept: 'cs', level: 'advanced', credits: 3, hours: 3,
      icon: '🤖', seats: 6, instructor: 'Dr. S. Nabil',
      titleKey: 'course.aiTitle', shortKey: 'course.aiShort', descKey: 'course.aiDesc',
      topics: ['Search and heuristics', 'Constraint satisfaction', 'Probabilistic reasoning', 'Intro to machine learning', 'Game-playing agent project']
    },
    {
      id: 'cs-220', code: 'CS-220', dept: 'cs', level: 'intermediate', credits: 3, hours: 3,
      icon: '🗄️', seats: 15, instructor: 'Dr. M. Adel',
      titleKey: 'course.dbTitle', shortKey: 'course.dbShort', descKey: 'course.dbDesc',
      topics: ['ER modelling', 'Normalisation', 'Indexes and transactions', 'SQL joins and aggregates', 'Views and stored procedures']
    },
    {
      id: 'cs-101', code: 'CS-101', dept: 'cs', level: 'beginner', credits: 3, hours: 3,
      icon: '💡', seats: 20, instructor: 'Dr. H. Mansour',
      titleKey: 'course.progTitle', shortKey: 'course.progShort', descKey: 'course.progDesc',
      topics: ['Variables and control flow', 'Functions and scope', 'Arrays and objects', 'Debugging habits', 'Weekly problem sets']
    },
    {
      id: 'it-210', code: 'IT-210', dept: 'it', level: 'intermediate', credits: 3, hours: 3,
      icon: '🛰️', seats: 9, instructor: 'Eng. R. Sami',
      titleKey: 'course.netTitle', shortKey: 'course.netShort', descKey: 'course.netDesc',
      topics: ['TCP/IP stack', 'Addressing and routing', 'DNS and HTTP', 'Packet capture labs', 'Basic network security']
    },
    {
      id: 'it-330', code: 'IT-330', dept: 'it', level: 'advanced', credits: 3, hours: 3,
      icon: '🔐', seats: 10, instructor: 'Dr. K. Zaki',
      titleKey: 'course.secTitle', shortKey: 'course.secShort', descKey: 'course.secDesc',
      topics: ['Threat modelling', 'Authentication and encryption', 'Web vulnerabilities', 'Safe configuration', 'Isolated attack lab']
    },
    {
      id: 'eng-215', code: 'ENG-215', dept: 'eng', level: 'intermediate', credits: 4, hours: 4,
      icon: '📱', seats: 14, instructor: 'Eng. T. Farid',
      titleKey: 'course.mobTitle', shortKey: 'course.mobShort', descKey: 'course.mobDesc',
      topics: ['Small-screen patterns', 'Offline storage', 'Notifications', 'Store release process', 'Peer feedback round']
    },
    {
      id: 'bus-110', code: 'BUS-110', dept: 'biz', level: 'beginner', credits: 3, hours: 3,
      icon: '🚀', seats: 25, instructor: 'Dr. N. Halim',
      titleKey: 'course.bizTitle', shortKey: 'course.bizShort', descKey: 'course.bizDesc',
      topics: ['Opportunity spotting', 'Business models', 'Pricing', 'Funding basics', 'Pitch day']
    }
  ];

  var LEVEL_KEY = {
    beginner: 'course.levelBeginner',
    intermediate: 'course.levelIntermediate',
    advanced: 'course.levelAdvanced'
  };

  /* ------------------------------------------------------------- enrolments -- */
  function enrolledIds() {
    var value = UI.store.get('enrollments', []);
    return Array.isArray(value) ? value : [];
  }

  function isEnrolled(id) {
    return enrolledIds().indexOf(id) !== -1;
  }

  function enroll(id) {
    var list = enrolledIds();
    if (list.indexOf(id) !== -1) {
      UI.toast(t('toast.alreadyEnrolled'), 'err');
      return false;
    }
    list.push(id);
    UI.store.set('enrollments', list);
    document.dispatchEvent(new CustomEvent('campushub:enrollments', { detail: { id: id, enrolled: true } }));
    UI.toast(t('toast.enrolled'), 'ok');
    return true;
  }

  function drop(id) {
    var list = enrolledIds().filter(function (item) { return item !== id; });
    UI.store.set('enrollments', list);
    document.dispatchEvent(new CustomEvent('campushub:enrollments', { detail: { id: id, enrolled: false } }));
    UI.toast(t('toast.dropped'), 'info');
  }

  function findCourse(id) {
    for (var i = 0; i < COURSES.length; i += 1) {
      if (COURSES[i].id === id) { return COURSES[i]; }
    }
    return null;
  }

  function deptName(deptId) {
    for (var i = 0; i < DEPARTMENTS.length; i += 1) {
      if (DEPARTMENTS[i].id === deptId) { return t(DEPARTMENTS[i].nameKey); }
    }
    return '';
  }

  /* --------------------------------------------------------- course catalog -- */
  var courseState = { query: '', dept: 'all', level: 'all', onlyEnrolled: false };

  function courseMatches(course) {
    if (courseState.dept !== 'all' && course.dept !== courseState.dept) { return false; }
    if (courseState.level !== 'all' && course.level !== courseState.level) { return false; }
    if (courseState.onlyEnrolled && !isEnrolled(course.id)) { return false; }
    if (!courseState.query) { return true; }
    var haystack = [
      course.code,
      t(course.titleKey),
      t(course.shortKey),
      deptName(course.dept)
    ].join(' ').toLowerCase();
    return haystack.indexOf(courseState.query.toLowerCase()) !== -1;
  }

  function courseRow(course) {
    var enrolled = isEnrolled(course.id);
    var article = document.createElement('article');
    article.className = 'course-row' + (enrolled ? ' is-enrolled' : '');
    article.setAttribute('data-id', course.id);

    var badge = course.tagKey ? '<span class="badge accent">' + t(course.tagKey) + '</span>' : '';
    if (enrolled) { badge = '<span class="badge ok">' + t('common.enrolled') + '</span>' + badge; }

    article.innerHTML =
      '<span class="course-icon" aria-hidden="true">' + course.icon + '</span>' +
      '<div class="course-row-main">' +
        '<div class="course-row-head">' +
          '<span class="course-code">' + course.code + '</span>' +
          '<h3>' + t(course.titleKey) + '</h3>' +
          badge +
        '</div>' +
        '<p>' + t(course.shortKey) + '</p>' +
        '<div class="course-meta">' +
          '<span>🏛 ' + deptName(course.dept) + '</span>' +
          '<span>⏱ ' + course.credits + ' ' + t('course.creditsLabel') + '</span>' +
          '<span>📈 ' + t(LEVEL_KEY[course.level]) + '</span>' +
          '<span>👥 ' + course.seats + ' ' + t('course.seats') + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="course-row-actions">' +
        '<button class="btn btn-sm ' + (enrolled ? 'btn-ghost' : '') + '" type="button" data-enroll="' + course.id + '" aria-pressed="' + enrolled + '">' +
          (enrolled ? t('common.enrolled') : t('common.enroll')) +
        '</button>' +
        '<button class="btn btn-sm btn-soft" type="button" data-details="' + course.id + '">' + t('common.details') + '</button>' +
      '</div>';

    return article;
  }

  function renderCourses() {
    var grid = document.getElementById('courseGrid');
    if (!grid) { return; }

    var list = COURSES.filter(courseMatches);
    grid.innerHTML = '';

    list.forEach(function (course) {
      grid.appendChild(courseRow(course));
    });

    var empty = document.getElementById('coursesEmpty');
    if (empty) { empty.hidden = list.length !== 0; }

    var count = document.getElementById('courseCount');
    if (count) { count.textContent = list.length + ' ' + t('courses.count'); }

    var badge = document.getElementById('enrolledCount');
    if (badge) { badge.textContent = String(enrolledIds().length); }
  }

  function openCourseModal(id) {
    var course = findCourse(id);
    var modal = document.getElementById('courseModal');
    if (!course || !modal) { return; }

    document.getElementById('courseModalCode').textContent = course.code;
    document.getElementById('courseModalTitle').textContent = t(course.titleKey);
    document.getElementById('courseModalText').textContent = t(course.descKey);

    var facts = document.getElementById('courseModalFacts');
    facts.innerHTML =
      '<div><b>' + course.credits + ' ' + t('course.creditsLabel') + '</b><span>' + t('dash.gpaCredits') + '</span></div>' +
      '<div><b>' + t(LEVEL_KEY[course.level]) + '</b><span>' + t('course.level') + '</span></div>' +
      '<div><b>' + deptName(course.dept) + '</b><span>' + t('course.department') + '</span></div>' +
      '<div><b>' + course.instructor + '</b><span>' + t('course.instructor') + '</span></div>';

    var topics = document.getElementById('courseModalTopics');
    topics.innerHTML = '';
    course.topics.forEach(function (topic) {
      var li = document.createElement('li');
      li.textContent = topic;
      topics.appendChild(li);
    });

    var enrollBtn = document.getElementById('courseModalEnroll');
    if (enrollBtn) {
      var enrolled = isEnrolled(course.id);
      enrollBtn.textContent = enrolled ? t('common.enrolled') : t('common.enroll');
      enrollBtn.className = 'btn btn-sm' + (enrolled ? ' btn-ghost' : '');
      enrollBtn.setAttribute('data-enroll', course.id);
      enrollBtn.setAttribute('aria-pressed', String(enrolled));
    }

    UI.openModal(modal);
  }

  function wireCatalog() {
    var grid = document.getElementById('courseGrid');
    if (!grid) { return; }

    renderCourses();

    grid.addEventListener('click', function (event) {
      var enrollBtn = event.target.closest('[data-enroll]');
      if (enrollBtn) {
        var id = enrollBtn.getAttribute('data-enroll');
        if (isEnrolled(id)) {
          drop(id);
        } else {
          enroll(id);
        }
        renderCourses();
        var modal = document.getElementById('courseModal');
        if (modal && modal.classList.contains('is-open')) { openCourseModal(id); }
        return;
      }
      var detailsBtn = event.target.closest('[data-details]');
      if (detailsBtn) { openCourseModal(detailsBtn.getAttribute('data-details')); }
    });

    var search = document.getElementById('courseSearch');
    if (search) {
      search.addEventListener('input', function () {
        courseState.query = search.value.trim();
        renderCourses();
      });
    }

    var filters = document.getElementById('courseFilters');
    if (filters) {
      filters.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-filter]');
        if (!btn) { return; }
        courseState.dept = btn.getAttribute('data-filter');
        filters.querySelectorAll('[data-filter]').forEach(function (item) {
          item.setAttribute('aria-pressed', String(item === btn));
        });
        renderCourses();
      });
    }

    var level = document.getElementById('levelFilter');
    if (level) {
      level.addEventListener('change', function () {
        courseState.level = level.value;
        renderCourses();
      });
    }

    var only = document.getElementById('onlyEnrolled');
    if (only) {
      only.addEventListener('change', function () {
        courseState.onlyEnrolled = only.checked;
        renderCourses();
      });
    }

    function reset() {
      courseState = { query: '', dept: 'all', level: 'all', onlyEnrolled: false };
      if (search) { search.value = ''; }
      if (level) { level.value = 'all'; }
      if (only) { only.checked = false; }
      if (filters) {
        filters.querySelectorAll('[data-filter]').forEach(function (item) {
          item.setAttribute('aria-pressed', String(item.getAttribute('data-filter') === 'all'));
        });
      }
      renderCourses();
    }

    var resetBtn = document.getElementById('courseReset');
    if (resetBtn) { resetBtn.addEventListener('click', reset); }
    var emptyReset = document.getElementById('coursesEmptyReset');
    if (emptyReset) { emptyReset.addEventListener('click', reset); }

    var modalEnroll = document.getElementById('courseModalEnroll');
    if (modalEnroll) {
      modalEnroll.addEventListener('click', function () {
        var id = modalEnroll.getAttribute('data-enroll');
        if (!id) { return; }
        if (isEnrolled(id)) { drop(id); } else { enroll(id); }
        renderCourses();
        openCourseModal(id);
      });
    }

    document.addEventListener('campushub:lang', renderCourses);
    document.addEventListener('campushub:enrollments', function () {
      var badge = document.getElementById('enrolledCount');
      if (badge) { badge.textContent = String(enrolledIds().length); }
    });
  }

  /* ------------------------------------------------------- department list -- */
  var deptState = { query: '', tag: 'all' };

  function deptMatches(dept) {
    if (deptState.tag !== 'all' && dept.tag !== deptState.tag) { return false; }
    if (!deptState.query) { return true; }
    var haystack = [t(dept.nameKey), t(dept.shortKey), t(dept.longKey), dept.programs.join(' ')].join(' ').toLowerCase();
    return haystack.indexOf(deptState.query.toLowerCase()) !== -1;
  }

  function deptRow(dept, index) {
    var article = document.createElement('article');
    article.className = 'dept-row reveal';
    article.setAttribute('data-tag', dept.tag);
    article.innerHTML =
      '<div class="dept-row-media">' +
        '<span class="dept-index">' + ('0' + (index + 1)).slice(-2) + '</span>' +
        '<img src="' + dept.image + '" alt="' + t(dept.nameKey) + '">' +
        '<span class="dept-media-tag">' + t(dept.tagKey) + '</span>' +
      '</div>' +
      '<div class="dept-row-body">' +
        '<span class="badge accent">' + t(dept.tagKey) + '</span>' +
        '<h2>' + t(dept.nameKey) + '</h2>' +
        '<p>' + t(dept.shortKey) + '</p>' +
        '<div class="dept-facts">' +
          '<div><b>' + dept.students + '</b><span>' + t('dept.factStudents') + '</span></div>' +
          '<div><b>' + dept.programs.length + '</b><span>' + t('dept.factPrograms') + '</span></div>' +
          '<div><b>' + dept.labs + '</b><span>' + t('dept.factLabs') + '</span></div>' +
        '</div>' +
        '<div class="dept-programs">' +
          dept.programs.slice(0, 4).map(function (program) { return '<span>' + program + '</span>'; }).join('') +
        '</div>' +
        '<div class="row">' +
          '<button class="btn btn-sm" type="button" data-dept-details="' + dept.id + '">' + t('common.details') + '</button>' +
          '<a class="btn btn-sm btn-ghost" href="courses.html">' + t('common.viewCourses') + '</a>' +
        '</div>' +
      '</div>';
    return article;
  }

  function renderDepartments() {
    var grid = document.getElementById('deptGrid');
    if (!grid) { return; }

    var list = DEPARTMENTS.filter(deptMatches);
    grid.innerHTML = '';
    list.forEach(function (dept, index) { grid.appendChild(deptRow(dept, index)); });

    var empty = document.getElementById('deptEmpty');
    if (empty) { empty.hidden = list.length !== 0; }

    var count = document.getElementById('deptCount');
    if (count) { count.textContent = list.length + ' / ' + DEPARTMENTS.length; }

    // Re-run the reveal animation for the freshly rendered rows.
    window.requestAnimationFrame(function () {
      grid.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-visible'); });
    });
  }

  function openDeptModal(id) {
    var dept = null;
    DEPARTMENTS.forEach(function (item) { if (item.id === id) { dept = item; } });
    var modal = document.getElementById('deptModal');
    if (!dept || !modal) { return; }

    document.getElementById('deptModalTag').textContent = t(dept.tagKey);
    document.getElementById('deptModalTitle').textContent = t(dept.nameKey);
    document.getElementById('deptModalText').textContent = t(dept.longKey);
    var img = document.getElementById('deptModalImg');
    img.src = dept.image;
    img.alt = t(dept.nameKey);

    var facts = document.getElementById('deptModalFacts');
    facts.innerHTML =
      '<div><b>' + dept.students + '</b><span>' + t('dept.factStudents') + '</span></div>' +
      '<div><b>' + dept.programs.length + '</b><span>' + t('dept.factPrograms') + '</span></div>' +
      '<div><b>' + dept.labs + '</b><span>' + t('dept.factLabs') + '</span></div>' +
      '<div><b>' + dept.years + '</b><span>' + t('dept.factYears') + '</span></div>';

    var programs = document.getElementById('deptModalPrograms');
    if (programs) {
      programs.innerHTML = dept.programs.map(function (p) { return '<span>' + p + '</span>'; }).join('');
    }

    UI.openModal(modal);
  }

  function wireDepartments() {
    var grid = document.getElementById('deptGrid');
    if (!grid) { return; }

    renderDepartments();

    var search = document.getElementById('deptSearch');
    if (search) {
      search.addEventListener('input', function () {
        deptState.query = search.value.trim();
        renderDepartments();
      });
    }

    var filters = document.getElementById('deptFilters');
    if (filters) {
      filters.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-filter]');
        if (!btn) { return; }
        deptState.tag = btn.getAttribute('data-filter');
        filters.querySelectorAll('[data-filter]').forEach(function (item) {
          item.setAttribute('aria-pressed', String(item === btn));
        });
        renderDepartments();
      });
    }

    var reset = document.getElementById('deptReset');
    if (reset) {
      reset.addEventListener('click', function () {
        deptState = { query: '', tag: 'all' };
        if (search) { search.value = ''; }
        if (filters) {
          filters.querySelectorAll('[data-filter]').forEach(function (item) {
            item.setAttribute('aria-pressed', String(item.getAttribute('data-filter') === 'all'));
          });
        }
        renderDepartments();
      });
    }

    grid.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-dept-details]');
      if (btn) { openDeptModal(btn.getAttribute('data-dept-details')); }
    });

    document.addEventListener('campushub:lang', renderDepartments);
  }

  /* ------------------------------------------------------------------- boot -- */
  function boot() {
    wireCatalog();
    wireDepartments();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.CampusCourses = {
    COURSES: COURSES,
    DEPARTMENTS: DEPARTMENTS,
    enrolledIds: enrolledIds,
    isEnrolled: isEnrolled,
    enroll: enroll,
    drop: drop,
    find: findCourse,
    deptName: deptName,
    levelKey: function (level) { return t(LEVEL_KEY[level]); },
    refresh: renderCourses
  };
})();
