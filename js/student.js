/**
 * student.js  (file 3 of 4)
 * ------------------------------------------------------------------
 * Every page and action a student uses: dashboard and journey tracker, application with
 * live eligibility check, placement and introduction letter, offline-capable log book,
 * internship report upload, self evaluation, Career Fair report (official template),
 * results and certificate, and the LEAP Startup Lab.
 * Also holds evalForm(), the rating form shared with the host's Form D.
 */
/* ================= student pages ================= */
const myPl = () => placementOf(ME.id);
const logsOf = (pid) =>
  S.logs.filter((l) => l.pid === pid).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
const locked = (pid) => S.results[pid] && S.results[pid].status === 'published';
const noPl = (what) =>
  `<div class="card">${empty(`${what} opens once your placement is confirmed.`, 'briefcase')}<div class="actions" style="justify-content:center"><a class="btn" href="#/student/apply">Go to my application</a></div></div>`;
function journey() {
  const app = myApp(ME.id),
    pl = myPl(),
    cf = S.cf[ME.id];
  let lg = [],
    m = null;
  if (pl) {
    lg = logsOf(pl.id);
    m = marks(pl.id);
  }
  const steps = [
    ['Apply', 'Submit application', !!app],
    ['Approval', 'Coordinator decision', !!app && app.status === 'approved'],
    ['Placement', 'Host confirms', !!pl],
    [
      'Log book',
      `${lg.filter((l) => l.status === 'approved').length}/${lg.length} entries reviewed`,
      !!pl && lg.length > 0 && lg.every((l) => l.status === 'approved'),
    ],
    ['Report', 'Upload report', !!pl && !!S.reports[pl.id]],
    ['Self evaluation', 'Rate yourself', !!m && m.SELF_EVAL !== null],
    ['Career Fair', 'Submit report', !!cf && cf.status !== 'draft'],
    ['Results', 'Published', !!pl && locked(pl.id)],
  ];
  let cur = steps.findIndex((s) => !s[2]);
  return {
    steps: steps.map((s, i) => ({ n: i + 1, t: s[0], d: s[1], done: s[2], cur: i === cur })),
    pct: Math.round((steps.filter((s) => s[2]).length / steps.length) * 100),
    pl,
    app,
    m,
    lg,
  };
}
pg('student/dashboard', 'Dashboard', () => {
  const j = journey(),
    r = j.pl && S.results[j.pl.id],
    first = firstName(ME.name);
  const nxt = !j.app
    ? ['Start your internship application', '#/student/apply']
    : j.app.status === 'returned'
      ? ['Correct and resubmit your application', '#/student/apply']
      : j.app.status === 'submitted'
        ? ['View application status', '#/student/apply']
        : !j.pl
          ? ['Check placement status', '#/student/placement']
          : !j.steps[3].done
            ? ['Record a log book entry', '#/student/logbook']
            : !j.steps[4].done
              ? ['Upload your internship report', '#/student/report']
              : !j.steps[5].done
                ? ['Complete your self evaluation', '#/student/selfeval']
                : !j.steps[6].done
                  ? ['Submit your Career Fair report', '#/student/careerfair']
                  : ['View your results', '#/student/results'];
  const m = j.m,
    mod = m ? modules(m) : { practical: null, report: null },
    comp = (codes) => (m ? Math.round((codes.filter((c) => m[c] !== null).length / codes.length) * 100) : 0);
  const notes = S.notes.filter((n) => n.uid === ME.id).slice(0, 4);
  return `<div class="hero"><div><h2>Hello, ${esc(first)}</h2><p>${esc(ME.prog)} &middot; ${esc(yearOf(ME.semester))} &middot; ${esc(ME.no)}</p><p class="mt">Your internship journey is <b>${j.pct}%</b> complete.</p></div><a class="btn light" href="${nxt[1]}">${esc(nxt[0])} &rarr;</a></div>
<div class="card"><div class="hd"><h2>Internship journey</h2><span class="sub">${j.steps.filter((s) => s.done).length} of ${j.steps.length} steps done</span></div><div class="steps">${j.steps.map((s) => `<div class="step ${s.done ? 'done' : s.cur ? 'cur' : ''}"><div class="n">${s.done ? ico('check', 'style="width:16px;height:16px"') : s.n}</div><b>${s.t}</b><span>${esc(s.d)}</span></div>`).join('')}</div></div>
<div class="grid g4">${stat('Diary entries reviewed', j.pl ? j.lg.filter((l) => l.status === 'approved').length + '/' + j.lg.length : '-', 'book')}${stat(
    'Hours recorded',
    j.lg.reduce((a, l) => a + +l.hrs, 0),
    'clock',
    'blue',
  )}${stat('Report', j.pl && S.reports[j.pl.id] ? 'Uploaded' : 'Not yet', 'upload', 'amber')}${stat('Career Fair', S.cf[ME.id] ? S.cf[ME.id].status : 'Not started', 'clip', 'red')}</div>
<div class="grid g32"><div class="card"><div class="hd"><h2>Assessment overview</h2><a href="#/student/results" class="sm">Full breakdown</a></div><div class="grid g2"><div style="text-align:center"><b>Practical Internship</b><div class="sub">Log Book 50% &middot; Form D 40% &middot; Self evaluation 10%</div>${donut(mod.practical ?? comp(['LOGBOOK', 'FORM_D', 'SELF_EVAL']), mod.practical !== null ? mod.practical + '%' : '')}<div class="sub">${mod.practical !== null ? 'Score' : 'Components ready'}</div></div><div style="text-align:center"><b>Internship Report</b><div class="sub">Report 75% &middot; Career Fair 25%</div>${donut(mod.report ?? comp(['REPORT', 'CAREER_FAIR']), mod.report !== null ? mod.report + '%' : '')}<div class="sub">${mod.report !== null ? 'Score' : 'Components ready'}</div></div></div></div>
<div class="card"><div class="hd"><h2>Recent updates</h2><a href="#/notifications" class="sm">All</a></div>${notes.length ? notes.map((n) => `<div class="notif ${n.read ? 'read' : ''}"><i></i><div><b class="sm">${esc(n.msg)}</b><div class="sm muted">${fmtDT(n.at)}</div></div></div>`).join('') : empty('Nothing new.', 'bell')}</div></div>`;
});
/* ---- application ---- */
pg('student/apply', 'Internship Application', () => {
  const app = myApp(ME.id),
    el = eligibility(ME),
    canEdit = !app || app.status === 'returned';
  const checks = `<div class="card"><div class="hd"><h2>Eligibility check</h2><span class="sub">Rules set by the administrator</span></div>${el.map((c) => `<div style="display:flex;gap:10px;align-items:center;padding:6px 0">${ico(c.ok ? 'check' : 'x', `style="width:20px;height:20px;color:${c.ok ? 'var(--accent)' : 'var(--red)'}"`)}<span>${esc(c.t)}</span></div>`).join('')}<p class="sub mt">Required documents (CV, transcript and fee receipt) are checked when you submit.</p></div>`;
  let sum = '';
  if (app)
    sum = `<div class="card"><div class="hd"><h2>Application status</h2>${badge(app.status)}</div><div class="row"><div><span class="sub">Submitted</span><br>${fmtD(app.at)}</div><div><span class="sub">Preferred sector</span><br>${esc(app.sector || '-')}</div><div><span class="sub">Preferred host</span><br>${app.prefHost ? esc(H(app.prefHost).name) : 'No preference'}</div><div><span class="sub">Eligibility</span><br>${app.status === 'submitted' && app.elig !== 'eligible' ? badge('pending_verification') : badge(app.elig)}</div></div>
${app.reasons.length ? `<p class="mt sub">${app.status === 'submitted' ? 'These points are on your registry record. The coordinator checks them against your uploaded transcript and fee receipt:' : ''}</p><ul style="color:var(--red);margin:4px 0 0">${app.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}${app.comments ? `<p class="mt"><b>Coordinator's comments:</b> ${esc(app.comments)}</p>` : ''}<p class="mt sub">Documents: ${app.docs.map(esc).join(', ')}</p></div>`;
  const form = canEdit
    ? `<div class="card"><div class="hd"><h2>${app ? 'Correct and resubmit' : 'New application'}</h2></div><form data-submit="apply"><div class="row"><div><label>Preferred sector</label><input name="sector" placeholder="e.g. Telecommunications" value="${esc(app ? app.sector : '')}"></div>
<div><label>Preferred host organisation (optional)</label><select name="host"><option value="">No preference</option>${S.hosts
        .filter((h) => h.status === 'active' && (!ME.live || h.live))
        .map(
          (h) =>
            `<option value="${h.id}" ${app && app.prefHost === h.id ? 'selected' : ''}>${esc(h.name)}</option>`,
        )
        .join('')}</select></div></div>
<label>Why do you want this internship?</label><textarea name="note" required>${esc(app ? app.note : '')}</textarea><div class="row"><div><label>CV *</label><input type="file" name="cv" accept=".pdf,.doc,.docx"></div><div><label>Transcript *</label><input type="file" name="transcript" accept=".pdf,.doc,.docx"></div><div><label>Fee receipt *</label><input type="file" name="fee" accept=".pdf,.doc,.docx"></div></div>
<div class="sub">The fee receipt must show your tuition is cleared. The coordinator checks it during verification.</div>
<div class="actions"><button class="btn teal">Submit application</button></div></form></div>`
    : '';
  return `<div class="grid g32"><div>${sum}${form}</div><div>${checks}</div></div>`;
});
Object.assign(A, {
  async apply(f) {
    const note = V(f, 'note'),
      cv = f.elements.cv.files[0],
      tr = f.elements.transcript.files[0],
      fee = f.elements.fee.files[0],
      old = myApp(ME.id);
    if (note.length < 30)
      return toast('Write at least 30 characters about why you want this internship.', 'err');
    const hasStored = (kind) => !!(old && old.documentFiles && old.documentFiles[kind]);
    if (!(cv || hasStored('cv')) || !(tr || hasStored('transcript')))
      return toast('CV and transcript are required.', 'err');
    if (!(fee || hasStored('fee')))
      return toast('Fee receipt is required. Upload the receipt showing your tuition is cleared.', 'err');
    const docs = Array.from(
      new Set([
        ...(old && old.status === 'returned' ? old.docs : []),
        ...[cv, tr, fee].filter(Boolean).map((x) => x.name),
      ]),
    );
    const uploads = { cv, transcript: tr, fee },
      documentFiles = Object.assign({}, old && old.documentFiles);
    for (const [kind, file] of Object.entries(uploads)) {
      if (!file) continue;
      if (!/\.(pdf|docx?)$/i.test(file.name))
        return toast(`${kind.toUpperCase()} must be a PDF or Word document.`, 'err');
      if (file.size > 5242880) return toast(`${kind.toUpperCase()} is larger than 5 MB.`, 'err');
    }
    try {
      for (const [kind, file] of Object.entries(uploads)) {
        if (file) documentFiles[kind] = { name: file.name, size: file.size, fileId: await storeReportFile(file) };
      }
    } catch (error) {
      console.error('Application document storage failed:', error);
      return toast('Supporting documents could not be stored in this browser. Check available storage and try again.', 'err');
    }
    const reasons = eligibility(ME)
      .filter((c) => !c.ok)
      .map((c) =>
        c.t.startsWith('Already')
          ? 'The student already holds an approved internship placement.'
          : `To be verified by the coordinator: ${c.t}.`,
      );
    const rec = {
      sector: V(f, 'sector'),
      prefHost: +V(f, 'host') || null,
      note,
      status: 'submitted',
      elig: reasons.length ? 'not_eligible' : 'eligible',
      reasons,
      docs,
      documentFiles,
      comments: '',
    };
    const resubmit = !!(old && old.status === 'returned');
    if (ME.live && window.LEAP_LIVE) {
      try {
        const row = await window.LEAP_LIVE.submitApplication({
          ...rec,
          serverId: resubmit ? old.serverId || null : null,
        });
        if (row && row.id) rec.serverId = row.id;
      } catch (error) {
        console.error('Application sync failed:', error);
        return toast('The application could not reach the LEAP server. Check your connection and try again.', 'err');
      }
    }
    if (resubmit) Object.assign(old, rec);
    else S.apps.push({ id: nid('a'), studentId: ME.id, at: new Date().toISOString(), ...rec });
    notifyRole('admin', `New internship application from ${ME.name}`, '/admin/applications');
    audit('application_submitted', ME.name);
    save();
    toast('Application submitted. LEAP Coordinator/Management will review it.', 'ok');
    render();
  },
  letter(el) {
    const p = S.placements.find((x) => x.id === +el.dataset.id),
      a = appOfPl(p),
      s = U(a.studentId),
      h = H(p.hostId),
      url = location.href.split('#')[0] + '#/verify?c=' + p.code;
    modal(
      'Introduction letter',
      `<div class="letter" id="letterbox"><div style="border-bottom:3px solid #1F3864;padding-bottom:8px;margin-bottom:16px"><b style="color:#1F3864;font-size:16px">LIMKOKWING UNIVERSITY OF CREATIVE TECHNOLOGY</b><br>SIERRA LEONE &middot; Faculty of Information and Communication Technology &middot; LEAP Internship Office</div><p>${fmtD(new Date().toISOString())}</p><p>The Human Resources Manager<br><b>${esc(h.name)}</b><br>${esc(h.address)}</p><p><b>Subject: Request for an internship placement for ${esc(s.name)}</b></p><p>Dear Sir or Madam,</p>
<p>Limkokwing University of Creative Technology, Sierra Leone, introduces <b>${esc(s.name)}</b> (student number ${esc(s.no)}), a semester ${s.semester} student of ${esc(s.prog)}. We kindly ask your organisation to host the student from <b>${fmtD(p.start)}</b> to <b>${fmtD(p.end)}</b>. An academic supervisor will follow the student's progress through dated daily diary entries, and you will be invited to complete a short online evaluation (Form D) at the end.</p><p>Yours faithfully,<br><b>LEAP / Internship Coordinator</b></p>
<div style="display:flex;gap:14px;align-items:center;border-top:1px dashed #99a;padding-top:12px;margin-top:14px"><div style="width:96px">${qrSvg(url, 3)}</div><div class="sm muted">Scan to verify this letter.<br>Verification code: <b>${p.code}</b></div></div></div><div class="actions noprint"><button class="btn" onclick="window.print()">${ico('print')}Print or save as PDF</button></div>`,
      true,
    );
  },
});
/* ---- placement ---- */
pg('student/placement', 'My Placement', () => {
  const app = myApp(ME.id),
    pl = myPl();
  if (!pl) {
    const rq = app && S.placements.find((p) => p.appId === app.id);
    return `<div class="card">${empty(rq ? `A placement request has been sent to ${H(rq.hostId).name}. You will be notified when the host answers.` : 'You do not have a placement yet. Your application must be approved first.', 'briefcase')}</div>`;
  }
  const h = H(pl.hostId),
    sup = pl.supId ? U(pl.supId) : null;
  const tl = [
    ['Application submitted', fmtD(app.at), true],
    ['Application approved', app.status === 'approved' ? 'Approved' : '-', app.status === 'approved'],
    ['Host confirmed', fmtD(pl.start), true],
    ['Supervisor assigned', sup ? sup.name : 'Pending', !!sup],
    ['Internship ends', fmtD(pl.end), pl.status === 'completed'],
  ];
  return `<div class="grid g2"><div class="card"><div class="hd"><h2>${esc(h.name)}</h2>${badge(pl.status)}</div>${tbl(
    ['Detail', 'Value'],
    [
      ['Internship period', fmtD(pl.start) + ' to ' + fmtD(pl.end)],
      ['Duration', weeksOf(pl) + ' weeks'],
      ['Sector', esc(h.sector)],
      ['Address', esc(h.address)],
      [
        'Host contact',
        esc(h.contact) +
          '<br><span class="sm muted">' +
          esc(h.email) +
          ' &middot; ' +
          esc(h.phone) +
          '</span>',
      ],
    ],
  )}
<div class="actions"><button class="btn" data-a="letter" data-id="${pl.id}">${ico('mail')}Introduction letter</button><a class="btn ghost" href="#/student/logbook">Go to log book</a></div></div>
<div><div class="card"><div class="hd"><h2>Academic supervisor</h2></div>${sup ? `<div style="display:flex;gap:14px;align-items:center"><div class="av" style="width:54px;height:54px;font-size:18px">${initials(sup.name)}</div><div><b>${esc(sup.name)}</b><div class="sm muted">${esc(sup.email)}</div></div></div>` : empty('A supervisor will be assigned soon.', 'users')}</div>
<div class="card"><div class="hd"><h2>Timeline</h2></div>${tl.map((t) => `<div style="display:flex;gap:12px;padding:7px 0;align-items:center">${ico(t[2] ? 'check' : 'clock', `style="width:20px;height:20px;color:${t[2] ? 'var(--accent)' : 'var(--faint)'}"`)}<div><b class="sm">${t[0]}</b><div class="sm muted">${esc(t[1])}</div></div></div>`).join('')}</div></div></div>`;
});
/* ---- internship log book (weekly template) ---- */
const LK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const mondayOf = (date) => {
  const d = new Date(date + 'T00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
};
const lkWeekStart = (pl, n) => addDays((n - 1) * 7, new Date(mondayOf(pl.start) + 'T00:00'));
const lkWeekOf = (pl, date) =>
  Math.round((new Date(mondayOf(date)) - new Date(mondayOf(pl.start))) / 6048e5) + 1;
const academicYear = () => {
  const d = new Date(),
    y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
  return y + '/' + (y + 1);
};
const cut = (text, n) => (String(text).length > n ? String(text).slice(0, n - 1).trimEnd() + '...' : String(text));
const fmtShortD = (s) =>
  new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
const weekRange = (pl, n) => {
  const from = lkWeekStart(pl, n);
  return { from, to: addDays(6, new Date(from + 'T00:00')) };
};
pg('student/logbook', 'Log Book', () => {
  const pl = myPl();
  if (!pl) return noPl('Your internship log book');
  const lg = logsOf(pl.id),
    today = iso(new Date()),
    sel = R.q.date || today,
    ent = R.q.id ? lg.find((l) => l.id === +R.q.id) : null,
    dayEntries = lg.filter((l) => l.date === sel),
    fut = sel > today || sel < pl.start || sel > pl.end,
    totalHours = dayEntries.reduce((sum, l) => sum + (+l.hrs || 0), 0);
  const h = H(pl.hostId),
    mentor = pl.supId ? U(pl.supId) : null,
    anchor = sel < pl.start ? pl.start : sel > pl.end ? pl.end : sel,
    wk = Math.min(12, Math.max(1, +(R.q.week || lkWeekOf(pl, anchor)))),
    start = lkWeekStart(pl, wk),
    days = LK_DAYS.map((name, i) => ({ name, date: addDays(i, new Date(start + 'T00:00')) })),
    weekEnd = days[6].date,
    weekEntries = lg.filter((l) => l.date >= start && l.date <= weekEnd),
    weekHours = weekEntries.reduce((sum, l) => sum + (+l.hrs || 0), 0),
    note = S.logbookWeeks[pl.id + ':' + wk] || {},
    signed = !!note.signedAt,
    approved = weekEntries.filter((l) => l.status === 'approved').length,
    signedWeeks = Array.from({ length: 12 }, (_, k) => S.logbookWeeks[pl.id + ':' + (k + 1)]).filter(
      (n) => n && n.signedAt,
    ).length,
    deadline = fmtD(addDays(+S.settings.deadlineDays, new Date(pl.end + 'T00:00'))),
    coverOpen =
      typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 900px)').matches;
  const strip = Array.from({ length: 12 }, (_, k) => {
    const n = k + 1,
      r = weekRange(pl, n),
      es = lg.filter((l) => l.date >= r.from && l.date <= r.to),
      w = S.logbookWeeks[pl.id + ':' + n];
    return `<a class="wk ${n === wk ? 'sel' : ''} ${w && w.signedAt ? 'approved' : es.length ? 'pending' : ''}" href="#/student/logbook?week=${n}" aria-label="Week ${n}" aria-current="${n === wk ? 'page' : 'false'}">${n}</a>`;
  }).join('');
  const coverFields = [
    ['Name of student', esc(ME.name)],
    ['Registration number', esc(ME.no || '-')],
    ['Programme', esc(ME.prog || '-')],
    ['Faculty', 'Information and Communication Technology'],
    ['Year and semester', esc(yearOf(ME.semester))],
    ['Academic year', academicYear()],
    ['Host organisation', esc(h.name)],
    ['Industry supervisor and designation', esc(h.contact) + ' &middot; Industry Supervisor'],
    ['Academic mentor', mentor ? esc(mentor.name) : 'To be assigned'],
    ['Internship period', fmtD(pl.start) + ' to ' + fmtD(pl.end)],
    ['Deadline date', deadline],
  ];
  const summaryRows = Array.from({ length: 12 }, (_, k) => {
    const n = k + 1,
      r = weekRange(pl, n),
      es = lg.filter((l) => l.date >= r.from && l.date <= r.to),
      w = S.logbookWeeks[pl.id + ':' + n] || {},
      hours = es.reduce((sum, l) => sum + (+l.hrs || 0), 0),
      skills = w.skills || es.map((l) => l.skills).filter(Boolean).join(', '),
      done = es.length && es.every((l) => l.status === 'approved');
    return [
      String(n),
      esc(es.length ? cut(es[0].act, 90) : 'Not recorded'),
      esc(skills ? cut(skills, 60) : '-'),
      hours || '-',
      done && mentor ? initials(mentor.name) : '-',
    ];
  });
  const programme = [
    ['1', 'Interns report to their work stations. Internship begins.'],
    ['2', 'Internship continues.'],
    ['3', 'Mentors contact industry supervisors.'],
    ['4-5', 'Internship continues.'],
    ['6', 'First evaluation completed (Form D1).'],
    ['7', 'Internship continues. Mentors visit the organisations.'],
    ['8-11', 'Internship continues. Second evaluation (Form D2). Practical internship ends.'],
    ['12', 'Preparation and submission of reports.'],
    ['13-14', 'Preparation and submission of reports.'],
    ['15', 'Deadline for submission of reports. Compilation of marks. Evaluation by mentors.'],
    ['16', 'Compilation of marks. Evaluation by mentors. Semester ends.'],
  ];
  return `${NET ? '' : `<div class="card" style="background:var(--amber-soft);border-color:var(--amber-line)"><b>${ico('clock', 'style="width:18px;height:18px;vertical-align:-3px"')} You are offline.</b> New entries are saved on this device and sync automatically when you go back online.</div>`}
<div class="lbk-page"><details class="card lbk-cover noprint"${coverOpen ? ' open' : ''}><summary><b>Internship Log Book</b><span>${esc(ME.name)} &middot; ${esc(h.name)} &middot; deadline ${deadline}</span></summary><div class="lbk-cbrand"><div><b>LIMKOKWING UNIVERSITY OF CREATIVE TECHNOLOGY</b><span>SIERRA LEONE &middot; Faculty of Information and Communication Technology</span></div><div class="r"><b>LEAP</b><span>Internship Programme</span></div></div>
<div class="lbk-fields">${coverFields.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
<p class="sub">Write daily, summarise weekly and ask your industry supervisor to sign the printed page. Unsigned weeks cannot be accepted as evidence of attendance. The signed paper log book remains the official assessment record.</p></details>
<div class="weeks noprint" role="tablist" aria-label="Log book weeks">${strip}</div>
<div class="tpl lbk-sheet">
<div class="lbk-brandrow"><div><b>LIMKOKWING</b><span>UNIVERSITY OF CREATIVE TECHNOLOGY | SIERRA LEONE</span></div><div class="r"><b>INTERNSHIP LOG BOOK</b><span>Digital LEAP</span></div></div>
<h2 class="lbk-week">Week ${wk}</h2>
<div class="lbk-meta"><span>From: <b>${fmtD(start)}</b></span><span>To: <b>${fmtD(weekEnd)}</b></span><span>Total hours: <b>${weekHours}</b></span><span>${approved}/${weekEntries.length} entries reviewed</span></div>
<h3 class="lbk-cap">Daily record of duties</h3>
<table class="lbk-days"><thead><tr><th class="c-day">Day</th><th class="c-date">Date</th><th>Tasks performed / training received</th><th class="c-hrs">Hours</th></tr></thead><tbody>${days
    .map((day) => {
      const es = weekEntries.filter((l) => l.date === day.date),
        hrs = es.reduce((sum, l) => sum + (+l.hrs || 0), 0),
        can = day.date >= pl.start && day.date <= pl.end && day.date <= today;
      return `<tr><td class="c-day">${day.name}</td><td class="c-date">${fmtShortD(day.date)}</td><td>${es.length ? es.map((l) => `<div class="lbk-task"><span class="lbk-st ${l.status}" title="${esc(l.status)}"></span>${esc(l.act)}</div>`).join('') : '<span class="lbk-dash">-</span>'}${can ? `<a class="lbk-add noprint" href="#/student/logbook?week=${wk}&date=${day.date}">${es.length ? 'Add another entry' : 'Record activity'}</a>` : ''}</td><td class="c-hrs">${hrs || ''}</td></tr>`;
    })
    .join('')}</tbody></table>
<form data-submit="savelogweek"><input type="hidden" name="week" value="${wk}">
<div class="lbk-sections">
<div class="lbk-sec"><h4>Technical skills learned</h4><p>Software, tools, procedures or techniques you practised this week.</p><textarea name="wsp" rows="4">${esc(note.skills || '')}</textarea></div>
<div class="lbk-sec"><h4>Challenges experienced</h4><p>What was difficult, and how you handled it.</p><textarea name="wch" rows="4">${esc(note.challenges || '')}</textarea></div>
<div class="lbk-sec"><h4>Meeting with mentor or industry supervisor</h4><p>Date, who attended, what was discussed and agreed.</p><textarea name="wmt" rows="4">${esc(note.meeting || '')}</textarea></div>
<div class="lbk-sec"><h4>Reflection</h4><p>Your strengths, weaknesses, performance and how you can improve.</p><textarea name="wrf" rows="4">${esc(note.reflection || '')}</textarea></div>
</div>
<div class="lbk-sign"><div><span>Student signature</span><b>${esc(ME.name)}</b><em>${signed ? 'Signed ' + fmtD(note.signedAt) : 'Not signed yet'}</em></div><div><span>Industry supervisor signature &amp; stamp</span><b>${esc(h.contact)}</b><em>Signed on the printed copy${weekEntries.length && approved === weekEntries.length ? ' &middot; all entries reviewed in LEAP by ' + esc(mentor ? mentor.name : 'the supervisor') : ''}</em></div></div>
<label class="lbk-decl noprint"><input type="checkbox" name="wsig" style="width:auto" ${signed ? 'checked' : ''}> I confirm this weekly record is complete and accurate.</label>
<div class="actions noprint"><button class="btn teal">Save week ${wk} record</button><button type="button" class="btn ghost" onclick="window.print()">${ico('print')}Print week</button></div></form>
</div>
<div class="grid g32 lbk-tools"><div><div class="card"><div class="hd"><h2>Record an activity</h2><span class="sub">${NET ? 'Saved for supervisor review' : 'Saved on this device while offline'}</span></div>
${fut ? empty('Choose a date within your placement that has already started.', 'calendar') : `<form data-submit="savelog"><input type="hidden" name="id" value="${ent ? ent.id : ''}"><label style="margin-top:0" for="diary-date">Activity date</label><input id="diary-date" type="date" name="date" min="${pl.start}" max="${today < pl.end ? today : pl.end}" value="${esc(ent ? ent.date : sel)}" required><label>Activities carried out</label><textarea name="act" minlength="20" required>${esc(ent ? ent.act : '')}</textarea><div class="row"><div><label>Skills learned (optional)</label><input name="skills" value="${esc(ent ? ent.skills : '')}"></div><div><label>Hours worked</label><input name="hrs" type="number" step="0.5" min="0.5" max="16" value="${ent ? ent.hrs : 8}" required></div></div>${ent && ent.comment ? `<p class="mt"><b>Supervisor feedback:</b> ${esc(ent.comment)}</p>` : ''}<p class="sm muted">Saving this entry requests a one-time browser GPS reading. You may deny permission; the diary will still save without a verified location.</p><div class="actions"><button class="btn teal">${ent ? 'Resubmit entry' : NET ? 'Save daily entry' : 'Save on this device'}</button>${ent ? `<a class="btn ghost" href="#/student/logbook?date=${encodeURIComponent(sel)}">Cancel edit</a>` : ''}</div></form>`}</div>
<div class="card"><div class="hd"><div><h2>Entries for ${fmtD(sel)}</h2><span class="sub">${dayEntries.length} entries &middot; ${totalHours} hours</span></div><input aria-label="Choose diary date" type="date" min="${pl.start}" max="${today < pl.end ? today : pl.end}" value="${esc(sel)}" data-input="diaryDate"></div>${dayEntries.length ? dayEntries.map((l) => `<article class="diary-entry"><div class="hd"><b>${fmtDT(l.at)}</b>${badge(l.sync ? 'sync' : l.status)}</div><p>${esc(l.act)}</p><p class="sm muted">Skills: ${esc(l.skills || '-')} &middot; ${l.hrs} hours</p>${l.locationStatus ? `<p class="sm muted">Location: ${esc(l.locationMessage || (l.locationStatus === 'requesting' ? 'Requesting one-time GPS permission…' : l.locationStatus === 'captured' ? 'GPS captured and linked to this diary entry.' : l.locationStatus === 'low_accuracy' ? 'GPS captured with low accuracy; not verified.' : l.locationStatus === 'pending_sync' ? 'GPS captured; secure sync pending and not verified.' : 'Diary saved without a location.'))}</p>` : ''}${l.comment ? `<p class="sm"><b>Supervisor feedback:</b> ${esc(l.comment)}</p>` : ''}${l.status === 'returned' ? `<a class="btn sm" href="#/student/logbook?date=${encodeURIComponent(l.date)}&id=${l.id}">Edit and resubmit</a>` : ''}</article>`).join('') : empty('No activity has been recorded for this date.', 'book')}</div></div>
<div class="card"><div class="hd"><h2>Diary progress</h2></div>${donut(lg.length ? (lg.filter((l) => l.status === 'approved').length / lg.length) * 100 : 0)}<p class="sub" style="text-align:center">${lg.filter((l) => l.status === 'approved').length} of ${lg.length} entries reviewed</p><p class="sm muted">Your assigned supervisor can review each dated entry and respond with feedback.</p></div></div>
<div class="card lbk-summary"><div class="hd"><h2>Summary of the twelve practical weeks</h2><span class="sub">${signedWeeks}/12 weeks signed</span></div>${tbl(['Week', 'Main activities', 'Skills developed', 'Hours', 'Supervisor initials'], summaryRows)}<p class="sub mt">Complete this table after week 12. Attach it to the internship report together with Form D1 (week 6), Form D2 (week 12), the self-evaluation and the Career Fair report.</p></div>
<details class="card lbk-programme"><summary><h2>Internship programme structure</h2><span class="sub">16 weeks from reporting to the release of marks</span></summary>${tbl(['Week', 'Activity'], programme.map(([w, a]) => [w, esc(a)]))}<h3>Submission checklist</h3><ul class="lbk-check"><li>This log book, with all twelve weekly pages signed and stamped by the industry supervisor.</li><li>The internship report, bound together with the log book and all other forms.</li><li>Form D1, the first evaluation completed in week 6.</li><li>Form D2, the final evaluation completed in week 12.</li><li>The student self-evaluation.</li><li>The Career Fair student participation report.</li></ul></details></div>`;
});
A.savelogweek = (f) => {
  const pl = myPl();
  if (!pl) return;
  const wk = Math.min(12, Math.max(1, +V(f, 'week') || 1)),
    key = pl.id + ':' + wk,
    prev = S.logbookWeeks[key] || {},
    sign = f.elements.wsig ? f.elements.wsig.checked : false;
  S.logbookWeeks[key] = {
    skills: V(f, 'wsp'),
    challenges: V(f, 'wch'),
    meeting: V(f, 'wmt'),
    reflection: V(f, 'wrf'),
    signedAt: sign ? prev.signedAt || new Date().toISOString() : null,
    at: new Date().toISOString(),
  };
  if (sign && !prev.signedAt && pl.supId)
    notify(pl.supId, `${ME.name} signed the log book record for week ${wk}`, '/supervisor/students');
  audit('logbook_week_saved', 'week ' + wk);
  save();
  toast(`Week ${wk} record saved.`, 'ok');
  render();
};
A.savelog = (f) => {
  const pl = myPl(),
    date = V(f, 'date'),
    act = V(f, 'act'),
    hrs = +V(f, 'hrs');
  if (act.length < 20) return toast('Describe the activities in at least 20 characters.', 'err');
  if (!(hrs > 0 && hrs <= 16)) return toast('Daily hours must be between 0.5 and 16.', 'err');
  if (!pl || date < pl.start || date > pl.end || date > iso(new Date()))
    return toast('Choose a date within your placement that has already started.', 'err');
  const ex = S.logs.find((l) => l.id === +V(f, 'id') && l.pid === pl.id);
  const requestingUserId = ME.id,
    gpsRequest = captureGpsOnce();
  const rec = {
    date,
    act,
    skills: V(f, 'skills'),
    hrs,
    status: 'pending',
    comment: '',
    sync: !NET,
    locationStatus: 'requesting',
    locationMessage: '',
    at: new Date().toISOString(),
  };
  let logEntry;
  if (ex) {
    Object.assign(ex, rec);
    logEntry = ex;
  } else {
    logEntry = { id: nid('l'), pid: pl.id, ...rec };
    S.logs.push(logEntry);
  }
  if (NET && pl.supId) notify(pl.supId, `${ME.name} submitted a daily diary entry for ${fmtD(date)}`, '/supervisor/students');
  audit('daily_diary_saved', date);
  save();
  toast(
    NET
      ? `Diary entry saved for ${fmtD(date)}.`
      : `Entry for ${fmtD(date)} saved on this device. It will sync when you are online.`,
    'ok',
  );
  go('/student/logbook?date=' + encodeURIComponent(date));
  render();
  gpsRequest.then(async (result) => {
    if (!result.position) {
      logEntry.locationStatus = 'failed';
      logEntry.locationMessage = result.error;
      save();
      if (ME && ME.id === requestingUserId && R.path === '/student/logbook') render();
      toast(`Diary saved without location: ${result.error}`, 'err');
      return;
    }
    const locationRecord = createLocationRecord({
      position: result.position,
      placement: pl,
      recordType: 'diary',
      relatedRecordId: logEntry.id,
      diaryDate: logEntry.date,
      diaryActivity: logEntry.act,
      confirmed: true,
    });
    const status = await persistLocationRecord(locationRecord);
    logEntry.locationId = locationRecord.id;
    logEntry.locationStatus =
      status === 'pending' ? 'pending_sync' : status === 'low_accuracy' ? 'low_accuracy' : 'captured';
    logEntry.locationMessage =
      status === 'pending'
        ? 'GPS captured; secure Supabase sync is pending and the location is not verified.'
        : status === 'low_accuracy'
          ? `GPS captured with low accuracy (±${Math.round(locationRecord.accuracy)} m); not verified.`
          : status === 'saved'
            ? 'GPS captured and securely saved with this diary entry.'
            : 'GPS captured and linked locally to this diary entry; not server-verified.';
    save();
    if (ME && ME.id === requestingUserId && R.path === '/student/logbook') render();
    if (status === 'pending' || status === 'low_accuracy')
      toast(logEntry.locationMessage, 'err');
    else toast(status === 'saved' ? 'Diary location securely saved.' : 'Diary location captured.', 'ok');
  });
};
/* ---- report ---- */
pg('student/report', 'Internship Report', () => {
  const pl = myPl();
  if (!pl) return noPl('The internship report upload');
  const r = S.reports[pl.id],
    sc = (S.scores[pl.id] || {}).REPORT;
  return `<div class="grid g2"><div class="card"><div class="hd"><h2>Upload your report</h2><span class="sub">75% of the Internship Report module</span></div><p class="sm muted">Use the LEAP internship report template to prepare your report before uploading.</p><div class="actions"><button type="button" class="btn ghost" data-a="showInternshipTemplate">View template</button><button type="button" class="btn ghost" data-a="downloadInternshipTemplate">Download template</button></div>${r ? `<div class="card" style="background:var(--accent-soft);border-color:var(--accent-line);margin-bottom:14px"><b>${ico('file', 'style="width:18px;height:18px;vertical-align:-3px"')} ${esc(r.name)}</b><div class="sm muted">${(r.size / 1048576).toFixed(1)} MB &middot; uploaded ${fmtD(r.at)}</div>${r.fileId ? `<button type="button" class="btn sm ghost mt" data-a="viewreport" data-id="${pl.id}">View or download report</button>` : '<p class="sm muted">This sample record has no digital file attached yet.</p>'}</div>` : ''}${sc !== undefined ? `<p>${badge('marked')} Your report was marked: <b>${sc}%</b>. It can no longer be changed.</p>` : `<form data-submit="uploadreport"><label>${r ? 'Replace the report' : 'Report file'} (PDF or Word, max 5 MB)</label><input type="file" name="file" accept=".pdf,.doc,.docx" required><div class="actions"><button class="btn teal">${ico('upload')}${r ? 'Replace report' : 'Upload report'}</button></div></form>`}</div>
<div class="card"><div class="hd"><h2>Tips for a strong report</h2></div><ul style="padding-left:18px;margin:0;line-height:1.9"><li>Describe the host organisation and your role</li><li>Reflect on your dated daily diary activities and learning</li><li>Reflect on challenges and how you solved them</li><li>Cite sources and attach evidence of your work</li></ul></div></div>`;
});
function internshipReportTemplate(student) {
  const sections = [
    ['1. Introduction and internship objectives', 'Explain the purpose of the internship and the objectives agreed with your programme.'],
    ['2. Host organisation profile', 'Describe the organisation, its services, department and your assigned role.'],
    ['3. Activities and responsibilities', 'Summarise your work by referring to your dated daily diary entries.'],
    ['4. Skills and learning outcomes', 'Describe the technical and professional skills you developed, with specific examples.'],
    ['5. Challenges and solutions', 'Explain challenges you faced and how you addressed them.'],
    ['6. Conclusion and recommendations', 'Reflect on the internship and make practical recommendations.'],
    ['7. References', 'List sources using one consistent citation style.'],
    ['8. Appendices', 'Attach supporting evidence, approved diary extracts or other relevant documents.'],
  ];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>LEAP Internship Report Template</title><style>body{font:14px/1.6 Arial,sans-serif;max-width:850px;margin:40px auto;color:#20251f}h1,h2{color:#193d38}h1{text-align:center;margin-top:100px}h2{border-bottom:1px solid #bbb;padding-bottom:6px;margin-top:30px}.cover{text-align:center;margin-bottom:100px}.field{margin:18px 0}.prompt{color:#666}</style></head><body><section class="cover"><h1>LIMKOKWING UNIVERSITY OF CREATIVE TECHNOLOGY</h1><h2>SIERRA LEONE</h2><h2>STUDENT INTERNSHIP REPORT</h2><p>LEAP Internship Management System</p><div class="field">Student name: ${esc(student.name)}</div><div class="field">Student number: ${esc(student.no || '[Enter student number]')}</div><div class="field">Programme: ${esc(student.prog || '[Enter programme]')}</div><div class="field">Internship type and semester: ${esc(student.internshipType || '[Enter type]')} · ${esc(student.semester || '[Enter semester]')}</div><div class="field">Host organisation: [Enter host organisation]</div><div class="field">Internship period: [Enter start and end dates]</div></section>${sections.map(([title, prompt]) => `<section><h2>${title}</h2><p class="prompt">${prompt}</p><p>[Write your report here.]</p></section>`).join('')}</body></html>`;
}
A.showInternshipTemplate = () => {
  const sections = [
    'Introduction and internship objectives',
    'Host organisation profile',
    'Activities and responsibilities, based on dated diary entries',
    'Skills and learning outcomes',
    'Challenges and solutions',
    'Conclusion and recommendations',
    'References',
    'Appendices and supporting evidence',
  ];
  modal(
    'LEAP student internship report template',
    `<article class="internship-template-preview"><h2>LIMKOKWING UNIVERSITY OF CREATIVE TECHNOLOGY</h2><h3>SIERRA LEONE · STUDENT INTERNSHIP REPORT</h3><p><b>Student:</b> ${esc(ME.name)} &middot; <b>Programme:</b> ${esc(ME.prog || 'Add programme')}</p><p>Use this structure to prepare your report. Download the HTML template to complete it in a document editor, then upload the finished PDF or Word file.</p><ol>${sections.map((section) => `<li>${esc(section)}</li>`).join('')}</ol></article><div class="actions"><button class="btn teal" data-a="downloadInternshipTemplate">Download template</button></div>`,
    true,
  );
};
A.downloadInternshipTemplate = () => {
  if (!window.URL || typeof window.URL.createObjectURL !== 'function')
    return toast('Template download is unavailable in this browser.', 'err');
  const blob = new Blob([internshipReportTemplate(ME)], { type: 'text/html;charset=utf-8' }),
    url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = 'LEAP-Internship-Report-Template.html';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Internship report template downloaded.', 'ok');
};
A.uploadreport = async (f) => {
  const pl = myPl(),
    file = f.elements.file.files[0];
  if (!file) return;
  if (!/\.(pdf|docx?)$/i.test(file.name)) return toast('Only PDF or Word files are allowed.', 'err');
  if (file.size > 5242880) return toast('The file is larger than 5 MB.', 'err');
  let fileId;
  try {
    fileId = await storeReportFile(file);
  } catch (error) {
    console.error('Report storage failed:', error);
    return toast('The report could not be stored in this browser. Check available storage and try again.', 'err');
  }
  S.reports[pl.id] = { name: file.name, size: file.size, fileId, at: new Date().toISOString() };
  if (pl.supId) notify(pl.supId, `${ME.name} uploaded the internship report`, '/supervisor/students');
  audit('report_uploaded', file.name);
  save();
  toast('Internship report uploaded.', 'ok');
  render();
};
/* ---- self evaluation ---- */
const evalForm = (kind, pid, locked, byWho) => {
  const cr = S.criteria[kind].filter((c) => c.active),
    cur = S.forms[pid + ':' + kind] || {};
  return `<form data-submit="saveform" data-kind="${kind}" data-pid="${pid}"><div class="tw"><table><thead><tr><th>Criterion</th><th style="width:46%">Mark</th></tr></thead><tbody>${cr.map((c) => `<tr><td>${esc(c.name)} <span class="sub">(max ${c.max})</span></td><td><div class="slider"><input type="range" name="c${c.id}" min="0" max="${c.max}" step="0.5" value="${cur[c.id] ?? Math.round(c.max / 2)}" data-input="sliderlive" ${locked ? 'disabled' : ''}><b>${cur[c.id] ?? Math.round(c.max / 2)} / ${c.max}</b></div></td></tr>`).join('')}</tbody></table></div><div class="hd mt"><b>Total: <span id="evtotal_${kind}">${formPct(pid, kind) !== null ? formPct(pid, kind) + '%' : 'not saved yet'}</span></b>${locked ? '<span class="sub">Results are published, so this form is locked.</span>' : `<button class="btn teal">Save ${byWho}</button>`}</div></form>`;
};
A.sliderlive = (el) => {
  el.nextElementSibling.textContent = el.value + ' / ' + el.max;
  const f = el.closest('form');
  let g = 0,
    t = 0;
  $$('input[type=range]', f).forEach((r) => {
    g += +r.value;
    t += +r.max;
  });
  const out = $('#evtotal_' + f.dataset.kind);
  if (out) out.textContent = Math.round((g / t) * 1000) / 10 + '% (unsaved)';
};
A.saveform = (f) => {
  const kind = f.dataset.kind,
    pid = +f.dataset.pid,
    r = {};
  S.criteria[kind].filter((c) => c.active).forEach((c) => (r[c.id] = +f.elements['c' + c.id].value));
  S.forms[pid + ':' + kind] = r;
  const pl = S.placements.find((p) => p.id === pid);
  if (kind === 'FORM_D') {
    notifyRole(
      'admin',
      `${ME.name} completed Form D for ${U(appOfPl(pl).studentId).name}`,
      '/admin/progress',
    );
    if (pl.supId)
      notify(pl.supId, `Form D received for ${U(appOfPl(pl).studentId).name}`, '/supervisor/students');
  }
  audit('form_saved', kind + ' placement ' + pid);
  save();
  toast('Saved.', 'ok');
  render();
};
pg('student/selfeval', 'Student Self Evaluation', () => {
  const pl = myPl();
  if (!pl) return noPl('The self evaluation form');
  return `<div class="card"><div class="hd"><h2>Rate your own performance</h2><span class="sub">10% of Practical Internship</span></div>${evalForm('SELF_EVAL', pl.id, locked(pl.id), 'self evaluation')}</div>`;
});
/* ---- career fair ---- */
function cfTemplate(c, u) {
  const sec = (t) => `<h3>${t}</h3>`,
    tx = (v) =>
      `<p style="text-align:justify;margin:4px 0">${v ? esc(v).replace(/\n/g, '<br>') : '<i class="muted">Not completed</i>'}</p>`;
  return `<div class="tpl"><div style="text-align:center"><b>LIMKOKWING UNIVERSITY OF CREATIVE TECHNOLOGY, SIERRA LEONE</b><br><br><b>CAREER FAIR 2026<br>STUDENT PARTICIPATION REPORT</b><br><b>Theme: &ldquo;Preparing Talents for the Future of Work&rdquo;</b><div style="border-top:4px double #000;margin:10px 0 14px"></div><b>STUDENT INFORMATION</b></div>
<p><b>Student Name:</b> ${esc(u.name)}<br><b>Student ID:</b> ${esc(u.no)}<br><b>Department/Programme:</b> ${esc(u.prog)}<br><b>Level/Year:</b> ${esc(yearOf(u.semester))}<br><b>Date of Submission:</b> ${c.at ? fmtD(c.at) : 'Not submitted'}</p>
${sec('1.0 INTRODUCTION')}${tx(c.intro)}${sec('2.0 DAY ONE: CAREER READINESS')}${tx(c.d1)}${sec('3.0 DAY TWO: CAREER FAIR AND INDUSTRY ENGAGEMENT')}${tx(c.d2)}<p><b>Organisations Engaged</b></p><table><tr><th style="width:44px">No.</th><th>Organisation/Company</th><th>Key lesson or Opportunity</th></tr>${c.orgs.map((o, i) => `<tr><td>${i + 1}.</td><td>${esc(o[0])}</td><td>${esc(o[1])}</td></tr>`).join('') || '<tr><td colspan="3">None listed</td></tr>'}</table>
${sec('4.0 KEY LESSONS AND CAREER ACTION PLAN')}<table><tr><th>Action required</th><th style="width:140px">Target Date</th></tr>${c.acts.map((a) => `<tr><td>${esc(a[0])}</td><td>${a[1] ? fmtD(a[1]) : '-'}</td></tr>`).join('')}</table>${sec('5.0 CHALLENGES AND RECOMMENDATIONS')}<p><b>Challenges encountered:</b></p>${tx(c.chal)}<p><b>Recommendations for future career fairs:</b></p>${tx(c.rec)}${sec('6.0 CONCLUSION')}${tx(c.concl)}${sec('STUDENT DECLARATION')}<p>I declare that this report accurately reflects my participation and learning experiences during Career Fair 2026.</p><p><b>Student Name:</b> ${esc(u.name)} &nbsp; <b>Declaration:</b> ${c.decl ? 'Accepted' : 'Not accepted'} &nbsp; <b>Date:</b> ${c.at ? fmtD(c.at) : '-'}</p></div>`;
}
pg('student/careerfair', 'Career Fair 2026 Report', () => {
  const c = S.cf[ME.id] || {
    status: 'draft',
    intro: '',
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
  if (c.status !== 'draft')
    return `<div class="card noprint"><div class="hd"><h2>Your Career Fair report ${badge(c.status)}</h2><button class="btn" onclick="window.print()">${ico('print')}Print or save as PDF</button></div>${c.mark != null ? `<p>Mark: <b>${c.mark}%</b>${c.mc ? ' &middot; ' + esc(c.mc) : ''}</p>` : '<p class="sub">Waiting for your supervisor to mark it.</p>'}</div>${cfTemplate(c, ME)}`;
  const orgs = Array.from({ length: 8 }, (_, i) => c.orgs[i] || ['', '']),
    acts = Array.from({ length: 5 }, (_, i) => c.acts[i] || ['', '']);
  return `<p class="sub">Theme: &ldquo;Preparing Talents for the Future of Work&rdquo; &middot; Weight in the Internship Report module: 25%. Follow the official template, save a draft any time, then submit with the declaration.</p><form data-submit="savecf">
<div class="card"><h2>1.0 Introduction</h2><p class="sub">Briefly introduce Career Fair 2026 and explain its relevance to your career and professional development.</p><textarea name="intro">${esc(c.intro)}</textarea></div>
<div class="card"><h2>2.0 Day one: career readiness</h2><p class="sub">Reflect on CV and cover letter preparation, job interview skills, and LinkedIn profile creation and professional networking. Explain how these skills will improve your employability.</p><textarea name="d1" style="min-height:140px">${esc(c.d1)}</textarea></div>
<div class="card"><h2>3.0 Day two: career fair and industry engagement</h2><p class="sub">Summarise the key lessons from the official opening and panel discussion, and describe your interactions with employers at their campus booths.</p><textarea name="d2" style="min-height:140px">${esc(c.d2)}</textarea><h3 class="mt">Organisations engaged</h3><div class="tw"><table><thead><tr><th style="width:50px">No.</th><th>Organisation / company</th><th>Key lesson or opportunity</th></tr></thead><tbody>${orgs.map((o, i) => `<tr><td>${i + 1}.</td><td><input name="on" value="${esc(o[0])}"></td><td><input name="ol" value="${esc(o[1])}"></td></tr>`).join('')}</tbody></table></div></div>
<div class="card"><h2>4.0 Key lessons and career action plan</h2><div class="tw"><table><thead><tr><th>Action required</th><th style="width:190px">Target date</th></tr></thead><tbody>${acts.map((a) => `<tr><td><input name="an" value="${esc(a[0])}"></td><td><input type="date" name="ad" value="${esc(a[1])}"></td></tr>`).join('')}</tbody></table></div></div>
<div class="card"><h2>5.0 Challenges and recommendations</h2><label>Challenges encountered</label><textarea name="chal">${esc(c.chal)}</textarea><label>Recommendations for future career fairs</label><textarea name="rec">${esc(c.rec)}</textarea></div>
<div class="card"><h2>6.0 Conclusion</h2><textarea name="concl">${esc(c.concl)}</textarea></div>
<div class="card"><h2>Student declaration</h2><label style="font-weight:400"><input type="checkbox" name="decl" style="width:auto" ${c.decl ? 'checked' : ''}> I declare that this report accurately reflects my participation and learning experiences during Career Fair 2026.</label><div class="actions"><button class="btn ghost" name="mode" value="draft" type="submit" data-mode="draft">Save draft</button><button class="btn teal" name="mode" value="submit" type="submit" data-mode="submit">Submit report</button></div></div></form>`;
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-mode]');
  if (b) b.form.dataset.mode = b.dataset.mode;
});
A.savecf = (f) => {
  const submit = f.dataset.mode === 'submit',
    g = (n) => VA(f, n),
    on = g('on'),
    ol = g('ol'),
    an = g('an'),
    ad = g('ad');
  const c = {
    status: submit ? 'submitted' : 'draft',
    intro: V(f, 'intro'),
    d1: V(f, 'd1'),
    d2: V(f, 'd2'),
    orgs: on.map((n, i) => [n, ol[i]]).filter((o) => o[0] || o[1]),
    acts: an.map((n, i) => [n, ad[i]]).filter((a) => a[0]),
    chal: V(f, 'chal'),
    rec: V(f, 'rec'),
    concl: V(f, 'concl'),
    decl: f.elements.decl.checked,
    at: submit ? new Date().toISOString() : null,
  };
  if (submit) {
    const bad = [
      ['intro', '1.0 Introduction'],
      ['d1', '2.0 Day One'],
      ['d2', '3.0 Day Two'],
      ['chal', '5.0 Challenges'],
      ['rec', '5.0 Recommendations'],
      ['concl', '6.0 Conclusion'],
    ]
      .filter((x) => c[x[0]].length < 40)
      .map((x) => x[1]);
    if (bad.length) return toast('Each section needs at least 40 characters: ' + bad.join(', '), 'err');
    if (!c.orgs.some((o) => o[0] && o[1]))
      return toast('List at least one organisation with its key lesson.', 'err');
    if (!c.decl) return toast('Tick the student declaration to submit.', 'err');
  }
  S.cf[ME.id] = c;
  if (submit) {
    const pl = myPl();
    if (pl && pl.supId)
      notify(pl.supId, `${ME.name} submitted the Career Fair report`, '/supervisor/students');
    audit('career_fair_submitted', ME.name);
  }
  save();
  toast(submit ? 'Career Fair report submitted.' : 'Draft saved.', 'ok');
  render();
};
/* ---- results ---- */
pg('student/results', 'My Results', () => {
  const pl = myPl();
  if (!pl) return noPl('Your results page');
  const m = marks(pl.id),
    mod = modules(m),
    res = S.results[pl.id],
    pub = res && res.status === 'published';
  const block = (title, codes, total) =>
    `<div class="card"><div class="hd"><h2>${title}</h2>${pub ? `<span class="badge b-ok">Grade ${grade(total)} &middot; ${total}%</span>` : badge(total !== null ? 'draft' : 'pending')}</div>${tbl(
      ['Component', 'Weight', 'Mark', 'Status'],
      codes.map((c) => {
        const d = COMPS.find((x) => x[0] === c);
        return [
          esc(d[1]),
          S.weights[c] + '%',
          m[c] !== null ? m[c] + '%' : '-',
          m[c] !== null ? badge('marked') : badge('pending'),
        ];
      }),
    )}${bar(total !== null ? total : 0)}</div>`;
  return `${pub ? '' : `<div class="card" style="background:var(--amber-soft);border-color:var(--amber-line)">Your results are not published yet. Marks appear here as your supervisor and host complete their forms.</div>`}<div class="grid g2">${block('Practical Internship', ['LOGBOOK', 'FORM_D', 'SELF_EVAL'], mod.practical)}${block('Internship Report', ['REPORT', 'CAREER_FAIR'], mod.report)}</div>
${pub ? `<div class="card"><div class="hd"><h2>Internship certificate</h2><button class="btn teal" data-a="cert" data-id="${pl.id}">${ico('award')}View certificate</button></div><p class="muted">Verification code: <b>${res.cert}</b>. Anyone can check it at the verification page.</p></div>` : ''}`;
});
A.cert = (el) => {
  const p = S.placements.find((x) => x.id === +el.dataset.id),
    a = appOfPl(p),
    s = U(a.studentId),
    r = S.results[p.id],
    url = location.href.split('#')[0] + '#/verify?c=' + r.cert;
  modal(
    'Internship certificate',
    `<div class="cert"><div class="sub">LIMKOKWING UNIVERSITY OF CREATIVE TECHNOLOGY, SIERRA LEONE</div><h2>CERTIFICATE OF INTERNSHIP</h2><p>This is to certify that</p><div class="nm">${esc(s.name)}</div><p>${esc(s.prog)} (${esc(s.no)})<br>completed an internship at <b>${esc(H(p.hostId).name)}</b><br>from ${fmtD(p.start)} to ${fmtD(p.end)}</p>${tbl(
      ['Module', 'Score', 'Grade'],
      [
        ['Practical Internship', r.practical + '%', grade(r.practical)],
        ['Internship Report', r.report + '%', grade(r.report)],
      ],
    )}<div style="display:flex;gap:14px;align-items:center;justify-content:center;margin-top:18px"><div style="width:90px">${qrSvg(url, 3)}</div><div class="sm muted" style="text-align:left">Scan to verify<br><b>${r.cert}</b></div></div></div><div class="actions noprint"><button class="btn" onclick="window.print()">${ico('print')}Print certificate</button></div>`,
    true,
  );
};
/* ---- startup lab ---- */
pg('student/startup', 'LEAP Startup Lab', () => {
  const mine = S.ideas.filter((i) => i.studentId === ME.id),
    st = ['idea', 'validation', 'prototype', 'launch'];
  return `<div class="hero"><div><h2>Turn your idea into a business</h2><p>Add your business idea, set milestones and get feedback from a mentor.</p></div><button class="btn light" data-a="newidea">${ico('plus')}New idea</button></div><div class="kan">${st
    .map(
      (s) =>
        `<div class="col"><h4>${s}</h4>${
          mine
            .filter((i) => i.stage === s)
            .map(
              (i) =>
                `<div class="idea" data-a="idea" data-id="${i.id}"><b>${esc(i.title)}</b><div class="sm muted">${i.miles.filter((m) => m.st === 'done').length}/${i.miles.length} milestones</div>${bar(i.miles.length ? (i.miles.filter((m) => m.st === 'done').length / i.miles.length) * 100 : 0)}</div>`,
            )
            .join('') || '<div class="sm muted" style="padding:6px">No ideas</div>'
        }</div>`,
    )
    .join('')}</div>`;
});
Object.assign(A, {
  newidea() {
    modal(
      'New business idea',
      `<form data-submit="saveidea"><label style="margin-top:0">Title</label><input name="t" required><label>What problem does it solve?</label><textarea name="p" required></textarea><label>Your solution</label><textarea name="s" required></textarea><div class="actions"><button class="btn teal">Save idea</button></div></form>`,
    );
  },
  saveidea(f) {
    S.ideas.push({
      id: nid('i'),
      studentId: ME.id,
      title: V(f, 't'),
      problem: V(f, 'p'),
      solution: V(f, 's'),
      stage: 'idea',
      mentorId: null,
      miles: [],
      fb: [],
    });
    save();
    closeModal();
    toast('Idea added.', 'ok');
    render();
  },
  idea(el) {
    const i = S.ideas.find((x) => x.id === +el.dataset.id);
    modal(
      esc(i.title),
      `<p><b>Problem:</b> ${esc(i.problem)}</p><p><b>Solution:</b> ${esc(i.solution)}</p><p class="sm muted">Stage: ${badge(i.stage)} &middot; Mentor: ${i.mentorId ? esc(U(i.mentorId).name) : 'not assigned'}</p><h3>Milestones</h3>${i.miles.map((m, k) => `<div style="display:flex;gap:10px;align-items:center;padding:6px 0"><button class="btn sm ${m.st === 'done' ? 'teal' : 'ghost'}" data-a="miletoggle" data-id="${i.id}" data-k="${k}">${ico('check')}</button><span style="flex:1">${esc(m.t)} <span class="sub">due ${fmtD(m.due)}</span></span>${badge(m.st)}</div>`).join('') || '<p class="sub">No milestones yet.</p>'}<form data-submit="addmile" data-id="${i.id}" class="actions"><input name="t" placeholder="New milestone" required style="flex:1"><input type="date" name="d" style="width:160px"><button class="btn sm">Add</button></form><h3>Mentor feedback</h3>${i.fb.map((b) => `<div class="notif read"><i></i><div><b class="sm">${esc(U(b.by).name)}</b><div>${esc(b.text)}</div><div class="sm muted">${fmtD(b.at)}</div></div></div>`).join('') || '<p class="sub">No feedback yet.</p>'}`,
      true,
    );
  },
  miletoggle(el) {
    const i = S.ideas.find((x) => x.id === +el.dataset.id),
      m = i.miles[+el.dataset.k];
    m.st = m.st === 'done' ? 'doing' : 'done';
    save();
    A.idea({ dataset: { id: i.id } });
    render();
  },
  addmile(f) {
    const i = S.ideas.find((x) => x.id === +f.dataset.id);
    i.miles.push({ t: V(f, 't'), due: V(f, 'd'), st: 'todo' });
    save();
    A.idea({ dataset: { id: i.id } });
    render();
  },
});
