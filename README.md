# CampusHub — Your University. Your Journey. Your Future.

A premium, bilingual university student portal built as a Web Technology course project.
Seven pages, two languages, two themes, a real CSS 3D hero, a working GPA calculator, a
course catalogue with persistent enrolment, and a local campus assistant.

**No frameworks. No backend. No build step.** Just HTML5, CSS3 and vanilla JavaScript,
with `localStorage` for persistence.

---

## Team

| # | Name | Role |
|---|------|------|
| 1 | Mohamed Esam | Team lead, design system, home page, 3D hero |
| 2 | Nouredin Negm | JavaScript, course catalogue logic, LocalStorage |
| 3 | Mahmoud Eldamaty | UI, forms, validation, responsive layout, RTL |
| 4 | Mohamed Reda | Bilingual content, schedule tables, testing |

---

## Run it

1. Download or clone the folder.
2. Open `index.html` in any modern browser.

That is all — there is nothing to install and nothing to compile. If you prefer a local
server (recommended for the video and fonts):

```bash
# from the project folder, any static server works
python3 -m http.server 8000
# then open http://localhost:8000
```

---

## Pages

| Page | What it does |
|------|--------------|
| `index.html` | Landing page: 3D hero, animated statistics, departments, popular courses, events, testimonials, team |
| `departments.html` | Department directory with search, field filters and a details modal |
| `courses.html` | Course catalogue: search, filter by department and level, details modal, enrolment with duplicate prevention |
| `schedule.html` | Weekly timetable (colspan, rowspan, zebra rows) plus the midterm exam table and a live "next class" countdown |
| `student-life.html` | Editorial page: feature story, club strip, event registration, gallery lightbox, video and embedded tour |
| `dashboard.html` | Student profile, enrolled courses, academic progress, notifications and the weighted GPA calculator |
| `contact.html` | Registration form with full JavaScript validation, contact details, office hours, map and FAQ |

---

## Features

**Visual identity**
- Dark and light themes with the palette from the brief, remembered in `localStorage`.
- Inter for English, Cairo for Arabic.
- Glassmorphism, gradient borders, soft shadows, scroll reveal, counters, magnetic buttons,
  card tilt, custom desktop cursor, particle canvas and a page loader.

**Real 3D**
- The hero is a CSS 3D scene: an orb, three orbit rings and four geometric shapes, each on its
  own `translateZ` layer inside a `perspective` container.
- `js/main.js` rotates the scene with the mouse (rotateX/rotateY) and parallaxes the floating
  chips in the opposite direction, so depth responds to the pointer rather than sitting still.

**Bilingual**
- Every page, button, form message, table header and assistant reply exists in Arabic and English.
- `dir="rtl"` and `lang="ar"` are applied before the first paint, so there is no flash of the
  wrong language, and the choice is remembered between visits.

**Campus AI assistant**
- Knows which page you are on, greets first-time visitors with a four-step tour, offers quick
  actions that really do something (navigate, toggle the theme, explain a feature) and answers
  typed questions in both languages.
- It is a **local** assistant: keyword intents mapped to predefined replies. No AI model and no
  external API is connected, and no API key exists anywhere in the code.
- To connect a real model later, replace the `reply()` function in `js/assistant.js` with a call
  to your own backend endpoint and keep the same return shape (a string).

**Data**
- Enrolment, GPA rows, event and club registrations, the newsletter email and the registration
  confirmation are stored in `localStorage` under `campushub.*` keys.
- The registration form never stores the password — only a flag that one was set.

---

## Project structure

```
CampusHub/
├── index.html
├── departments.html
├── courses.html
├── schedule.html
├── student-life.html
├── dashboard.html
├── contact.html
├── css/
│   ├── themes.css        design tokens for both themes
│   ├── style.css         reset, layout, shared components
│   ├── animations.css    keyframes, reveal, 3D hero motion, loader, cursor
│   ├── responsive.css    breakpoints: 1180 / 980 / 860 / 760 / 560
│   ├── home.css          page character: cinematic landing
│   ├── departments.css   page character: academic directory
│   ├── courses.css       page character: catalogue with sidebar
│   ├── schedule.css      page character: timetable
│   ├── student-life.css  page character: editorial magazine
│   ├── dashboard.css     page character: dashboard widgets
│   └── contact.css       page character: registration desk
├── js/
│   ├── theme.js          theme before first paint + toggle
│   ├── language.js       EN/AR dictionary + translation engine
│   ├── main.js           loader, cursor, particles, nav, reveal, tilt, toasts, modals, widgets
│   ├── assistant.js      Campus AI: intents, chat UI, onboarding tour
│   ├── courses.js        departments + courses data, search, filter, enrolment, modals
│   ├── dashboard.js      enrolled list, progress bars, GPA calculator
│   └── validation.js     registration form validation and confirmation
├── images/               SVG artwork (no external image requests)
├── videos/               short campus loop used by the video element
├── test/                 headless Chrome checks used while building (optional)
└── README.md
```

---

## Grading scale (configurable)

The GPA calculator uses a 4.0 scale:

| Grade | A | A− | B+ | B | B− | C+ | C | C− | D | F |
|-------|---|---|----|---|----|----|---|----|---|---|
| Points | 4.0 | 3.7 | 3.3 | 3.0 | 2.7 | 2.3 | 2.0 | 1.7 | 1.0 | 0.0 |

Formula: `GPA = Σ (credit hours × grade points) ÷ Σ (credit hours)`

Change the `SCALE` array at the top of `js/dashboard.js` to match your faculty's official scale.

---

## Academic checklist

| Requirement | Where |
|-------------|-------|
| Five or more HTML pages, correct DOCTYPE, head, title, meta | every `.html` file |
| Consistent navigation, working internal and external links, active state | `.site-header` on all pages, active state set from `body[data-page]` |
| Headings h1–h6, paragraphs, strong/em/mark/abbr, blockquote | `index.html` (h4–h6 in the footer) |
| header, nav, main, section, article, aside, footer | all pages |
| Images with meaningful `alt`, video, iframe | `student-life.html`, `index.html` |
| UL with custom bullets, OL, nested lists | `student-life.html`, `index.html`, `departments.html` |
| Tables with `th`, `colspan`, `rowspan`, borders, zebra rows, hover | `schedule.html` (two tables) |
| Form: text, email, password, radio, checkbox, select, textarea, submit, labels, required | `contact.html` |
| CSS: element, class and id selectors; `:link`, `:visited`, `:hover`, `:active` | `css/style.css` sections 2–3, `#heroTitle`, `.card` |
| Box model, flexbox, responsive design | `css/style.css`, `css/responsive.css` |
| JavaScript: validation, events, DOM manipulation, dynamic content, search, filtering, LocalStorage | `js/*.js` |

---

## Browser support

Chrome, Edge, Firefox and Safari (current versions). The layout is tested at 1440, 768 and
390 pixels wide. `prefers-reduced-motion` turns off the decorative animation.

---

## Notes

- All artwork in `images/` is original SVG, so nothing depends on an external image host.
- Fonts load from Google Fonts; the site still works offline with system fallbacks.
- The site is a front-end demonstration: no data is sent to a server and no real account is created.
