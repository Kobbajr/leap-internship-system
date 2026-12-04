/**
 * helpers.js  (file 1 of 4)
 * ------------------------------------------------------------------
 * The foundation of the front end. It contains:
 *   1. Small helper functions (escape text, format dates, build badges, tables, charts)
 *   2. The icon set (inline SVG)
 *   3. The data store: demo data, saving to the browser, lookups
 *   4. The assessment calculations (Log Book, Form D, Self Evaluation, Report, Career Fair)
 *   5. The eligibility rules and the demo data (seed)
 * Nothing here draws a page; the other files use these tools to do that.
 */
'use strict';
/* ================= helpers ================= */
const KEY = 'leap_fe_demo_v3',
  SKEY = 'leap_fe_session_v3';
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const addDays = (n, from = new Date()) => {
  const d = new Date(from);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const fmtD = (s) =>
  s
    ? new Date(s.length <= 10 ? s + 'T00:00' : s).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';
const fmtDT = (s) =>
  s
    ? new Date(s).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';
const ROLES = {
  student: 'Student',
  admin: 'LEAP Coordinator/Management',
  supervisor: 'Academic Supervisor',
  lecturer: 'Academic Lecturer',
  host: 'Host Organisation',
};
const IC = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
  briefcase:
    '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 7M18 21a6 6 0 0 0-3-5"/>',
  settings:
    '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  building:
    '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
  clip: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  logout: '<path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  print:
    '<path d="M7 9V3h10v6M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2"/><rect x="7" y="14" width="10" height="7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 14h2v6h-4M14 18h2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  pin: '<path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z"/><circle cx="12" cy="9" r="2.6"/>',
  phone:
    '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  play: '<path d="m8 5 12 7-12 7z"/>',
};
const ico = (n, st = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${st}>${IC[n] || ''}</svg>`;
const initials = (n) =>
  n
    .split(' ')
    .filter((x) => !/^(Dr|Mr|Prof|Ing)\.?$/.test(x))
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase();
const firstName = (n) =>
  String(n || '')
    .replace(/^(Dr|Mr|Mrs|Ms|Miss|Prof|Ing)\.?\s+/i, '')
    .split(' ')[0];
const BADGE = {
  approved: 'ok',
  confirmed: 'ok',
  active: 'ok',
  eligible: 'ok',
  published: 'ok',
  done: 'ok',
  completed: 'ok',
  marked: 'ok',
  submitted: 'warn',
  requested: 'warn',
  pending: 'warn',
  draft: 'warn',
  doing: 'warn',
  todo: 'info',
  returned: 'bad',
  declined: 'bad',
  not_eligible: 'bad',
  disabled: 'bad',
  late: 'bad',
  sync: 'info',
};
const badge = (s) =>
  `<span class="badge b-${BADGE[s] || 'info'}">${esc(
    String(s)
      .replace('_', ' ')
      .replace(/^./, (c) => c.toUpperCase()),
  )}</span>`;
const bar = (p, cls = '') =>
  `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div>`;
const stat = (label, val, icon = 'chart', cls = '', hint = '') =>
  `<div class="stat ${cls}"><div class="ic">${ico(icon)}</div><div><b>${val}</b><span>${esc(label)}${hint ? ' &middot; ' + esc(hint) : ''}</span></div></div>`;
const empty = (msg, icon = 'file') => `<div class="empty">${ico(icon)}<div>${esc(msg)}</div></div>`;
const donut = (pct, label = '') => {
  const c = 2 * Math.PI * 52,
    v = (c * Math.max(0, Math.min(100, pct))) / 100;
  return `<div class="donut"><svg width="130" height="130" viewBox="0 0 130 130"><circle cx="65" cy="65" r="52" fill="none" stroke="#ece5d4" stroke-width="13"/><circle cx="65" cy="65" r="52" fill="none" stroke="#1c5d46" stroke-width="13" stroke-linecap="round" stroke-dasharray="${v} ${c}"/></svg><b>${label || Math.round(pct) + '%'}</b></div>`;
};
const tbl = (heads, rows, emptyMsg = 'Nothing to show yet.') =>
  rows.length
    ? `<div class="tw"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : empty(emptyMsg);
const qrSvg = (text, cell = 3) => {
  try {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    return q.createSvgTag(cell, 0);
  } catch (e) {
    return '';
  }
};
const code16 = () =>
  Array.from({ length: 16 }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('');
/* ================= data store ================= */
let S = null,
  ME = null,
  NET = true;
const nid = (k) => (S.seq[k] = (S.seq[k] || 0) + 1);
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
}
function load() {
  try {
    S = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch (e) {
    S = null;
  }
  if (!S || !S.users) {
    S = seed();
    save();
  }
  S.messages = Array.isArray(S.messages) ? S.messages : [];
  S.accountRequests = Array.isArray(S.accountRequests) ? S.accountRequests : [];
  S.locations = Array.isArray(S.locations) ? S.locations : [];
  S.visitDrafts = S.visitDrafts && typeof S.visitDrafts === 'object' ? S.visitDrafts : {};
  S.hostResponses = S.hostResponses && typeof S.hostResponses === 'object' ? S.hostResponses : {};
  S.logbookWeeks = S.logbookWeeks && typeof S.logbookWeeks === 'object' ? S.logbookWeeks : {};
  S.logs = Array.isArray(S.logs) ? S.logs : [];
  S.logs.forEach((entry) => {
    if (!entry.date) {
      const placement = S.placements.find((p) => p.id === entry.pid);
      if (placement) {
        const monday = new Date(placement.start + 'T00:00');
        monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
        entry.date = addDays((Math.max(1, entry.week || 1) - 1) * 7, monday);
      } else {
        entry.date = addDays(0);
      }
    }
  });
  const legacyStaff = S.users.filter((u) => ['coordinator', 'management'].includes(u.role));
  if (legacyStaff.length) {
    const profile = S.users.find((u) => u.role === 'admin') || legacyStaff[0],
      removedIds = new Set(legacyStaff.filter((u) => u.id !== profile.id).map((u) => u.id));
    profile.role = 'admin';
    try {
      const sessionId = +localStorage.getItem(SKEY);
      if (removedIds.has(sessionId)) localStorage.setItem(SKEY, profile.id);
    } catch (e) {}
    ['apps', 'notes', 'audit'].forEach((key) => {
      (S[key] || []).forEach((item) => {
        if (removedIds.has(item.by)) item.by = profile.id;
        if (removedIds.has(item.uid)) item.uid = profile.id;
      });
    });
    S.users = S.users.filter((u) => !removedIds.has(u.id));
    save();
  }
  try {
    const id = +localStorage.getItem(SKEY);
    ME = id ? S.users.find((u) => u.id === id) : null;
  } catch (e) {
    ME = null;
  }
}
function resetDemo() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(SKEY);
  } catch (e) {}
  S = seed();
  ME = null;
  save();
}
const U = (id) => S.users.find((u) => u.id === id),
  H = (id) => S.hosts.find((h) => h.id === id);
const myApp = (uid) => S.apps.filter((a) => a.studentId === uid).sort((a, b) => b.id - a.id)[0];
const placementOf = (uid) => {
  const a = S.apps.filter((a) => a.studentId === uid).map((a) => a.id);
  return S.placements.find(
    (p) => a.includes(p.appId) && ['confirmed', 'active', 'completed'].includes(p.status),
  );
};
const appOfPl = (p) => S.apps.find((a) => a.id === p.appId);
const weeksOf = (p) => Math.max(1, Math.ceil(((new Date(p.end) - new Date(p.start)) / 864e5 + 1) / 7));
const yearOf = (s) => (s ? `Year ${Math.ceil(s / 2)} (Semester ${s})` : '-');
function notify(uid, msg, link = '') {
  S.notes.unshift({ id: nid('n'), uid, msg, link, read: false, at: new Date().toISOString() });
}
function notifyRole(role, msg, link) {
  S.users.filter((u) => u.role === role && u.status === 'active').forEach((u) => notify(u.id, msg, link));
}
function audit(act, det = '') {
  S.audit.unshift({ id: nid('au'), uid: ME ? ME.id : null, act, det, at: new Date().toISOString() });
}
/* ---------- assessment calculations (mirror the backend rules) ---------- */
const COMPS = [
  ['LOGBOOK', 'Log Book / Diary', 'practical', 'supervisor'],
  ['FORM_D', 'Supervisor Assessment (Form D)', 'practical', 'host'],
  ['SELF_EVAL', 'Student Self Evaluation', 'practical', 'student'],
  ['REPORT', 'Internship Report', 'report', 'supervisor'],
  ['CAREER_FAIR', 'Career Fair Report', 'report', 'supervisor'],
];
function formPct(pid, kind) {
  const cr = S.criteria[kind].filter((c) => c.active);
  const r = S.forms[pid + ':' + kind];
  if (!r || cr.some((c) => r[c.id] === undefined)) return null;
  const tot = cr.reduce((a, c) => a + c.max, 0);
  return tot ? Math.round((cr.reduce((a, c) => a + +r[c.id], 0) / tot) * 1000) / 10 : null;
}
function marks(pid) {
  const sc = S.scores[pid] || {};
  return {
    LOGBOOK: sc.LOGBOOK ?? null,
    FORM_D: formPct(pid, 'FORM_D'),
    SELF_EVAL: formPct(pid, 'SELF_EVAL'),
    REPORT: sc.REPORT ?? null,
    CAREER_FAIR: sc.CAREER_FAIR ?? null,
  };
}
function modules(m) {
  const w = S.weights;
  const f = (mod, codes) =>
    codes.every((c) => m[c] !== null)
      ? Math.round(codes.reduce((a, c) => a + (m[c] * w[c]) / 100, 0) * 10) / 10
      : null;
  return { practical: f('p', ['LOGBOOK', 'FORM_D', 'SELF_EVAL']), report: f('r', ['REPORT', 'CAREER_FAIR']) };
}
const grade = (x) =>
  x === null || x === undefined || !Number.isFinite(+x)
    ? '-'
    : x >= S.grades.A
      ? 'A'
      : x >= S.grades.B
        ? 'B'
        : x >= S.grades.C
          ? 'C'
          : x >= S.grades.D
            ? 'D'
            : 'F';
function eligibility(u) {
  const st = S.settings,
    semesterOk =
      u.internshipType === 'Diploma'
        ? +u.semester === 4
        : u.internshipType === 'Degree'
          ? [6, 8].includes(+u.semester)
          : +u.semester >= st.minSemester,
    has = S.placements.some(
      (p) =>
        ['requested', 'confirmed', 'active'].includes(p.status) &&
        S.apps.find((a) => a.id === p.appId && a.studentId === u.id),
    );
  return [
    {
      ok: semesterOk,
      t: u.internshipType
        ? `${u.internshipType} internship semester ${u.internshipType === 'Diploma' ? '4' : '6 or 8'}`
        : `Semester ${u.semester} of at least ${st.minSemester}`,
    },
    { ok: u.credits >= st.minCredits, t: `${u.credits} credits earned (minimum ${st.minCredits})` },
    { ok: !st.fees || u.fees, t: u.fees ? 'Tuition fees cleared' : 'Tuition fees not cleared' },
    { ok: !u.academicIssues, t: u.academicIssues ? 'Outstanding academic issues' : 'No outstanding academic issues' },
    { ok: u.gradeEligible !== false, t: u.gradeEligible === false ? 'Grade requirements not met' : 'Grade requirements met' },
    { ok: !st.block || !has, t: has ? 'Already has a placement' : 'No other active placement' },
  ];
}
/* ---------- seed (demo data) ---------- */
function seed() {
  const T = (n, e, role, extra = {}) =>
    Object.assign({ name: n, email: e, role, pw: 'Password@123', status: 'active' }, extra);
  const users = [
    T('LEAP Coordinator/Management', 'admin@leap.test', 'admin', { id: 1, pw: 'Admin@123' }),
    T('Dr. Isatu Conteh', 'supervisor1@leap.test', 'supervisor', { id: 3 }),
    T('Mr. Alpha Jalloh', 'supervisor2@leap.test', 'supervisor', { id: 4 }),
    T('Aminata Kamara', 'host1@leap.test', 'host', { id: 5, hostId: 1 }),
    T('Mohamed Bangura', 'host2@leap.test', 'host', { id: 6, hostId: 2 }),
    T('Fatmata Sesay', 'host3@leap.test', 'host', { id: 7, hostId: 3 }),
    T('Sahr Kobba', 'student1@leap.test', 'student', {
      id: 9,
      no: 'BSEM2102_5608',
      prog: 'BSc Software Engineering',
      semester: 5,
      credits: 90,
      fees: true,
    }),
    T('Mariama Sillah', 'student2@leap.test', 'student', {
      id: 10,
      no: 'BSEM2102_5611',
      prog: 'BSc Software Engineering',
      semester: 5,
      credits: 84,
      fees: true,
    }),
    T('Joseph Koroma', 'student3@leap.test', 'student', {
      id: 11,
      no: 'BSEM2102_5620',
      prog: 'BSc Information Technology',
      semester: 5,
      credits: 78,
      fees: false,
    }),
    T('Hawa Bangura', 'student4@leap.test', 'student', {
      id: 12,
      no: 'BSEM2102_5633',
      prog: 'BSc Information Technology',
      semester: 2,
      credits: 30,
      fees: true,
    }),
    T('Abdul Rahman Jalloh', 'student5@leap.test', 'student', {
      id: 13,
      no: 'BSEM2102_5640',
      prog: 'BSc Software Engineering',
      semester: 6,
      credits: 102,
      fees: true,
    }),
  ];
  const hosts = [
    {
      id: 1,
      name: 'Orange Sierra Leone',
      sector: 'Telecommunications',
      contact: 'Aminata Kamara',
      email: 'hr@orange-demo.test',
      phone: '+232 76 000001',
      address: 'Wilkinson Road, Freetown',
      status: 'active',
    },
    {
      id: 2,
      name: 'Freetown City Council ICT Unit',
      sector: 'Government',
      contact: 'Mohamed Bangura',
      email: 'ict@fcc-demo.test',
      phone: '+232 76 000002',
      address: 'Gloucester Street, Freetown',
      status: 'active',
    },
    {
      id: 3,
      name: 'Salone Tech Hub',
      sector: 'Technology startup',
      contact: 'Fatmata Sesay',
      email: 'hello@salonetech-demo.test',
      phone: '+232 76 000003',
      address: 'Aberdeen, Freetown',
      status: 'active',
    },
  ];
  const ld = [
    'Orientation, meeting the team, setting up tools and the code repository.',
    'Built the registration form and database tables for the incubator portal.',
    'Implemented login and role-based dashboards; fixed validation bugs.',
    'Wrote API endpoints for project submissions and tested them with Postman.',
    'Designed responsive pages and fixed browser compatibility issues.',
    'Assisted with deployment and server monitoring.',
    'Wrote user documentation and trained two staff members.',
    'Implemented reporting screens and exported data to Excel.',
    'Fixed reported bugs and improved page loading speed.',
    'Prepared a demo for management and gathered feedback.',
    'Added email notifications and tested edge cases.',
    'Handover meeting, final fixes and documentation.',
  ];
  const apps = [
    {
      id: 1,
      studentId: 9,
      sector: 'Technology',
      prefHost: 3,
      note: 'I want to apply my software engineering skills on real projects.',
      status: 'approved',
      elig: 'eligible',
      reasons: [],
      by: 1,
      comments: 'Welcome aboard.',
      docs: ['cv.pdf', 'transcript.pdf'],
      at: addDays(-60),
    },
    {
      id: 2,
      studentId: 10,
      sector: 'Telecommunications',
      prefHost: 1,
      note: 'I am interested in network and mobile application development.',
      status: 'submitted',
      elig: 'eligible',
      reasons: [],
      docs: ['CV_Mariama.pdf', 'transcript.pdf'],
      at: addDays(-2),
    },
    {
      id: 3,
      studentId: 11,
      sector: 'Government',
      prefHost: null,
      note: 'I would like experience in IT support for public services.',
      status: 'submitted',
      elig: 'not_eligible',
      reasons: ['Tuition fees are not cleared.'],
      docs: ['cv.pdf', 'transcript.pdf'],
      at: addDays(-1),
    },
    {
      id: 5,
      studentId: 13,
      sector: 'Telecommunications',
      prefHost: 1,
      note: 'Looking to build a career in telecoms engineering.',
      status: 'approved',
      elig: 'eligible',
      reasons: [],
      by: 1,
      comments: '',
      docs: ['cv.pdf', 'transcript.pdf'],
      at: addDays(-170),
    },
  ];
  const placements = [
    {
      id: 1,
      appId: 1,
      hostId: 3,
      supId: 3,
      start: addDays(-42),
      end: addDays(56),
      status: 'active',
      code: 'LTR1A2B3C4D5E6F7',
    },
    {
      id: 2,
      appId: 5,
      hostId: 1,
      supId: 4,
      start: addDays(-150),
      end: addDays(-30),
      status: 'completed',
      code: 'LTR9F8E7D6C5B4A3C',
    },
  ];
  const logs = [];
  let lid = 0;
  ld.slice(0, 4).forEach((a, i) =>
    logs.push({
      id: ++lid,
      pid: 1,
      week: i + 1,
      act: a,
      skills: i % 2 ? 'APIs, testing' : 'Git, HTML, CSS',
      hrs: 40,
      status: i < 3 ? 'approved' : 'pending',
      late: false,
      comment: i < 3 ? ['Good start.', 'Well documented.', 'Excellent progress.'][i] : '',
      at: addDays(-35 + i * 7),
    }),
  );
  ld.forEach((a, i) =>
    logs.push({
      id: ++lid,
      pid: 2,
      week: i + 1,
      act: a,
      skills: 'Teamwork, problem solving',
      hrs: 40,
      status: 'approved',
      late: false,
      comment: 'Approved.',
      at: addDays(-145 + i * 7),
    }),
  );
  const logbookWeeks = {
    '1:1': {
      skills:
        'Git version control, HTML and CSS layout, and the team branch and code-review workflow.',
      challenges:
        'Setting up the development environment took a day longer than planned. A senior developer helped me fix a database connection issue.',
      meeting:
        'Met the industry supervisor on Monday. Agreed the work plan for weeks 1-4 and the weekly reporting time.',
      reflection:
        'I settled in quickly and asked questions early. I need to improve my time estimates for setup tasks.',
      signedAt: addDays(-34),
    },
    '1:2': {
      skills: 'PHP form validation, MySQL table design and testing endpoints with Postman.',
      challenges:
        'A form rejected valid data because of a strict validation rule. I traced it with the supervisor and fixed the rule.',
      meeting: 'Short check-in with the academic mentor about what the weekly record should contain.',
      reflection: 'My documentation was clear. I should test edge cases earlier in each task.',
      signedAt: addDays(-27),
    },
    '1:3': {
      skills: 'Login sessions, role-based redirects and debugging with browser developer tools.',
      challenges:
        'Two users could reach the same page after login. I fixed the session check and added a test case.',
      meeting: 'Reviewed progress with the industry supervisor, who asked me to comment code more clearly.',
      reflection: 'Good progress on debugging. I need to read error messages fully before changing code.',
      signedAt: addDays(-20),
    },
    '1:4': {
      skills: 'REST endpoints, SQL joins and reading server logs to find failing requests.',
      challenges:
        'An endpoint returned the wrong rows. I rewrote the join and checked it against sample data.',
      meeting: 'Weekly meeting moved to Thursday; we agreed the remaining tasks for the month.',
      reflection: 'I am getting faster. Next week I will review my own work before requesting review.',
      signedAt: addDays(-13),
    },
  };
  const crit = {
    FORM_D: [
      ['Attendance and punctuality', 10],
      ['Technical knowledge and skills', 15],
      ['Quality of work', 15],
      ['Initiative and problem solving', 15],
      ['Communication skills', 10],
      ['Teamwork and attitude to colleagues', 10],
      ['Professional conduct and ethics', 10],
      ['Adaptability and willingness to learn', 10],
      ['Meeting deadlines', 5],
    ],
    SELF_EVAL: [
      ['Technical skills gained', 20],
      ['Communication skills developed', 15],
      ['Teamwork', 15],
      ['Time management', 15],
      ['Problem solving', 15],
      ['Professional behaviour', 10],
      ['Overall learning from the internship', 10],
    ],
  };
  let cid = 0;
  const criteria = {};
  Object.keys(crit).forEach(
    (k) => (criteria[k] = crit[k].map(([name, max]) => ({ id: ++cid, name, max, active: true }))),
  );
  const forms = {};
  ['FORM_D', 'SELF_EVAL'].forEach((k, j) => {
    forms['2:' + k] = {};
    criteria[k].forEach((c) => (forms['2:' + k][c.id] = Math.round(c.max * (j ? 0.88 : 0.85) * 2) / 2));
  });
  const db = {
    seq: { n: 0, au: 0, a: 5, p: 2, l: lid, i: 1, cf: 2 },
    users,
    accountRequests: [],
    hosts,
    apps,
    placements,
    logs,
    logbookWeeks,
    locations: [
      {
        id: 'demo-location-sahr',
        userId: 9,
        studentId: 9,
        supervisorId: 3,
        hostId: 3,
        placementId: 1,
        recordType: 'student_checkin',
        lat: '8.484000',
        lng: '-13.234000',
        accuracy: null,
        demo: true,
        confirmed: true,
        captureStatus: 'demo',
        verified: false,
        sync: false,
        at: new Date().toISOString(),
      },
    ],
    criteria,
    forms,
    scores: { 2: { LOGBOOK: 88, REPORT: 81, CAREER_FAIR: 76 } },
    reports: { 2: { name: 'Internship_Report_Abdul.pdf', size: 1840000, at: addDays(-28) } },
    weights: { LOGBOOK: 50, FORM_D: 40, SELF_EVAL: 10, REPORT: 75, CAREER_FAIR: 25 },
    grades: { A: 80, B: 70, C: 60, D: 50 },
    settings: {
      minSemester: 4,
      minCredits: 60,
      fees: true,
      block: true,
      deadlineDays: 7,
      careerFairDeadline: '2026-11-11T12:00',
    },
    results: {},
    notes: [],
    audit: [],
    cf: {},
    ideas: [
      {
        id: 1,
        studentId: 9,
        title: 'CampusRide: shared transport for students',
        problem: 'Students lose hours every day waiting for transport to campus.',
        solution: 'A mobile-first app that matches students with shared rides and mini-bus routes.',
        stage: 'validation',
        mentorId: 3,
        miles: [
          { t: 'Interview 20 students', due: addDays(-5), st: 'done' },
          { t: 'Build clickable prototype', due: addDays(12), st: 'doing' },
          { t: 'Pilot with 50 students', due: addDays(40), st: 'todo' },
        ],
        fb: [
          {
            by: 3,
            text: 'Strong problem statement. Quantify how many hours are lost per week.',
            at: addDays(-3),
          },
        ],
      },
    ],
  };
  db.cf[13] = {
    status: 'marked',
    intro:
      'Career Fair 2026 brought employers, graduates and students together under the theme Preparing Talents for the Future of Work. It helped me understand what employers expect.',
    d1: 'On day one I learned how to write a targeted CV and cover letter, how to answer common interview questions, and how to build a LinkedIn profile that shows my projects.',
    d2: 'The opening and panel stressed digital skills and adaptability. At the booths I spoke to recruiters about internships and graduate roles.',
    orgs: [
      ['Orange Sierra Leone', 'Graduate trainee programme open to engineers'],
      ['Africell', 'Importance of customer-focused technical support'],
      ['Salone Tech Hub', 'Startup incubation support for student ideas'],
    ],
    acts: [
      ['Improve CV and interview skills', addDays(-20)],
      ['Develop digital/professional skills', addDays(30)],
      ['Pursue internships and networking', addDays(60)],
    ],
    chal: 'Limited time at each booth.',
    rec: 'Longer sessions and more employers from the technology sector.',
    concl: 'The fair clarified my goals and showed me the skills I must build for the future of work.',
    decl: true,
    at: addDays(-25),
    mark: 76,
    mc: 'Clear reflection and a realistic action plan.',
  };
  db.cf[9] = {
    status: 'draft',
    intro: 'Career Fair 2026 gave me a chance to meet employers and learn how to prepare for work.',
    d1: '',
    d2: '',
    orgs: [],
    acts: [
      ['Improve CV and interview skills', ''],
      ['Develop digital/professional skills', ''],
      ['Pursue internships and networking', ''],
    ],
    chal: '',
    rec: '',
    concl: '',
    decl: false,
  };
  const keepS = S;
  S = db;
  const r = modules(marks(2));
  S = keepS;
  db.results[2] = {
    practical: r.practical,
    report: r.report,
    status: 'published',
    cert: 'CERT5A1B2C3D4E5F',
    at: addDays(-20),
  };
  db.notes.push(
    {
      id: ++db.seq.n,
      uid: 9,
      msg: 'Supervisor Dr. Isatu Conteh approved your logbook for week 3.',
      link: '/student/logbook',
      read: false,
      at: new Date().toISOString(),
    },
    {
      id: ++db.seq.n,
      uid: 9,
      msg: 'Reminder: the Career Fair report is due for submission.',
      link: '/student/careerfair',
      read: false,
      at: new Date().toISOString(),
    },
    {
      id: ++db.seq.n,
      uid: 1,
      msg: 'New internship application from Mariama Sillah',
      link: '/admin/applications',
      read: false,
      at: new Date().toISOString(),
    },
    {
      id: ++db.seq.n,
      uid: 3,
      msg: 'Sahr Kobba submitted logbook week 4',
      link: '/supervisor/students',
      read: false,
      at: new Date().toISOString(),
    },
  );
  db.audit.push(
    { id: 1, uid: 1, act: 'application_approved', det: 'application 1', at: addDays(-58) },
    { id: 2, uid: 1, act: 'placement_requested', det: 'placement 1', at: addDays(-55) },
    { id: 3, uid: 7, act: 'placement_confirmed', det: 'placement 1', at: addDays(-52) },
    { id: 4, uid: 1, act: 'settings_changed', det: 'assessment weights', at: addDays(-10) },
  );
  return db;
}
