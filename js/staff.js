/**
 * staff.js  (file 4 of 4)
 * ------------------------------------------------------------------
 * Pages and actions for LEAP management, supervisor and host staff.
 * The last line of this file starts the application: load() then render().
 */
/* ================= staff pages ================= */
const plRows = () =>
  S.placements.map((p) => {
    const a = appOfPl(p);
    return { p, a, s: U(a.studentId), h: H(p.hostId), sup: p.supId ? U(p.supId) : null };
  });
const bars = (items) => {
  const mx = Math.max(1, ...items.map((i) => i[1]));
  return `<div class="bars">${items.map((i) => `<div><b>${i[1]}</b><i style="height:${Math.max(3, (i[1] / mx) * 120)}px"></i><span style="margin-top:6px;text-align:center">${esc(i[0])}</span></div>`).join('')}</div>`;
};
const feed = (title = 'Recent activity') =>
  `<div class="card"><div class="hd"><h2>${esc(title)}</h2></div>${
    S.audit
      .slice(0, 6)
      .map(
        (a) =>
          `<div class="notif read"><i></i><div><b class="sm">${esc(a.act.replace(/_/g, ' '))}</b> <span class="sm muted">${esc(a.det)}</span><div class="sm muted">${a.uid ? esc(U(a.uid).name) : 'System'} &middot; ${fmtDT(a.at)}</div></div></div>`,
      )
      .join('') || empty('No activity yet.', 'clock')
  }</div>`;
/* ---- LEAP coordinator and management ---- */
pg('admin/operations', 'Coordinator Operations', () => {
  const subm = S.apps.filter((a) => a.status === 'submitted').length,
    wait = S.apps.filter(
      (a) => a.status === 'approved' && !S.placements.some((p) => p.appId === a.id),
    ).length,
    req = S.placements.filter((p) => p.status === 'requested').length,
    nosup = S.placements.filter((p) => p.status === 'confirmed' && !p.supId).length;
  const ready = plRows().filter((r) => {
    const m = modules(marks(r.p.id));
    return (
      m.practical !== null &&
      m.report !== null &&
      !(S.results[r.p.id] && S.results[r.p.id].status === 'published')
    );
  }).length;
  return `<div class="grid g4">${stat('Applications to review', subm, 'file', 'amber')}${stat('Awaiting placement request', wait, 'briefcase', 'blue')}${stat('Requests with hosts', req, 'mail')}${stat('Declined by host', S.placements.filter((p) => p.status === 'declined').length, 'x', 'red')}${stat('Need a supervisor', nosup, 'users', 'blue')}${stat('Results ready to publish', ready, 'award')}</div>
<div class="grid g2"><div class="card"><div class="hd"><h2>Applications by status</h2></div>${bars([
    ['Submitted', subm],
    ['Approved', S.apps.filter((a) => a.status === 'approved').length],
    ['Returned', S.apps.filter((a) => a.status === 'returned').length],
  ])}</div>${feed()}</div>`;
});
pg('admin/applications', 'Applications', () => {
  const f = R.q.s || 'submitted',
    rows = S.apps.filter((a) => f === 'all' || a.status === f).sort((a, b) => b.id - a.id);
  return `<div class="tabs">${[
    ['submitted', 'Waiting for review'],
    ['returned', 'Returned'],
    ['approved', 'Approved'],
    ['all', 'All'],
  ]
    .map(
      (t) =>
        `<a class="tab ${f === t[0] ? 'on' : ''}" href="#/admin/applications?s=${t[0]}">${t[1]}</a>`,
    )
    .join('')}</div><div class="card">${tbl(
    ['Student', 'Programme', 'Sem.', 'Eligibility', 'Status', 'Submitted', ''],
    rows.map((a) => {
      const s = U(a.studentId);
      return [
        `<b>${esc(s.name)}</b><div class="sm muted">${esc(s.no)}</div>`,
        esc(s.prog),
        s.semester,
        a.status === 'submitted' && a.elig !== 'eligible' ? badge('pending_verification') : badge(a.elig),
        badge(a.status),
        fmtD(a.at),
        `<button class="btn sm" data-a="reviewapp" data-id="${a.id}">Open</button>`,
      ];
    }),
    'No applications in this list.',
  )}</div>`;
});
A.reviewapp = (el) => {
  const a = S.apps.find((x) => x.id === +el.dataset.id),
    s = U(a.studentId),
    checks = eligibility(s),
    uploadedDocs = Object.entries(a.documentFiles || {})
      .map(
        ([kind, file]) =>
          `<button type="button" class="btn sm ghost" data-a="viewsupporting" data-app="${a.id}" data-kind="${kind}">View ${esc(kind)}: ${esc(file.name)}</button>`,
      )
      .join(' ');
  modal(
    'Review application #' + a.id,
    `<div class="row"><div><span class="sub">Student</span><br><b>${esc(s.name)}</b><br><span class="sm muted">${esc(s.no)}</span></div><div><span class="sub">Programme</span><br>${esc(s.prog)}<br>Semester ${s.semester}, ${s.credits} credits on record</div><div><span class="sub">Fees</span><br>${s.fees ? 'Cleared on record' : '<b style="color:var(--red)">Not cleared on record</b>'}</div></div>
<h3 class="mt">Automatic eligibility check ${a.status === 'submitted' && a.elig !== 'eligible' ? badge('pending_verification') : badge(a.elig)}</h3><p class="sub">Based on the registry record. Check the uploaded transcript and fee receipt below before deciding.</p>${a.reasons.length ? `<ul style="color:var(--red)">${a.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : '<p class="muted">All eligibility tests passed.</p>'}<p><b>Statement:</b> ${esc(a.note)}</p><p class="sm muted">Preferred: ${esc(a.sector || '-')} / ${a.prefHost ? esc(H(a.prefHost).name) : 'no preference'} &middot; Documents: ${a.docs.map(esc).join(', ')}</p><div class="actions">${uploadedDocs || (a.live ? '<span class="sm muted">The student uploaded these documents; only their file names are synced to the server.</span>' : '<span class="sm muted">Seeded demo documents are listed by filename; no binary files are attached.</span>')}</div>
${a.status === 'submitted' && ME.role === 'admin' ? `<form data-submit="decideapp" data-id="${a.id}"><h3 class="mt">Registry verification</h3><p class="sub">Open the uploaded CV, transcript and fee receipt, then confirm the student's record. Approving saves the verified credits and fee status to the student profile.</p><div class="row"><div><label>Credits earned (verified from transcript)</label><input type="number" name="credits" min="0" max="500" step="1" value="${s.credits}"><div class="sub">Minimum ${S.settings.minCredits} credits required.</div></div><div><label><input type="checkbox" name="fees" ${s.fees ? 'checked' : ''}> Fee receipt checked &mdash; tuition cleared</label></div></div><label><input type="checkbox" name="docsok"> CV, transcript and fee receipt verified as authentic</label><label>Comments (required when returning)</label><textarea name="c"></textarea><div class="actions"><button class="btn teal" data-mode="approve">${ico('check')}Approve</button><button class="btn red" data-mode="return">Return with reasons</button></div></form>` : `<p>${badge(a.status)} ${esc(a.comments || '')}</p>${a.status === 'submitted' ? '<p class="sub">Only the LEAP Coordinator/Management profile can approve or return this application.</p>' : ''}`}`,
    true,
  );
};
A.decideapp = async (f) => {
  const a = S.apps.find((x) => x.id === +f.dataset.id),
    s = U(a.studentId),
    c = V(f, 'c'),
    mode = f.dataset.mode;
  if (mode === 'return' && !c) return toast('Give reasons when returning an application.', 'err');
  if (!mode) return;
  let verified = null;
  if (mode === 'approve') {
    const credits = parseInt(f.elements.credits.value, 10),
      fees = f.elements.fees.checked,
      docsOk = f.elements.docsok.checked;
    if (!docsOk)
      return toast('Confirm that the CV, transcript and fee receipt are authentic before approving.', 'err');
    if (!Number.isFinite(credits) || credits < 0)
      return toast('Enter the credits earned shown on the transcript.', 'err');
    if (!fees) return toast('Cannot approve: the fee receipt does not show tuition is cleared.', 'err');
    const remaining = eligibility(Object.assign({}, s, { credits, fees: true })).filter((x) => !x.ok);
    if (remaining.length)
      return toast('Cannot approve: ' + remaining.map((x) => x.t).join('; ') + '.', 'err');
    verified = { credits, fees: true, at: new Date().toISOString(), by: ME.profileId || ME.id };
  }
  if (ME.live && a.serverId && window.LEAP_LIVE) {
    try {
      if (mode === 'approve' && s.live && s.profileId) {
        if (!window.LEAP_SUPABASE || !window.LEAP_SUPABASE.verifyStudent)
          throw new Error('Supabase verification is unavailable.');
        await window.LEAP_SUPABASE.verifyStudent({
          profileId: s.profileId,
          credits: verified.credits,
          fees: true,
        });
      }
      await window.LEAP_LIVE.decideApplication({
        serverId: a.serverId,
        status: mode === 'approve' ? 'approved' : 'returned',
        comments: c,
        snapshot:
          mode === 'approve'
            ? { elig: 'eligible', reasons: [], verified }
            : { elig: a.elig, reasons: a.reasons },
      });
    } catch (error) {
      console.error('Decision sync failed:', error);
      return toast('The decision could not be saved on the LEAP server. Check your connection and try again.', 'err');
    }
  }
  if (verified) {
    s.credits = verified.credits;
    s.fees = true;
    s.verifiedBy = ME.id;
    s.verifiedAt = verified.at;
    a.elig = 'eligible';
    a.reasons = [];
    a.verified = { by: ME.id, at: verified.at, credits: verified.credits, fees: true };
  }
  a.status = mode === 'approve' ? 'approved' : 'returned';
  a.comments = c;
  a.by = ME.id;
  notify(
    a.studentId,
    mode === 'approve'
      ? 'Your internship application was approved. Your credits and fee status were verified by the coordinator.'
      : 'Your application was returned. Please read the comments and resubmit.',
    '/student/apply',
  );
  audit(mode === 'approve' ? 'application_approved' : 'application_returned', 'application ' + a.id);
  save();
  closeModal();
  toast(mode === 'approve' ? 'Application approved and student record verified.' : 'Application returned.', 'ok');
  render();
};
pg('admin/placements', 'Placements', () => {
  const wait = S.apps.filter((a) => a.status === 'approved' && !S.placements.some((p) => p.appId === a.id)),
    sups = S.users.filter((u) => u.role === 'supervisor' && u.status === 'active' && (!ME.live || u.live)),
    lecturers = S.users.filter((u) => u.role === 'lecturer' && u.status === 'active' && (!ME.live || u.live));
  return `<div class="card"><div class="hd"><h2>1. Approved applications waiting for a placement request</h2></div>${tbl(
    ['Student', 'Preference', ''],
    wait.map((a) => [
      `<b>${esc(U(a.studentId).name)}</b>`,
      esc(a.sector || '-') + (a.prefHost ? ' / ' + esc(H(a.prefHost).name) : ''),
      `<button class="btn sm teal" data-a="reqplace" data-id="${a.id}">Send placement request</button>`,
    ]),
    'None waiting.',
  )}</div>
<div class="card"><div class="hd"><h2>2. All placements</h2></div>${tbl(
    ['Student', 'Host', 'Period', 'Status', 'Supervisor', 'Lecturer grade access'],
    plRows().map((r) => [
      `<b>${esc(r.s.name)}</b>`,
      esc(r.h.name),
      `<span class="sm">${fmtD(r.p.start)}<br>${fmtD(r.p.end)}</span>`,
      badge(r.p.status),
      r.sup ? esc(r.sup.name) : '-',
      r.p.status === 'declined'
        ? `<div class="sm" style="color:var(--red)">Declined: ${esc(r.p.reason || '')}</div><button class="btn sm" data-a="rehost" data-id="${r.p.id}">Choose another host</button>`
        : ['confirmed', 'active'].includes(r.p.status)
          ? `<select data-input="assignsup" data-id="${r.p.id}" style="width:200px"><option value="">Assign supervisor...</option>${sups.map((u) => `<option value="${u.id}" ${r.p.supId === u.id ? 'selected' : ''}>${esc(u.name)} (${S.placements.filter((p) => p.supId === u.id).length})</option>`).join('')}</select>`
          : '<span class="sm muted">Waiting for host</span>',
      ['confirmed', 'active'].includes(r.p.status)
        ? `<select data-input="assignlecturer" data-id="${r.p.id}" style="width:200px" aria-label="Assign lecturer for placement ${r.p.id}"><option value="">No lecturer assigned</option>${lecturers.map((u) => `<option value="${u.id}" ${r.p.lecturerId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>`
        : '<span class="sm muted">Assign after host confirms</span>',
    ]),
    'No placements yet.',
  )}</div>`;
});
Object.assign(A, {
  reqplace(el) {
    modal(
      'Send placement request',
      `<form data-submit="doreq" data-id="${el.dataset.id}"><label style="margin-top:0">Host organisation</label><select name="h" required><option value="">Choose...</option>${S.hosts
        .filter((h) => h.status === 'active' && (!ME.live || h.live))
        .map((h) => `<option value="${h.id}">${esc(h.name)}</option>`)
        .join(
          '',
        )}</select><div class="row"><div><label>Start date</label><input type="date" name="s" value="${addDays(14)}" required></div><div><label>End date</label><input type="date" name="e" value="${addDays(98)}" required></div></div><div class="actions"><button class="btn teal">Send request and letter</button></div></form>`,
    );
  },
  async doreq(f) {
    const a = S.apps.find((x) => x.id === +f.dataset.id),
      s = V(f, 's'),
      e = V(f, 'e');
    if (!V(f, 'h')) return toast('Choose a host.', 'err');
    if (e <= s) return toast('The end date must be after the start date.', 'err');
    const host = H(+V(f, 'h')),
      p = {
        id: nid('p'),
        appId: a.id,
        hostId: host.id,
        supId: null,
        start: s,
        end: e,
        status: 'requested',
        code: 'LTR' + code16().slice(0, 13),
      };
    if (ME.live && window.LEAP_LIVE) {
      const student = U(a.studentId);
      if (!a.serverId || !host.profileId || !student || !student.profileId)
        return toast(
          'This request cannot be synced because the application or host is not a live LEAP account.',
          'err',
        );
      try {
        const row = await window.LEAP_LIVE.createPlacement({ app: a, host, start: s, end: e });
        if (row && row.id) p.serverId = row.id;
      } catch (error) {
        console.error('Placement sync failed:', error);
        return toast('The placement request could not be saved on the LEAP server. Try again.', 'err');
      }
    }
    S.placements.push(p);
    S.users
      .filter((u) => u.hostId === p.hostId)
      .forEach((u) => notify(u.id, `Placement request for ${U(a.studentId).name}`, '/host/requests'));
    notify(a.studentId, `Your placement request was sent to ${H(p.hostId).name}.`, '/student/placement');
    audit('placement_requested', 'placement ' + p.id);
    save();
    closeModal();
    toast('Request and introduction letter sent.', 'ok');
    render();
  },
  rehost(el) {
    modal(
      'Choose another host',
      `<form data-submit="dorehost" data-id="${el.dataset.id}"><select name="h" required>${S.hosts
        .filter((h) => h.status === 'active' && (!ME.live || h.live))
        .map((h) => `<option value="${h.id}">${esc(h.name)}</option>`)
        .join(
          '',
        )}</select><div class="actions"><button class="btn teal">Send new request</button></div></form>`,
    );
  },
  async dorehost(f) {
    const p = S.placements.find((x) => x.id === +f.dataset.id),
      host = H(+V(f, 'h'));
    if (!host) return toast('Choose a host.', 'err');
    if (ME.live && window.LEAP_LIVE && p.serverId) {
      if (!host.profileId) return toast('Choose a host organisation registered on the LEAP server.', 'err');
      try {
        await window.LEAP_LIVE.updatePlacement(p.serverId, {
          host_id: host.profileId,
          status: 'requested',
          host_response: null,
        });
      } catch (error) {
        console.error('Placement sync failed:', error);
        return toast('The new request could not be saved on the LEAP server. Try again.', 'err');
      }
    }
    p.hostId = host.id;
    p.status = 'requested';
    p.reason = '';
    S.users
      .filter((u) => u.hostId === p.hostId)
      .forEach((u) => notify(u.id, 'New placement request', '/host/requests'));
    save();
    closeModal();
    toast('New request sent.', 'ok');
    render();
  },
  async assignsup(el) {
    const p = S.placements.find((x) => x.id === +el.dataset.id);
    if (!el.value) return;
    const sup = U(+el.value);
    if (ME.live && window.LEAP_LIVE && p.serverId) {
      if (!sup || !sup.profileId) {
        toast('Choose a supervisor with a live LEAP account.', 'err');
        return render();
      }
      try {
        await window.LEAP_LIVE.updatePlacement(p.serverId, {
          supervisor_id: sup.profileId,
          status: 'active',
        });
      } catch (error) {
        console.error('Placement sync failed:', error);
        toast('The supervisor could not be saved on the LEAP server. Try again.', 'err');
        return render();
      }
    }
    p.supId = +el.value;
    p.status = 'active';
    notify(p.supId, 'You have been assigned a new student.', '/supervisor/students');
    notify(
      appOfPl(p).studentId,
      `Your placement is active. Supervisor: ${U(p.supId).name}.`,
      '/student/placement',
    );
    audit('supervisor_assigned', 'placement ' + p.id);
    save();
    toast('Supervisor assigned.', 'ok');
    render();
  },
  async assignlecturer(el) {
    if (ME.role !== 'admin') return toast('Only the coordinator can assign lecturers.', 'err');
    const p = S.placements.find((x) => x.id === +el.dataset.id),
      lecturerId = +el.value || null;
    if (!p || !['confirmed', 'active'].includes(p.status))
      return toast('A lecturer can only be assigned to a confirmed placement.', 'err');
    if (lecturerId && (!U(lecturerId) || U(lecturerId).role !== 'lecturer'))
      return toast('Choose an active lecturer account.', 'err');
    const lecturer = lecturerId ? U(lecturerId) : null;
    if (ME.live && window.LEAP_LIVE && p.serverId) {
      if (lecturer && !lecturer.profileId) {
        toast('Choose a lecturer with a live LEAP account.', 'err');
        return render();
      }
      try {
        await window.LEAP_LIVE.updatePlacement(p.serverId, {
          lecturer_id: lecturer ? lecturer.profileId : null,
        });
      } catch (error) {
        console.error('Placement sync failed:', error);
        toast('The lecturer assignment could not be saved on the LEAP server. Try again.', 'err');
        return render();
      }
    }
    p.lecturerId = lecturerId;
    save();
    toast(lecturerId ? 'Lecturer assigned for grade review.' : 'Lecturer assignment removed.', 'ok');
  },
});
pg(
  'admin/hosts',
  'Host Organisations',
  () =>
    `<div class="card"><div class="hd"><h2>${S.hosts.length} organisations</h2><button class="btn teal" data-a="edithost">${ico('plus')}Add host</button></div>${tbl(
      ['Organisation', 'Sector', 'Contact', 'Placements', 'Status', ''],
      S.hosts.map((h) => [
        `<b>${esc(h.name)}</b><div class="sm muted">${esc(h.address)}</div>`,
        esc(h.sector),
        `${esc(h.contact)}<div class="sm muted">${esc(h.email)}</div>`,
        S.placements.filter((p) => p.hostId === h.id).length,
        badge(h.status === 'active' ? 'active' : 'disabled'),
        `<button class="btn sm ghost" data-a="edithost" data-id="${h.id}">Edit</button> <button class="btn sm ghost" data-a="togglehost" data-id="${h.id}">Toggle</button>`,
      ]),
    )}</div>`,
);
Object.assign(A, {
  edithost(el) {
    const h = el.dataset.id ? H(+el.dataset.id) : {};
    modal(
      h.id ? 'Edit host' : 'Add host organisation',
      `<form data-submit="savehost" data-id="${h.id || ''}"><div class="row"><div><label style="margin-top:0">Name *</label><input name="name" required value="${esc(h.name)}"></div><div><label style="margin-top:0">Sector *</label><input name="sector" required value="${esc(h.sector)}"></div><div><label>Contact person</label><input name="contact" value="${esc(h.contact)}"></div><div><label>Email *</label><input name="email" type="email" required value="${esc(h.email)}"></div><div><label>Phone</label><input name="phone" value="${esc(h.phone)}"></div><div><label>Address</label><input name="address" value="${esc(h.address)}"></div></div><div class="actions"><button class="btn teal">Save host</button></div></form>`,
    );
  },
  savehost(f) {
    const id = +f.dataset.id,
      name = V(f, 'name'),
      email = V(f, 'email').toLowerCase();
    const dup = S.hosts.find(
      (h) => h.id !== id && (h.name.toLowerCase() === name.toLowerCase() || h.email === email),
    );
    if (dup) return toast('A host with this name or email already exists: ' + dup.name, 'err');
    const d = {
      name,
      sector: V(f, 'sector'),
      contact: V(f, 'contact'),
      email,
      phone: V(f, 'phone'),
      address: V(f, 'address'),
    };
    if (id) Object.assign(H(id), d);
    else S.hosts.push({ id: S.hosts.length + 1, status: 'active', ...d });
    audit('host_saved', name);
    save();
    closeModal();
    toast('Host saved.', 'ok');
    render();
  },
  togglehost(el) {
    const h = H(+el.dataset.id);
    h.status = h.status === 'active' ? 'inactive' : 'active';
    save();
    render();
  },
});
pg(
  'admin/progress',
  'Progress & Results',
  () =>
    `<div class="card"><div class="hd"><h2>Assessment progress</h2><span class="sub">Practical Internship = Daily Diary 50% + Form D 40% + Self Evaluation 10% &middot; Internship Report = Report 75% + Career Fair 25%</span></div>${tbl(
      [
        'Student',
        'Entries',
        'Daily diary',
        'Form D',
        'Self eval.',
        'Report',
        'Career Fair',
        'Practical',
        'Report mod.',
        'Result',
      ],
      plRows().map((r) => {
        const m = marks(r.p.id),
          mod = modules(m),
          res = S.results[r.p.id],
          lg = logsOf(r.p.id),
          ok = mod.practical !== null && mod.report !== null,
          c = (v) => (v === null ? '<span class="muted">-</span>' : v + '%');
        return [
          `<b>${esc(r.s.name)}</b><div class="sm muted">${esc(r.h.name)}</div>`,
          `${lg.filter((l) => l.status === 'approved').length}/${lg.length} entries reviewed`,
          c(m.LOGBOOK),
          c(m.FORM_D),
          c(m.SELF_EVAL),
          c(m.REPORT),
          c(m.CAREER_FAIR),
          mod.practical !== null ? `<b>${mod.practical}%</b> ${grade(mod.practical)}` : '-',
          mod.report !== null ? `<b>${mod.report}%</b> ${grade(mod.report)}` : '-',
          res && res.status === 'published'
            ? badge('published')
            : ok
              ? `<button class="btn sm teal" data-a="publish" data-id="${r.p.id}">Publish</button>`
              : badge('pending'),
        ];
      }),
      'No placements yet.',
    )}</div>`,
);
A.publish = async (el) => {
  const p = S.placements.find((x) => x.id === +el.dataset.id),
    mod = modules(marks(p.id));
  if (mod.practical === null || mod.report === null)
    return toast('Some components are still missing.', 'err');
  if (ME.live && window.LEAP_LIVE && p.serverId) {
    try {
      await window.LEAP_LIVE.updatePlacement(p.serverId, { status: 'completed' });
    } catch (error) {
      console.error('Placement sync failed:', error);
      return toast('The result could not be saved on the LEAP server. Try again.', 'err');
    }
  }
  S.results[p.id] = {
    practical: mod.practical,
    report: mod.report,
    status: 'published',
    cert: 'CERT' + code16().slice(0, 12),
    at: new Date().toISOString(),
  };
  p.status = 'completed';
  notify(
    appOfPl(p).studentId,
    'Your internship results have been published. Your certificate is ready.',
    '/student/results',
  );
  audit('results_published', 'placement ' + p.id);
  save();
  toast('Results published and the student notified.', 'ok');
  render();
};
pg('lecturer/dashboard', 'Assigned Grades', () => {
  const rows = plRows().filter((r) => r.p.lecturerId === ME.id);
  return `<div class="card"><div class="hd"><div><h2>Grades assigned for review</h2><span class="sub">Read-only marks and calculated module grades; student contact and private records are not shown.</span></div></div>${tbl(
    ['Placement', 'Host organisation', 'Practical marks / grade', 'Report marks / grade', 'Status'],
    rows.map((r) => {
      const m = marks(r.p.id),
        mod = modules(m);
      return [
        `Placement ${r.p.id}`,
        esc(r.h.name),
        mod.practical === null ? 'In progress' : `${mod.practical}% · ${grade(mod.practical)}`,
        mod.report === null ? 'In progress' : `${mod.report}% · ${grade(mod.report)}`,
        badge(S.results[r.p.id] && S.results[r.p.id].status === 'published' ? 'published' : 'pending'),
      ];
    }),
    'No placements have been assigned to your lecturer account.',
  )}</div>`;
});
/* ---- supervisor ---- */
const mine = () => plRows().filter((r) => r.p.supId === ME.id);
pg('supervisor/dashboard', 'Supervisor Dashboard', () => {
  const ms = mine();
  const toReview = ms.reduce(
    (a, r) => a + logsOf(r.p.id).filter((l) => l.status === 'pending' && !l.sync).length,
    0,
  );
  return `<div class="grid g4">${stat('My students', ms.length, 'users')}${stat('Diary entries to review', toReview, 'book', 'amber')}${stat('Reports to mark', ms.filter((r) => S.reports[r.p.id] && (S.scores[r.p.id] || {}).REPORT === undefined).length, 'upload', 'blue')}${stat('Career Fair reports to mark', ms.filter((r) => S.cf[r.s.id] && S.cf[r.s.id].status === 'submitted').length, 'clip', 'red')}</div><div class="card"><div class="hd"><h2>My students</h2><a href="#/supervisor/students" class="sm">Open list</a></div>${ms.length ? ms.map((r) => `<div class="notif read"><i></i><div><b>${esc(r.s.name)}</b><div class="sm muted">${esc(r.h.name)} &middot; ${logsOf(r.p.id).filter((l) => l.status === 'approved').length}/${logsOf(r.p.id).length} entries reviewed</div></div></div>`).join('') : empty('No students assigned yet.', 'users')}</div>`;
});
pg(
  'supervisor/students',
  'My Students',
  () =>
    `<div class="card">${tbl(
      ['Student', 'Host', 'Period', 'Status', 'Daily diary', ''],
      mine().map((r) => {
        const lg = logsOf(r.p.id);
        return [
          `<b>${esc(r.s.name)}</b><div class="sm muted">${esc(r.s.prog || '')}</div>`,
          esc(r.h.name),
          `<span class="sm">${fmtD(r.p.start)} to ${fmtD(r.p.end)}</span>`,
          badge(r.p.status),
          `${lg.filter((l) => l.status === 'approved').length}/${lg.length} reviewed ${lg.some((l) => l.status === 'pending') ? badge('pending') : ''}`,
          `<a class="btn sm" href="#/supervisor/student?id=${r.p.id}">Open</a>`,
        ];
      }),
      'No students assigned yet.',
    )}</div>`,
);
function supervisorVisitPanel(placement, student) {
  const draft = S.visitDrafts[placement.id] || {},
    visits = S.locations
      .filter(
        (entry) =>
          entry.recordType === 'supervisor_visit' &&
          (String(entry.placementId) === String(placement.id) ||
            String(entry.remotePlacementId) === String(placement.remoteId || '')),
      )
      .sort((a, b) => new Date(b.at) - new Date(a.at)),
    canConfirm = ['captured', 'low_accuracy'].includes(draft.captureStatus);
  return `<div class="card"><div class="hd"><div><h2>Record supervisor site visit</h2><span class="sub">Student: ${esc(student.name)} · Host: ${esc(H(placement.hostId).name)}</span></div></div><p class="sm muted">Choose “Record visit location” to request a one-time browser GPS reading. A visit can be confirmed only after a location is captured. Permission denial or unavailable GPS will not create a confirmed visit.</p><form data-submit="confirmSiteVisit" data-pid="${placement.id}"><label>Visit notes (optional)</label><textarea name="notes" maxlength="2000" placeholder="Add a brief note about the visit">${esc(draft.notes || '')}</textarea><div class="actions"><button type="button" class="btn ghost" data-a="recordVisitLocation" data-pid="${placement.id}">Record visit location</button><button class="btn teal" ${canConfirm ? '' : 'disabled'}>Confirm site visit</button></div><div class="sm muted mt" data-visit-status role="status">${draft.captureStatus === 'requesting' ? 'Requesting browser permission…' : draft.captureStatus === 'failed' ? esc(draft.captureMessage || 'Location capture failed; the visit cannot be confirmed.') : canConfirm ? `Location captured ${fmtDT(draft.capturedAt)}${draft.accuracy == null ? '' : ` · ±${Math.round(draft.accuracy)} m`}${draft.captureStatus === 'low_accuracy' ? ' · low accuracy, not verified' : ''}. Confirm to save this visit.` : 'No visit location captured yet.'}</div></form></div><div class="card"><div class="hd"><h2>Confirmed visits</h2><span class="sub">${visits.length} record${visits.length === 1 ? '' : 's'}</span></div>${visits.length ? visits.map((visit) => `<article class="location-entry"><div><b>${fmtDT(visit.at)}</b><div class="sm muted">${visit.accuracy == null ? 'Accuracy unavailable' : `±${Math.round(visit.accuracy)} m`} · ${esc(visit.captureStatus === 'pending_sync' ? 'Awaiting secure sync · not verified' : visit.verified ? 'GPS captured · synced' : visit.captureStatus === 'low_accuracy' ? 'Low accuracy · not verified' : visit.demo ? 'Demo · not verified' : 'Local demo · not server-verified')}</div>${visit.visitNotes ? `<p class="sm">${esc(visit.visitNotes)}</p>` : ''}</div>${locationMapUrl(visit) ? `<a class="btn sm ghost" href="${locationMapUrl(visit)}" target="_blank" rel="noopener noreferrer">Open map</a>` : ''}</article>`).join('') : empty('No confirmed site visits have been recorded yet.', 'trend')}</div>`;
}
pg('supervisor/student', 'Student Assessment', () => {
  const p = S.placements.find((x) => x.id === +R.q.id);
  if (!p || p.supId !== ME.id) return `<div class="card">${empty('Student not found.')}</div>`;
  const a = appOfPl(p),
    s = U(a.studentId),
    lg = logsOf(p.id),
    m = marks(p.id),
    sc = S.scores[p.id] || {},
    cf = S.cf[s.id],
    rep = S.reports[p.id],
    wk = lg.length,
    appr = lg.filter((l) => l.status === 'approved').length,
    tab = R.q.tab || 'logbook';
  const scoreRow = (code, label, ready, note) =>
    `<div class="card"><div class="hd"><h2>${label}</h2><span class="sub">Weight ${S.weights[code]}% &middot; ${sc[code] !== undefined ? 'currently ' + sc[code] + '%' : 'not marked'}</span></div>${ready ? `<form data-submit="savescore" data-pid="${p.id}" data-code="${code}">${note}<div class="row"><div><label>Mark (0 to 100)</label><input name="v" type="number" min="0" max="100" step="0.5" required value="${sc[code] ?? ''}"></div><div><label>Comments</label><input name="c"></div></div><div class="actions"><button class="btn teal">Save mark</button></div></form>` : `<p class="muted">${note}</p>`}</div>`;
  return `<div class="card"><div class="hd"><div><h2>${esc(s.name)}</h2><span class="sub">${esc(H(p.hostId).name)} &middot; ${fmtD(p.start)} to ${fmtD(p.end)}</span></div><a class="btn ghost sm" href="#/supervisor/students">&larr; Back</a></div><div class="tabs">${[
    ['logbook', 'Daily diary review'],
    ['marks', 'Marks'],
    ['forms', 'Form D & self evaluation'],
    ['visits', 'Site visits'],
  ]
    .map(
      (t) =>
        `<a class="tab ${tab === t[0] ? 'on' : ''}" href="#/supervisor/student?id=${p.id}&tab=${t[0]}">${t[1]}</a>`,
    )
    .join('')}</div>
${tab === 'logbook' ? (lg.length ? lg.map((l) => `<div class="card" style="margin-bottom:12px"><div class="hd"><h2>${fmtD(l.date)} ${badge(l.sync ? 'sync' : l.status)}</h2><span class="sub">${l.hrs} hours</span></div><p>${esc(l.act)}</p><p class="sm muted">Skills: ${esc(l.skills || '-')}</p>${l.status === 'pending' && !l.sync ? `<form data-submit="reviewlog" data-id="${l.id}"><label style="margin-top:0">Comment (required when returning)</label><input name="c"><div class="actions"><button class="btn teal sm" data-mode="approve">Approve</button><button class="btn red sm" data-mode="return">Return</button></div></form>` : l.comment ? `<p class="sm"><b>Your response:</b> ${esc(l.comment)}</p>` : ''}</div>`).join('') : empty('No daily entries yet.', 'book')) : ''}
${tab === 'marks' ? `${scoreRow('LOGBOOK', 'Daily Diary', true, `<p class="sub">${appr} of ${wk} entries approved (${wk ? Math.round((appr / wk) * 100) : 0}%). Use this as a guide when marking.</p>`)}${scoreRow('REPORT', 'Internship Report', !!rep, rep ? `<p><button type="button" class="btn ghost sm" data-a="viewreport" data-id="${p.id}">${ico('file', 'style="width:16px;height:16px;vertical-align:-3px"')} View uploaded report: ${esc(rep.name)}</button></p>${S.hostResponses[p.id] ? `<p class="sm"><b>Host response:</b> ${esc(S.hostResponses[p.id].text)}</p>` : ''}` : 'The student has not uploaded the report yet.')}${scoreRow('CAREER_FAIR', 'Career Fair Report', !!cf && cf.status !== 'draft', cf && cf.status !== 'draft' ? `<p><button type="button" class="btn ghost sm" data-a="viewcf" data-id="${s.id}">Open the student's report</button> <span class="sub">Submitted ${fmtD(cf.at)}${S.settings.careerFairDeadline && cf.at > S.settings.careerFairDeadline ? ' (after the deadline)' : ''}</span></p>` : 'The student has not submitted the Career Fair report yet.')}` : ''}
${tab === 'forms' ? `<div class="grid g2"><div class="card"><div class="hd"><h2>Form D (host)</h2>${m.FORM_D !== null ? badge('marked') : badge('pending')}</div><p>${m.FORM_D !== null ? `Score: <b>${m.FORM_D}%</b> (weight 40%)` : 'Waiting for the host organisation to complete Form D.'}</p></div><div class="card"><div class="hd"><h2>Student self evaluation</h2>${m.SELF_EVAL !== null ? badge('marked') : badge('pending')}</div><p>${m.SELF_EVAL !== null ? `Score: <b>${m.SELF_EVAL}%</b> (weight 10%)` : 'The student has not completed it yet.'}</p></div></div>` : ''}
${tab === 'visits' ? supervisorVisitPanel(p, s) : ''}</div>`;
});
Object.assign(A, {
  reviewlog(f) {
    const l = S.logs.find((x) => x.id === +f.dataset.id),
      c = V(f, 'c'),
      mode = f.dataset.mode;
    if (!mode) return;
    if (mode === 'return' && !c) return toast('Give a comment when returning an entry.', 'err');
    l.status = mode === 'approve' ? 'approved' : 'returned';
    l.comment = c;
    const p = S.placements.find((x) => x.id === l.pid);
    notify(
      appOfPl(p).studentId,
      `Your diary entry for ${fmtD(l.date)} was ${l.status}.`,
      '/student/logbook?date=' + encodeURIComponent(l.date),
    );
    audit('diary_entry_' + l.status, l.date);
    save();
    toast('Entry ' + l.status + '.', 'ok');
    render();
  },
  savescore(f) {
    const pid = +f.dataset.pid,
      code = f.dataset.code,
      v = +V(f, 'v');
    if (!(v >= 0 && v <= 100)) return toast('The mark must be between 0 and 100.', 'err');
    (S.scores[pid] = S.scores[pid] || {})[code] = v;
    const p = S.placements.find((x) => x.id === pid),
      st = U(appOfPl(p).studentId);
    if (code === 'CAREER_FAIR' && S.cf[st.id]) {
      S.cf[st.id].mark = v;
      S.cf[st.id].mc = V(f, 'c');
      S.cf[st.id].status = 'marked';
    }
    const mod = modules(marks(pid));
    if (mod.practical !== null && mod.report !== null)
      notifyRole(
        'admin',
        `All marks are in for ${st.name}. Results are ready to publish.`,
        '/admin/progress',
      );
    audit('mark_saved', `${code} placement ${pid}`);
    save();
    toast('Mark saved.', 'ok');
    render();
  },
  viewcf(el) {
    const u = U(+el.dataset.id);
    modal(
      'Career Fair report: ' + esc(u.name),
      cfTemplate(S.cf[u.id], u) +
        `<div class="actions noprint"><button class="btn" onclick="window.print()">${ico('print')}Print</button></div>`,
      true,
    );
  },
  fakeopen(el) {
    toast('Opening ' + el.dataset.id + ' (a real file opens here in the full system).');
  },
});
pg(
  'supervisor/startups',
  'Startup Mentoring',
  () =>
    `<div class="card">${S.ideas.length ? S.ideas.map((i) => `<div class="notif read"><i></i><div style="flex:1"><b>${esc(i.title)}</b> ${badge(i.stage)}<div class="sm muted">By ${esc(U(i.studentId).name)} &middot; Mentor: ${i.mentorId ? esc(U(i.mentorId).name) : 'none'}</div><p class="sm">${esc(i.problem)}</p>${i.mentorId === ME.id || !i.mentorId ? `<form data-submit="mentorfb" data-id="${i.id}" class="actions" style="margin-top:6px"><input name="t" placeholder="Write feedback for the student" required style="flex:1"><button class="btn sm teal">${i.mentorId === ME.id ? 'Send feedback' : 'Become mentor and send'}</button></form>` : ''}</div></div>`).join('') : empty('No ideas yet.', 'bulb')}</div>`,
);
A.mentorfb = (f) => {
  const i = S.ideas.find((x) => x.id === +f.dataset.id);
  if (!i.mentorId) i.mentorId = ME.id;
  i.fb.push({ by: ME.id, text: V(f, 't'), at: new Date().toISOString() });
  notify(i.studentId, `${ME.name} gave feedback on ${i.title}`, '/student/startup');
  save();
  toast('Feedback sent.', 'ok');
  render();
};
/* ---- host ---- */
const hostPl = () => plRows().filter((r) => r.p.hostId === ME.hostId);
pg('host/dashboard', 'Host Dashboard', () => {
  const r = hostPl();
  return `<div class="grid g4">${stat('Requests waiting', r.filter((x) => x.p.status === 'requested').length, 'mail', 'amber')}${stat('Interns', r.filter((x) => ['confirmed', 'active', 'completed'].includes(x.p.status)).length, 'users')}${stat('Form D to complete', r.filter((x) => ['confirmed', 'active', 'completed'].includes(x.p.status) && formPct(x.p.id, 'FORM_D') === null).length, 'clip', 'red')}${stat('Reports to respond to', r.filter((x) => !!S.reports[x.p.id] && !S.hostResponses[x.p.id]).length, 'file', 'blue')}</div><div class="card"><div class="hd"><h2>${esc(H(ME.hostId).name)}</h2></div><p class="muted">Confirm or decline placement requests, review uploaded internship reports for your assigned interns, and complete Form D assessments.</p></div>`;
});
pg('host/requests', 'Placement Requests', () => {
  const r = hostPl().filter((x) => x.p.status === 'requested');
  return `<div class="card">${r.length ? r.map((x) => `<div class="notif read"><i></i><div style="flex:1"><b>${esc(x.s.name)}</b><div class="sm muted">${esc(x.s.no)} &middot; ${esc(x.s.prog)}</div><div class="sm">Requested period: ${fmtD(x.p.start)} to ${fmtD(x.p.end)}</div><div class="actions"><button class="btn sm ghost" data-a="letter" data-id="${x.p.id}">Introduction letter</button><button class="btn sm teal" data-a="hostyes" data-id="${x.p.id}">${ico('check')}Confirm</button><button class="btn sm red" data-a="hostno" data-id="${x.p.id}">Decline</button></div></div></div>`).join('') : empty('No requests waiting.', 'mail')}</div>`;
});
Object.assign(A, {
  async hostyes(el) {
    const p = S.placements.find((x) => x.id === +el.dataset.id);
    if (!p || ME.role !== 'host' || p.hostId !== ME.hostId)
      return toast('This placement request is not assigned to your organisation.', 'err');
    if (ME.live && window.LEAP_LIVE) {
      if (!p.serverId) return toast('This request is not connected to the LEAP server. Ask the coordinator to resend it.', 'err');
      try {
        await window.LEAP_LIVE.respondPlacement({ serverId: p.serverId, status: 'confirmed', response: null });
      } catch (error) {
        console.error('Placement sync failed:', error);
        return toast('The confirmation could not be saved on the LEAP server. Try again.', 'err');
      }
    }
    p.status = 'confirmed';
    notifyRole(
      'admin',
      `${H(p.hostId).name} confirmed the placement of ${U(appOfPl(p).studentId).name}.`,
      '/admin/placements',
    );
    notify(appOfPl(p).studentId, `${H(p.hostId).name} confirmed your placement.`, '/student/placement');
    audit('placement_confirmed', 'placement ' + p.id);
    save();
    toast('Placement confirmed.', 'ok');
    render();
  },
  hostno(el) {
    modal(
      'Decline placement',
      `<form data-submit="dohostno" data-id="${el.dataset.id}"><label style="margin-top:0">Reason</label><textarea name="r" required></textarea><div class="actions"><button class="btn red">Decline</button></div></form>`,
    );
  },
  async dohostno(f) {
    const p = S.placements.find((x) => x.id === +f.dataset.id);
    if (!p || ME.role !== 'host' || p.hostId !== ME.hostId)
      return toast('This placement request is not assigned to your organisation.', 'err');
    if (ME.live && window.LEAP_LIVE) {
      if (!p.serverId) return toast('This request is not connected to the LEAP server. Ask the coordinator to resend it.', 'err');
      try {
        await window.LEAP_LIVE.respondPlacement({
          serverId: p.serverId,
          status: 'declined',
          response: V(f, 'r'),
        });
      } catch (error) {
        console.error('Placement sync failed:', error);
        return toast('The response could not be saved on the LEAP server. Try again.', 'err');
      }
    }
    p.status = 'declined';
    p.reason = V(f, 'r');
    notifyRole(
      'admin',
      `A host declined the placement of ${U(appOfPl(p).studentId).name}: choose another host.`,
      '/admin/placements',
    );
    audit('placement_declined', 'placement ' + p.id);
    save();
    closeModal();
    toast('Placement declined. LEAP Coordinator/Management was alerted.');
    render();
  },
  formd(el) {
    const p = S.placements.find((x) => x.id === +el.dataset.id);
    if (!p || ME.role !== 'host' || p.hostId !== ME.hostId)
      return toast('This assessment is not assigned to your organisation.', 'err');
    modal(
      'Form D: supervisor assessment of ' + esc(U(appOfPl(p).studentId).name),
      `<p class="sub">Rate the intern for each criterion. Form D carries 40% of the Practical Internship mark.</p>${evalForm('FORM_D', p.id, locked(p.id), 'Form D')}`,
      true,
    );
  },
});
pg(
  'host/evaluations',
  'Interns & Form D',
  () =>
    `<div class="card">${tbl(
      ['Intern', 'Programme', 'Period', 'Status', 'Internship report', 'Form D / response'],
      hostPl()
        .filter((x) => ['confirmed', 'active', 'completed'].includes(x.p.status))
        .map((x) => {
          const v = formPct(x.p.id, 'FORM_D'),
            report = S.reports[x.p.id],
            feedback = S.hostResponses[x.p.id];
          return [
            `<b>${esc(x.s.name)}</b>`,
            esc(x.s.prog),
            `<span class="sm">${fmtD(x.p.start)} to ${fmtD(x.p.end)}</span>`,
            badge(x.p.status),
            report ? `${esc(report.name)}${report.fileId ? `<br><button class="btn sm ghost mt" data-a="viewreport" data-id="${x.p.id}">View report</button>` : '<br><span class="sm muted">No digital copy attached</span>'}` : '<span class="sm muted">Not uploaded</span>',
            `${v !== null ? badge('marked') + ' <b>' + v + '%</b>' : `<button class="btn sm teal" data-a="formd" data-id="${x.p.id}">Complete Form D</button>`}<div class="sm muted mt">${feedback ? esc(feedback.text) : 'No report response yet.'}</div>${report ? `<button class="btn sm ghost mt" data-a="hostReportResponse" data-id="${x.p.id}">${feedback ? 'Update response' : 'Respond to report'}</button>` : ''}`,
          ];
        }),
      'No interns yet.',
    )}</div>`,
);
Object.assign(A, {
  hostReportResponse(el) {
    const p = S.placements.find((x) => x.id === +el.dataset.id),
      report = p && S.reports[p.id];
    if (!p || ME.role !== 'host' || p.hostId !== ME.hostId)
      return toast('This internship is not assigned to your organisation.', 'err');
    if (!report) return toast('The student has not uploaded an internship report yet.', 'err');
    const existing = S.hostResponses[p.id];
    modal(
      'Respond to internship report',
      `<p class="sm muted">Your response will be shared with ${esc(U(appOfPl(p).studentId).name)} and their assigned academic supervisor.</p>${report.fileId ? `<button type="button" class="btn ghost" data-a="viewreport" data-id="${p.id}">View report</button>` : '<p class="sm muted">This sample report has no digital copy attached.</p>'}<form data-submit="saveHostReportResponse" data-id="${p.id}"><label>Response</label><textarea name="response" minlength="3" maxlength="2000" required>${esc(existing ? existing.text : '')}</textarea><div class="actions"><button class="btn teal">Send response</button></div></form>`,
    );
  },
  saveHostReportResponse(f) {
    const p = S.placements.find((x) => x.id === +f.dataset.id),
      text = V(f, 'response');
    if (!p || ME.role !== 'host' || p.hostId !== ME.hostId)
      return toast('This internship is not assigned to your organisation.', 'err');
    if (!S.reports[p.id]) return toast('The student has not uploaded an internship report yet.', 'err');
    if (text.length < 3) return toast('Write a short response before sending.', 'err');
    S.hostResponses[p.id] = { text, by: ME.id, at: new Date().toISOString() };
    const studentId = appOfPl(p).studentId;
    notify(studentId, `${H(ME.hostId).name} responded to your internship report.`, '/student/report');
    if (p.supId) notify(p.supId, `${H(ME.hostId).name} responded to an intern's report.`, '/supervisor/students');
    save();
    closeModal();
    toast('Report response sent.', 'ok');
    render();
  },
});
/* ---- management reports ---- */
const gradeDist = () => {
  const d = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  Object.values(S.results)
    .filter((r) => r.status === 'published')
    .forEach((r) => {
      d[grade(r.practical)]++;
    });
  return d;
};
pg(
  'admin/overview',
  'Management Overview',
  () =>
    `<div class="grid g4">${stat('Applications', S.apps.length, 'file')}${stat('Placements', S.placements.length, 'briefcase', 'blue')}${stat('Active interns', S.placements.filter((p) => p.status === 'active').length, 'users', 'amber')}${stat('Host organisations', S.hosts.filter((h) => h.status === 'active').length, 'building', 'red')}</div><div class="grid g2"><div class="card"><div class="hd"><h2>Placements per host</h2></div>${bars(S.hosts.map((h) => [h.name.split(' ')[0], S.placements.filter((p) => p.hostId === h.id).length]))}</div><div class="card"><div class="hd"><h2>Practical Internship grades</h2></div>${bars(Object.entries(gradeDist()))}</div></div>`,
);
pg(
  'admin/reports',
  'Reports',
  () =>
    `<div class="card"><div class="hd"><h2>Internship results</h2><button class="btn teal" data-a="csv">${ico('upload')}Download CSV</button></div>${tbl(
      ['Student', 'Programme', 'Host', 'Supervisor', 'Practical', 'Report', 'Status'],
      plRows().map((r) => {
        const res = S.results[r.p.id];
        return [
          esc(r.s.name),
          esc(r.s.prog),
          esc(r.h.name),
          r.sup ? esc(r.sup.name) : '-',
          res ? res.practical + '% (' + grade(res.practical) + ')' : '-',
          res ? res.report + '% (' + grade(res.report) + ')' : '-',
          badge(res && res.status === 'published' ? 'published' : r.p.status),
        ];
      }),
    )}</div>`,
);
A.csv = () => {
  const rows = [['Student', 'Programme', 'Host', 'Supervisor', 'Practical %', 'Report %', 'Status']].concat(
    plRows().map((r) => {
      const res = S.results[r.p.id];
      return [
        r.s.name,
        r.s.prog,
        r.h.name,
        r.sup ? r.sup.name : '',
        res ? res.practical : '',
        res ? res.report : '',
        res ? res.status : r.p.status,
      ];
    }),
  );
  const blob = new Blob(
    [rows.map((r) => r.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n')],
    { type: 'text/csv' },
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'leap-internship-results.csv';
  a.click();
  toast('CSV downloaded.', 'ok');
};
/* ---- admin ---- */
pg(
  'admin/dashboard',
  'LEAP Coordinator/Management Dashboard',
  () => {
    const allStudents = S.users.filter((u) => u.role === 'student'),
      students = allStudents.slice().sort((a, b) => b.id - a.id).slice(0, 5),
      activeUsers = S.users.filter((u) => u.status === 'active').length,
      eligibleStudents = allStudents.filter((s) => eligibility(s).every((c) => c.ok)).length,
      roles = Object.entries(ROLES).map(([role, label]) => [
        label,
        S.users.filter((u) => u.role === role).length,
      ]),
      statuses = [...new Set(S.apps.map((a) => a.status))]
        .sort()
        .map((status) => [
          status.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
          S.apps.filter((a) => a.status === status).length,
        ]),
      pending = S.apps
        .filter((a) => a.status === 'submitted')
        .sort((a, b) => new Date(b.at) - new Date(a.at)),
      activePls = plRows().filter((r) => r.p.status === 'active'),
      metrics = [
        ['User accounts', S.users.length, 'users', 'blue'],
        ['Students', allStudents.length, 'book', 'teal'],
        ['Applications to review', pending.length, 'file', 'amber'],
        ['Active placements', activePls.length, 'briefcase', 'purple'],
      ];
    return `<div class="admin-dashboard">
<section class="admin-welcome"><div><div class="admin-eyebrow">LEAP ADMINISTRATOR</div><h2>Welcome back, ${esc(ME.name.split(' ')[0])}</h2><p>Monitor accounts, internship applications, and placements from one place.</p></div><a class="btn admin-welcome-link" href="#/admin/users">${ico('users')}Manage accounts</a></section>
<section class="admin-metrics" aria-label="System summary">${metrics
      .map(
        ([label, value, icon, tone]) =>
          `<div class="admin-metric ${tone}"><div class="admin-metric-icon">${ico(icon)}</div><div><strong>${value}</strong><span>${esc(label)}</span></div></div>`,
      )
      .join('')}</section>
<section class="admin-charts" aria-label="System overview">
<div class="card admin-chart admin-chart-roles"><div class="hd"><div><h2>Account overview</h2><span class="sub">Accounts by role &middot; ${activeUsers} active, ${S.users.length - activeUsers} disabled</span></div><a class="btn sm ghost" href="#/admin/users">View users</a></div>${bars(roles)}</div>
<div class="card admin-chart admin-chart-apps"><div class="hd"><div><h2>Application status</h2><span class="sub">Current application records</span></div></div>${statuses.length ? bars(statuses) : empty('No applications recorded yet.', 'file')}</div>
</section>
<section class="admin-charts" aria-label="Review queue and active placements">
<div class="card admin-chart"><div class="hd"><div><h2>Applications to review</h2><span class="sub">${pending.length} waiting for a coordinator decision</span></div></div>${pending.length ? tbl(
      ['Student', 'Eligibility', 'Submitted', ''],
      pending.map((a) => {
        const s = U(a.studentId);
        return [
          `<b>${esc(s.name)}</b><div class="sm muted">${esc(s.prog)} &middot; ${esc(s.no)}</div>`,
          badge(a.elig),
          `<span class="sm" style="white-space:nowrap">${fmtD(a.at)}</span>`,
          `<button class="btn sm" data-a="reviewapp" data-id="${a.id}">View</button>`,
        ];
      }),
      'No applications are waiting for review.',
    ) : empty('No applications are waiting for review.', 'file')}</div>
<div class="card admin-chart"><div class="hd"><div><h2>Active placements</h2><span class="sub">${activePls.length} intern${activePls.length === 1 ? '' : 's'} currently with a host and supervisor</span></div></div>${activePls.length ? tbl(
      ['Student', 'Host / supervisor', 'Period', 'Daily diary'],
      activePls.map((r) => {
        const lg = logsOf(r.p.id),
          appr = lg.filter((l) => l.status === 'approved').length,
          wk = lg.length;
        return [
          `<b>${esc(r.s.name)}</b><div class="sm muted">${esc(r.s.no)}</div>`,
          `${esc(r.h.name)}<div class="sm muted">${r.sup ? esc(r.sup.name) : '<span style="color:var(--red)">No supervisor</span>'}</div>`,
          `<span class="sm">${fmtD(r.p.start)}<br>${fmtD(r.p.end)}</span>`,
          `<div class="sm">${appr}/${wk} entries</div>${bar(wk ? (appr / wk) * 100 : 0)}`,
        ];
      }),
      'No active placements right now.',
    ) : empty('No active placements right now.', 'briefcase')}</div>
</section>
<section class="admin-lower">
<div class="card admin-quick-actions"><div class="hd"><h2>Quick actions</h2></div><a href="#/admin/users">${ico('users')}<span>Manage accounts</span></a><button type="button" data-a="edituser">${ico('plus')}<span>Create user</span></button><a href="#/admin/settings">${ico('settings')}<span>Rules &amp; assessment</span></a><a href="#/admin/audit">${ico('shield')}<span>View audit log</span></a></div>
<div class="card admin-students"><div class="hd"><div><h2>Recent students</h2><span class="sub">${eligibleStudents} of ${allStudents.length} meet the eligibility rules</span></div><a class="btn sm ghost" href="#/admin/users">All users</a></div>${students.length ? students
      .map((student) => {
        const checks = eligibility(student),
          ok = checks.every((c) => c.ok),
          why = ok ? 'All eligibility rules met' : checks.filter((c) => !c.ok).map((c) => c.t).join('; '),
          app = myApp(student.id),
          pl = placementOf(student.id);
        return `<div class="admin-student"><div class="admin-student-avatar">${initials(student.name)}</div><div class="admin-student-info"><b>${esc(student.name)}</b><span>${esc(student.no || 'No student number')} &middot; ${esc(student.prog || 'No programme recorded')}</span><span>Sem ${student.semester || '-'} &middot; ${student.credits || 0} credits &middot; fees ${student.fees ? 'cleared' : 'not cleared'}</span></div><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end"><span title="${esc(why)}">${badge(ok ? 'eligible' : 'not_eligible')}</span>${pl ? badge(pl.status) : app ? badge(app.status) : badge(student.status)}</div></div>`;
      })
      .join('') : empty('No student accounts yet.', 'users')}</div>
<div class="admin-activity">${feed('Latest activity')}</div>
</section></div>`;
  },
);
const adminEmailValid = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const adminPhoneValid = (value) =>
  /^\+?[0-9][0-9\s().-]*$/.test(value) && value.replace(/\D/g, '').length >= 7 && value.replace(/\D/g, '').length <= 15;
const adminList = (value) =>
  [...new Set(String(value || '').split(/[,\n]/).map((item) => item.trim()).filter(Boolean))];
const accountInput = (name, label, value, type = 'text', required = false, readOnly = false) =>
  `<div><label>${esc(label)}${required ? ' *' : ''}</label><input name="${name}" type="${type}" value="${esc(value || '')}" ${required ? 'required' : ''} ${readOnly ? 'readonly' : ''}></div>`;
const accountOptions = (selected, choices) =>
  choices.map(([value, label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${esc(label)}</option>`).join('');
function studentAccountForm(user) {
  return `<form data-submit="saveuser" data-id="${user.id}" data-kind="student"><input type="hidden" name="role" value="student"><div class="row">
${accountInput('name', 'Full name', user.name, 'text', true)}${accountInput('email', 'Email', user.email, 'email', true)}${accountInput('no', 'Student number', user.no)}${accountInput('prog', 'Programme', user.prog)}${accountInput('semester', 'Semester', user.semester, 'number')}${accountInput('credits', 'Credits earned (Registry)', user.credits, 'number')}
<div><label>Account status</label><select name="status">${accountOptions(user.status, [['active', 'Active'], ['disabled', 'Deactivated']])}</select></div><div><label>Fees cleared</label><input name="fees" type="checkbox" ${user.fees ? 'checked' : ''}></div><div><label>Academic issues</label><input name="academicIssues" type="checkbox" ${user.academicIssues ? 'checked' : ''}></div><div><label>Grade eligibility</label><select name="gradeEligible">${accountOptions(user.gradeEligible === false ? 'no' : 'yes', [['yes', 'Meets requirements'], ['no', 'Does not meet requirements']])}</select></div></div><div class="actions"><button class="btn teal">Save student details</button></div></form>`;
}
function staffAccountForm(user, isNew, requestId = '', lockRole = false) {
  const role = user.role || 'admin',
    roleField = isNew
      ? lockRole
        ? `<input type="hidden" name="role" value="${esc(role)}"><p class="sm muted">Requested account type: <b>${esc(ROLES[role])}</b></p>`
        : `<div><label>Account type *</label><select name="role" data-change="accountRoleChanged" required>${accountOptions(role, [['admin', 'Coordinator'], ['supervisor', 'Academic Supervisor'], ['host', 'Host Organisation'], ['lecturer', 'Lecturer / grade reviewer']])}</select></div>`
      : `<input type="hidden" name="role" value="${esc(role)}"><p class="sm muted">Account type: <b>${esc(ROLES[role])}</b></p>`,
    panel = (key, content) => `<section data-account-fields="${key}" ${role === key || (key === 'supervisor,lecturer' && ['supervisor', 'lecturer'].includes(role)) ? '' : 'hidden'}>${content}</section>`,
    identity = (staff, heading, showScope, prefix) =>
      `<h3>${heading}</h3><div class="row">${accountInput(`${prefix}Name`, 'Full name', user.name, 'text', true)}${accountInput(`${prefix}Email`, 'Official Limkokwing email', user.email, 'email', true, !isNew)}${accountInput(`${prefix}StaffId`, 'Staff ID', user.staffId, 'text', true)}${accountInput(`${prefix}Phone`, 'Phone number', user.phone, 'tel', true)}${staff ? accountInput(`${prefix}Faculty`, 'Faculty', user.faculty, 'text', true) + accountInput(`${prefix}Department`, 'Department', user.department, 'text', true) : accountInput(`${prefix}FacultyDepartment`, 'Faculty or department', user.facultyDepartment || user.department, 'text', true)}${accountInput(`${prefix}JobTitle`, 'Job title or academic rank', user.jobTitle, 'text', true)}${showScope ? `<div><label>Access scope (optional)</label><textarea name="accessScope" placeholder="Faculties or programmes this coordinator manages">${esc((user.accessScope || []).join(', '))}</textarea></div>` : ''}${staff ? `<div><label>Programmes supervised *</label><textarea name="programmes" required placeholder="Enter one or more programmes, separated by commas">${esc((user.programmes || []).join(', '))}</textarea></div>` : ''}</div>`,
    hostSelectValue = isNew ? '__new__' : String(user.hostId || '__new__'),
    hostSelectChoices = [...(isNew ? [['__new__', 'Create a new host organisation']] : []), ...S.hosts.map((host) => [String(host.id), host.name])],
    hostFields = `<h3>Host organisation account</h3><div><label>Organisation *</label><select name="hostOrganization" data-change="hostOrganizationChanged" required>${accountOptions(hostSelectValue, hostSelectChoices)}</select></div><div data-host-summary class="sm muted"></div><div data-new-host-fields><div class="row">${accountInput('organizationName', 'Organisation name', user.organizationName, 'text', true)}${accountInput('sector', 'Industry or sector', user.sector, 'text', true)}${accountInput('organizationEmail', 'Organisation email', user.organizationEmail, 'email', true)}${accountInput('organizationPhone', 'Organisation phone', user.organizationPhone, 'tel', true)}${accountInput('address', 'Physical address', user.address, 'text', true)}${accountInput('registrationNumber', 'Business registration number (optional)', user.registrationNumber)}</div></div><h3>Contact person</h3><div class="row">${accountInput('hostContactName', 'Contact person full name', user.name, 'text', true)}${accountInput('hostContactTitle', 'Contact person job title', user.jobTitle, 'text', true)}${accountInput('hostContactEmail', 'Contact person email (sign-in address)', user.email, 'email', true, !isNew)}${accountInput('hostContactPhone', 'Contact person phone', user.phone, 'tel', true)}</div><p class="sm muted">After approval, manage this organisation’s assigned students and placements from the coordinator placement workflow. Multiple host users can share one organisation.</p>`;
  const registeredWithPassword = isNew && !!user.pw,
    statusField = isNew
      ? registeredWithPassword
        ? '<p class="sm muted">The contact chose a password at registration. Approving creates an active account they can sign in to immediately.</p>'
        : '<p class="sm muted">The account will remain invited until the recipient accepts the invitation and a coordinator activates it.</p>'
      : `<div><label>Account status</label><select name="status">${accountOptions(user.status, [['active', 'Active'], ['invited', 'Invitation pending'], ['disabled', 'Deactivated']])}</select></div>`;
  return `<form data-submit="saveuser" data-id="${isNew ? '' : user.id || ''}" data-request-id="${requestId}" data-kind="staff"><div class="row">${roleField}</div>
${panel('admin', identity(false, 'Coordinator details', true, 'coordinator'))}
${panel('supervisor,lecturer', identity(true, role === 'lecturer' ? 'Lecturer details' : 'Academic supervisor details', false, 'academic'))}
${panel('host', hostFields)}
${!isNew ? `<div class="row">${statusField}</div>` : statusField}<div class="actions"><button class="btn teal">${isNew ? (registeredWithPassword ? 'Approve account' : 'Send invitation') : 'Save account details'}</button></div></form>`;
}
pg(
  'admin/users',
  'User Accounts',
  () => {
    const query = (R.q.q || '').trim().toLowerCase(),
      liveReview = ME && ME.live && ME.role === 'admin',
      activeUsers = S.users.filter((u) => u.status === 'active').length,
      invitedUsers = S.users.filter((u) => u.status === 'invited').length,
      requests = S.accountRequests.filter((request) => request.status === 'pending'),
      users = S.users.filter(
        (u) =>
          !query ||
          [u.name, u.email, u.no, u.prog, u.staffId, u.faculty, u.department, ROLES[u.role], H(u.hostId)?.name]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(query)),
      );
    return `${liveReview ? '<div data-live-account-requests></div>' : ''}${requests.length ? `<div class="card"><div class="hd"><h2>Staff account requests</h2><span class="sub">${requests.length} awaiting verification and approval</span></div>${tbl(
      ['Applicant', 'Requested role', 'Details', 'Submitted', ''],
      requests.map((request) => [
        `<b>${esc(request.name)}</b><div class="sm muted">${esc(request.email)}</div>`,
        esc(ROLES[request.role === 'coordinator' ? 'admin' : request.role]),
        `<span class="sm">${esc(request.staffId || (request.role === 'host' ? H(request.hostId)?.name || request.organizationName : ''))}</span>`,
        `<span class="sm">${fmtDT(request.createdAt)}</span>`,
        `<button class="btn sm teal" data-a="reviewAccountRequest" data-id="${request.id}">${request.pw ? 'Review &amp; approve' : 'Review &amp; invite'}</button> <button class="btn sm ghost" data-a="rejectAccountRequest" data-id="${request.id}">Decline</button>`,
      ]),
      'No requests waiting for review.',
    )}</div>` : ''}<div class="card"><div class="hd"><h2>${query ? `${users.length} matching accounts` : `${S.users.length} accounts`}</h2><div style="display:flex;align-items:center;gap:12px"><span class="sub">${activeUsers} active &middot; ${invitedUsers} awaiting invitation</span><button class="btn teal" data-a="edituser">${ico('plus')}Invite staff account</button></div></div>${tbl(
      ['Name', 'Email', 'Role', 'Details / assignments', 'Last activity', 'Status', ''],
      users.map((u) => {
        const last = S.audit.find((a) => a.uid === u.id),
          app = u.role === 'student' ? myApp(u.id) : null,
          pl = u.role === 'student' ? placementOf(u.id) : null,
          checks = u.role === 'student' ? eligibility(u) : null,
          ok = !!checks && checks.every((c) => c.ok),
          why = checks
            ? ok
              ? 'All eligibility rules met'
              : checks.filter((c) => !c.ok).map((c) => c.t).join('; ')
            : '',
          assigned = u.role === 'supervisor'
            ? S.placements.filter((placement) => placement.supId === u.id).length
            : u.role === 'host'
              ? S.placements.filter((placement) => placement.hostId === u.hostId).length
              : 0,
          details = u.role === 'student'
            ? `<span class="sm">${esc(u.no || '-')}<br>${esc(u.prog || '-')}<br>Sem ${u.semester || '-'} &middot; ${u.credits || 0} credits &middot; fees ${u.fees ? 'cleared' : 'NOT cleared'}</span><div style="display:flex;gap:4px;margin-top:6px"><span title="${esc(why)}">${badge(ok ? 'eligible' : 'not_eligible')}</span>${pl ? badge(pl.status) : app ? badge(app.status) : ''}</div>`
            : u.role === 'host'
              ? `<b>${esc(H(u.hostId)?.name || 'Organisation pending')}</b><div class="sm muted">${assigned} assigned placement${assigned === 1 ? '' : 's'}</div>`
              : u.role === 'supervisor'
                ? `<span class="sm">${esc(u.staffId || '-')} · ${esc(u.faculty || '')} ${esc(u.department || '')}</span><div class="sm muted">${assigned} assigned placement${assigned === 1 ? '' : 's'} · assign students from Placements</div>`
                : u.role === 'admin'
                  ? `<span class="sm">${esc(u.staffId || '-')} · ${esc(u.facultyDepartment || '')}</span><div class="sm muted">${esc((u.accessScope || []).join(', ') || 'All programme scope')}</div>`
                  : `<span class="sm">${esc(u.staffId || '-')} · ${esc(u.department || '')}</span><div class="sm muted">Grade reviewer</div>`;
        return [
          `<b>${esc(u.name)}</b>`,
          esc(u.email),
          esc(ROLES[u.role]),
          details,
          last ? `<span class="sm" style="white-space:nowrap">${fmtDT(last.at)}</span>` : u.invitedAt ? `<span class="sm muted">Invited ${fmtDT(u.invitedAt)}</span>` : '<span class="sm muted">No activity</span>',
          badge(u.status),
          `<div style="display:flex;gap:6px;white-space:nowrap"><button class="btn sm ghost" data-a="edituser" data-id="${u.id}">Review / edit</button>${u.id === ME.id ? '' : `<button class="btn sm ghost" data-a="toguser" data-id="${u.id}">${u.status === 'active' ? 'Deactivate' : 'Activate'}</button>`}</div>`,
        ];
      }),
    )}</div>`;
  },
);
let LIVE_ACCOUNT_REQUESTS = [];
async function loadLiveAccountRequests() {
  if (!window.LEAP_SUPABASE || !liveAuthConfigured() || !ME || !ME.live) return;
  let requests = [];
  try {
    requests = (await window.LEAP_SUPABASE.listAccountRequests()) || [];
  } catch (error) {
    return;
  }
  LIVE_ACCOUNT_REQUESTS = requests;
  const box = document.querySelector('[data-live-account-requests]');
  if (!box || !box.isConnected) return;
  const details = (request) => {
    const info = request.details || {};
    return request.role === 'host'
      ? `<b>${esc((info.organization && info.organization.name) || '-')}</b><div class="sm muted">${esc(info.jobTitle || '')}${info.phone ? ' · ' + esc(info.phone) : ''}</div>`
      : `<span class="sm">${esc(info.staffId || '-')} · ${esc(info.faculty || '')}${info.department ? ' · ' + esc(info.department) : ''}</span>`;
  };
  box.innerHTML = requests.length
    ? `<div class="card"><div class="hd"><h2>Google account requests</h2><span class="sub">${requests.length} awaiting verification and approval</span></div>${tbl(
        ['Applicant', 'Requested role', 'Details', 'Submitted', ''],
        requests.map((request) => [
          `<b>${esc(request.display_name || request.email)}</b><div class="sm muted">${esc(request.email)}</div>`,
          esc(ROLES[request.role] || request.role),
          details(request),
          `<span class="sm">${fmtDT(request.created_at)}</span>`,
          `<div style="display:flex;gap:6px;white-space:nowrap"><button class="btn sm teal" data-a="approveLiveRequest" data-id="${esc(request.id)}">Approve</button><button class="btn sm ghost" data-a="rejectLiveRequest" data-id="${esc(request.id)}">Decline</button></div>`,
        ]),
        'No requests waiting for review.',
      )}</div>`
    : '';
}
/* ---- coordinator new-account notifications ---- */
const ACCOUNT_SEEN_PREFIX = 'leap_admin_seen_accounts_v1',
  ACCOUNT_POPUP_ROLES = { student: 'Student', host: 'Host organisation', supervisor: 'Supervisor' };
let newAccountsTimer = null,
  newAccountsCheckedAt = 0;
const accountSeenKey = () => `${ACCOUNT_SEEN_PREFIX}:${(ME && (ME.profileId || ME.id)) || 'anon'}`;
function readSeenAccounts() {
  try {
    const value = JSON.parse(localStorage.getItem(accountSeenKey()) || '[]');
    return Array.isArray(value) ? value : [];
  } catch (error) {
    return [];
  }
}
function writeSeenAccounts(keys) {
  try {
    localStorage.setItem(accountSeenKey(), JSON.stringify(keys.slice(-600)));
  } catch (error) {}
}
async function checkNewLiveAccounts() {
  if (!ME || !ME.live || ME.role !== 'admin' || !window.LEAP_SUPABASE || typeof modal !== 'function') return;
  if (Date.now() - newAccountsCheckedAt < 20000) return;
  newAccountsCheckedAt = Date.now();
  let profiles = [],
    requests = [];
  try {
    profiles = (await window.LEAP_SUPABASE.listProfiles()) || [];
  } catch (error) {
    return;
  }
  try {
    requests = (await window.LEAP_SUPABASE.listAccountRequests()) || [];
  } catch (error) {}
  const seen = new Set(readSeenAccounts()),
    fresh = [],
    current = [];
  profiles.forEach((profile) => {
    if (!profile || !profile.id || !ACCOUNT_POPUP_ROLES[profile.role]) return;
    if (profile.id === ME.profileId) return;
    const key = 'profile:' + profile.id;
    current.push(key);
    if (!seen.has(key))
      fresh.push({
        name: profile.display_name || profile.email || 'New account',
        email: profile.email || '',
        role: ACCOUNT_POPUP_ROLES[profile.role],
        pending: false,
      });
  });
  requests.forEach((request) => {
    if (!request || !request.id || !['host', 'supervisor'].includes(request.role)) return;
    const key = 'request:' + request.id;
    current.push(key);
    if (!seen.has(key))
      fresh.push({
        name: request.display_name || request.email || 'New request',
        email: request.email || '',
        role: ACCOUNT_POPUP_ROLES[request.role],
        pending: true,
      });
  });
  const modalHost = $('#modal');
  if (modalHost && modalHost.innerHTML.trim()) return;
  writeSeenAccounts([...new Set([...readSeenAccounts(), ...current])]);
  if (!fresh.length) return;
  const rows = fresh
    .slice(0, 8)
    .map(
      (item) =>
        `<li><b>${esc(item.name)}</b><div class="sm muted">${esc(item.email)}${item.email ? ' · ' : ''}${esc(item.role)}${item.pending ? ' · pending approval' : ''}</div></li>`,
    )
    .join(''),
    more = fresh.length > 8 ? `<p class="sm muted">…and ${fresh.length - 8} more.</p>` : '';
  modal(
    'New accounts',
    `<p>${fresh.length} new account${fresh.length === 1 ? ' was' : 's were'} created since your last check.</p><ul style="margin:10px 0 0;padding-left:18px;display:grid;gap:10px">${rows}</ul>${more}<div class="actions"><a class="btn teal" href="#/admin/users" data-a="close">Review accounts</a><button class="btn ghost" type="button" data-a="close">Dismiss</button></div>`,
  );
}
function watchNewLiveAccounts() {
  if (newAccountsTimer) window.clearInterval(newAccountsTimer);
  newAccountsTimer = window.setInterval(checkNewLiveAccounts, 60000);
  checkNewLiveAccounts();
}
function stopNewLiveAccountsWatch() {
  if (newAccountsTimer) window.clearInterval(newAccountsTimer);
  newAccountsTimer = null;
}
Object.assign(A, {
  async approveLiveRequest(el) {
    if (!window.LEAP_SUPABASE) return;
    el.disabled = true;
    try {
      await window.LEAP_SUPABASE.reviewAccountRequest({ requestId: el.dataset.id, decision: 'approved' });
      toast('Account approved. The user can now sign in.', 'ok');
      await loadLiveAccountRequests();
    } catch (error) {
      el.disabled = false;
      toast((error && error.message) || 'Could not approve this request.', 'err');
    }
  },
  async rejectLiveRequest(el) {
    if (!window.LEAP_SUPABASE) return;
    el.disabled = true;
    try {
      await window.LEAP_SUPABASE.reviewAccountRequest({ requestId: el.dataset.id, decision: 'rejected' });
      toast('Account request declined.', 'ok');
      await loadLiveAccountRequests();
    } catch (error) {
      el.disabled = false;
      toast((error && error.message) || 'Could not decline this request.', 'err');
    }
  },
  adminSearch(f) {
    const query = V(f, 'q');
    go(query ? `/admin/users?q=${encodeURIComponent(query)}` : '/admin/users');
  },
  edituser(el) {
    const user = el.dataset.id ? U(+el.dataset.id) : { role: 'admin' };
    if (user.role === 'student') {
      modal('Review student account', studentAccountForm(user), true);
      return;
    }
    modal(user.id ? 'Review staff account' : 'Invite staff account', staffAccountForm(user, !user.id), true);
    const roleControl = $('#modal [name=role]');
    if (roleControl) A.accountRoleChanged(roleControl);
    const hostControl = $('#modal [name=hostOrganization]');
    if (hostControl) A.hostOrganizationChanged(hostControl);
  },
  reviewAccountRequest(el) {
    const request = S.accountRequests.find((item) => item.id === +el.dataset.id);
    if (!request || request.status !== 'pending') return toast('This request is no longer awaiting review.', 'err');
    const role = request.role === 'coordinator' ? 'admin' : request.role,
      user = {
        ...request,
        role,
        facultyDepartment: request.facultyDepartment,
        programmes: request.programmes || [],
        accessScope: request.accessScope || [],
      };
    modal(request.pw ? 'Verify request and approve account' : 'Verify staff request and invite', staffAccountForm(user, true, request.id, true), true);
    A.accountRoleChanged($('#modal [name=role]'));
    const hostControl = $('#modal [name=hostOrganization]');
    if (hostControl) {
      hostControl.value = request.hostId ? String(request.hostId) : '__new__';
      A.hostOrganizationChanged(hostControl);
    }
  },
  rejectAccountRequest(el) {
    const request = S.accountRequests.find((item) => item.id === +el.dataset.id);
    if (!request || request.status !== 'pending') return toast('This request is no longer awaiting review.', 'err');
    request.status = 'rejected';
    request.reviewedAt = new Date().toISOString();
    audit('account_request_rejected', request.email);
    save();
    toast('Staff account request declined.', 'ok');
    render();
  },
  accountRoleChanged(el) {
    const form = $('#modal form[data-submit=saveuser]'),
      role = el.value;
    if (!form) return;
    form.querySelectorAll('[data-account-fields]').forEach((section) => {
      const active = section.dataset.accountFields.split(',').includes(role);
      section.hidden = !active;
      section.querySelectorAll('input,select,textarea').forEach((control) => {
        control.disabled = !active;
      });
    });
    const hostSelect = form.elements.hostOrganization;
    if (hostSelect) A.hostOrganizationChanged(hostSelect);
  },
  hostOrganizationChanged(el) {
    const form = $('#modal form[data-submit=saveuser]'),
      creating = el.value === '__new__',
      hostAccount = form && V(form, 'role') === 'host',
      fields = form && form.querySelector('[data-new-host-fields]'),
      summary = form && form.querySelector('[data-host-summary]');
    if (!form || !fields || !summary) return;
    fields.hidden = !creating;
    fields.querySelectorAll('input,select,textarea').forEach((control) => {
      control.disabled = !creating || !hostAccount;
    });
    const organisation = !creating && H(+el.value);
    summary.textContent = organisation
      ? `${organisation.sector} · ${organisation.email} · ${organisation.phone} · ${organisation.address}`
      : '';
  },
  async saveuser(form) {
    const id = +form.dataset.id,
      role = V(form, 'role'),
      prefix = role === 'host' ? 'hostContact' : role === 'admin' ? 'coordinator' : 'academic',
      email = V(form, form.dataset.kind === 'student' ? 'email' : `${prefix}Email`).trim().toLowerCase(),
      name = V(form, form.dataset.kind === 'student' ? 'name' : `${prefix}Name`).trim(),
      current = id ? U(id) : null;
    if (!name || !adminEmailValid(email))
      return toast('Enter a full name and a valid email address.', 'err');
    if (S.users.some((user) => user.id !== id && user.email.toLowerCase() === email))
      return toast('An account or invitation already uses that email address.', 'err');
    if (form.dataset.kind === 'student') {
      const studentNumber = V(form, 'no').trim();
      if (studentNumber && S.users.some((user) => user.id !== id && user.no === studentNumber))
        return toast('That student number is already in use.', 'err');
      Object.assign(current, {
        name,
        email,
        no: studentNumber,
        prog: V(form, 'prog').trim(),
        semester: +V(form, 'semester') || undefined,
        credits: +V(form, 'credits') || 0,
        fees: form.elements.fees.checked,
        academicIssues: form.elements.academicIssues.checked,
        gradeEligible: V(form, 'gradeEligible') !== 'no',
        status: V(form, 'status'),
      });
      audit('user_saved', email);
      save();
      closeModal();
      toast('Student details saved.', 'ok');
      render();
      return;
    }
    if (!['admin', 'supervisor', 'host', 'lecturer'].includes(role))
      return toast('Choose a supported staff account type.', 'err');
    const phone = V(form, `${prefix}Phone`).trim(),
      staffId = V(form, `${prefix}StaffId`).trim(),
      jobTitle = V(form, role === 'host' ? 'hostContactTitle' : `${prefix}JobTitle`).trim(),
      faculty = role === 'admin' ? V(form, 'coordinatorFacultyDepartment').trim() : V(form, 'academicFaculty').trim(),
      department = role === 'admin' ? '' : V(form, 'academicDepartment').trim(),
      programmes = role === 'supervisor' || role === 'lecturer' ? adminList(V(form, 'programmes')) : [],
      accessScope = role === 'admin' ? adminList(V(form, 'accessScope')) : [];
    if (!adminPhoneValid(phone)) return toast('Enter a valid phone number (7 to 15 digits).', 'err');
    if (role !== 'host') {
      if (!staffId || !jobTitle || !faculty || (role !== 'admin' && !department))
        return toast('Complete all required staff, faculty, department and job-title fields.', 'err');
      if ((role === 'supervisor' || role === 'lecturer') && !programmes.length)
        return toast('List at least one programme for this academic account.', 'err');
      if (S.users.some((user) => user.id !== id && user.staffId && user.staffId.toLowerCase() === staffId.toLowerCase()))
        return toast('That Staff ID is already assigned to another account.', 'err');
    }
    let organisation = null,
      isNewOrganisation = false;
    if (role === 'host') {
      const selection = V(form, 'hostOrganization');
      isNewOrganisation = selection === '__new__';
      if (isNewOrganisation) {
        const orgEmail = V(form, 'organizationEmail').trim().toLowerCase(),
          orgPhone = V(form, 'organizationPhone').trim(),
          orgName = V(form, 'organizationName').trim();
        if (!orgName || !V(form, 'sector').trim() || !adminEmailValid(orgEmail) || !V(form, 'address').trim())
          return toast('Complete the organisation name, sector, valid email and physical address.', 'err');
        if (!adminPhoneValid(orgPhone) || !adminPhoneValid(phone))
          return toast('Enter valid organisation and contact-person phone numbers.', 'err');
        if (S.hosts.some((host) => host.name.toLowerCase() === orgName.toLowerCase() || host.email.toLowerCase() === orgEmail))
          return toast('That organisation already exists. Select it to add another host user.', 'err');
        organisation = {
          name: orgName,
          sector: V(form, 'sector').trim(),
          email: orgEmail,
          phone: orgPhone,
          address: V(form, 'address').trim(),
          registrationNumber: V(form, 'registrationNumber').trim(),
          contact: name,
          contactTitle: jobTitle,
          contactEmail: email,
          contactPhone: phone,
          status: 'active',
        };
      } else {
        organisation = H(+selection);
        if (!organisation || organisation.status !== 'active')
          return toast('Choose an active host organisation.', 'err');
        if (!jobTitle || !adminPhoneValid(phone))
          return toast('Enter the contact person’s job title and a valid phone number.', 'err');
        organisation = { ...organisation, contact: name, contactTitle: jobTitle, contactEmail: email, contactPhone: phone };
      }
    }
    if (id) {
      if (!current) return toast('This account could not be found.', 'err');
      if (current.profileId && window.LEAP_SUPABASE) {
        try {
          await window.LEAP_SUPABASE.updateStaff({
            profileId: current.profileId,
            status: V(form, 'status') || current.status,
            details: {
              name,
              staffId,
              phone,
              faculty,
              department,
              facultyDepartment: role === 'admin' ? faculty : '',
              jobTitle,
              accessScope,
              programmes,
            },
          });
        } catch (error) {
          console.error('Could not update the Supabase staff profile:', error);
          return toast(error.message || 'Account details could not be updated in Supabase.', 'err');
        }
      }
      Object.assign(current, {
        name,
        email,
        phone,
        jobTitle,
        faculty,
        department,
        staffId: staffId || undefined,
        programmes,
        accessScope,
        status: V(form, 'status') || current.status,
      });
      if (role === 'host') {
        if (isNewOrganisation) return toast('An existing host user cannot be moved to a new organisation here.', 'err');
        Object.assign(H(current.hostId), organisation);
      }
      audit('user_saved', email);
      save();
      closeModal();
      toast('Account details saved.', 'ok');
      render();
      return;
    }
    let invite = null;
    const payload = {
      role: role === 'admin' ? 'coordinator' : role,
      name,
      email,
      staffId: staffId || null,
      phone,
      faculty,
      department,
      jobTitle,
      accessScope,
      programmes,
      hostOrganization: role === 'host'
        ? { ...organisation, id: isNewOrganisation ? null : organisation.profileId || null, isNew: isNewOrganisation }
        : null,
    };
    if (window.LEAP_SUPABASE_CONFIG && window.LEAP_SUPABASE_CONFIG.url && ME && ME.profileId) {
      try {
        if (!(await window.LEAP_SUPABASE.isReady()))
          return toast('Sign in with an active coordinator account before sending Supabase invitations.', 'err');
        invite = await window.LEAP_SUPABASE.inviteStaff(payload);
      } catch (error) {
        console.error('Staff invitation failed:', error);
        return toast(error.message || 'The invitation could not be sent. Check the invitation service configuration.', 'err');
      }
    }
    const hostId = role === 'host'
      ? isNewOrganisation
        ? Math.max(0, ...S.hosts.map((host) => +host.id || 0)) + 1
        : H(+V(form, 'hostOrganization')).id
      : undefined;
    if (role === 'host' && isNewOrganisation) {
      organisation.id = hostId;
      if (invite && invite.organizationId) organisation.profileId = invite.organizationId;
      S.hosts.push(organisation);
    }
    const request = form.dataset.requestId
      ? S.accountRequests.find((item) => item.id === +form.dataset.requestId)
      : null,
      approvedPassword = request && request.pw ? request.pw : '';
    const account = {
      id: Math.max(0, ...S.users.map((user) => +user.id || 0)) + 1,
      name,
      email,
      role,
      status: approvedPassword ? 'active' : 'invited',
      invitedAt: new Date().toISOString(),
      phone,
      jobTitle,
      faculty,
      department,
      staffId: staffId || undefined,
      programmes,
      accessScope,
      hostId,
      profileId: invite && invite.profileId,
      hostOrgProfileId: invite && invite.organizationId,
    };
    if (approvedPassword) account.pw = approvedPassword;
    S.users.push(account);
    if (request) {
      request.status = approvedPassword ? 'approved' : 'invited';
      request.accountId = account.id;
      request.reviewedAt = new Date().toISOString();
    }
    audit('staff_invited', `${role}: ${email}`);
    save();
    closeModal();
    toast(
      approvedPassword
        ? 'Account approved. The contact can now log in with the password they chose.'
        : invite
          ? `Invitation sent to ${email}.`
          : `Demo invitation recorded for ${email}; no email was sent.`,
      'ok',
    );
    render();
  },
  async toguser(el) {
    const user = U(+el.dataset.id);
    if (!user || user.id === ME.id) return toast('You cannot change your own account status.', 'err');
    const status = user.status === 'active' ? 'disabled' : 'active';
    if (user.profileId && window.LEAP_SUPABASE_CONFIG && window.LEAP_SUPABASE_CONFIG.url) {
      try {
        await window.LEAP_SUPABASE.setAccountStatus({ profileId: user.profileId, status });
      } catch (error) {
        console.error('Could not update the Supabase account status:', error);
        return toast(error.message || 'Account status could not be updated in Supabase.', 'err');
      }
    }
    user.status = status;
    audit('user_toggled', user.email);
    save();
    render();
  },
});
pg('admin/settings', 'Rules & Assessment', () => {
  const st = S.settings,
    w = S.weights,
    crit = (k) =>
      `<div class="card"><div class="hd"><h2>${k === 'FORM_D' ? 'Form D criteria (completed by the host)' : 'Self evaluation criteria'}</h2><span class="sub">Active marks must total 100</span></div><form data-submit="savecrit" data-kind="${k}">${tbl(
        ['Criterion', 'Max mark', 'Active'],
        S.criteria[k].map((c) => [
          esc(c.name),
          `<input name="m${c.id}" type="number" min="0" max="100" value="${c.max}" style="width:90px">`,
          `<input type="checkbox" name="a${c.id}" style="width:auto" ${c.active ? 'checked' : ''}>`,
        ]),
      )}<div class="actions"><button class="btn teal">Save criteria</button></div></form></div>`;
  return `<div class="grid g2"><div class="card"><div class="hd"><h2>Eligibility rules</h2></div><form data-submit="saverules"><div class="row"><div><label style="margin-top:0">Minimum semester</label><input name="sem" type="number" value="${st.minSemester}"></div><div><label style="margin-top:0">Minimum credits</label><input name="cr" type="number" value="${st.minCredits}"></div><div><label>Logbook deadline (days)</label><input name="dd" type="number" value="${st.deadlineDays}"></div><div><label>Career Fair deadline</label><input name="cfd" type="datetime-local" value="${esc(st.careerFairDeadline || '')}"></div></div><label style="font-weight:400"><input type="checkbox" name="fees" style="width:auto" ${st.fees ? 'checked' : ''}> Tuition fees must be cleared</label><label style="font-weight:400"><input type="checkbox" name="block" style="width:auto" ${st.block ? 'checked' : ''}> A student with an active placement cannot apply again</label>
<h3 class="mt">Grade boundaries (lowest mark)</h3><div class="row">${['A', 'B', 'C', 'D'].map((g) => `<div><label style="margin-top:0">Grade ${g}</label><input name="g${g}" type="number" value="${S.grades[g]}"></div>`).join('')}</div><div class="actions"><button class="btn teal">Save rules</button></div></form></div>
<div class="card"><div class="hd"><h2>Assessment weights</h2></div><form data-submit="saveweights"><h3 style="margin-top:0">Practical Internship (total 100)</h3><div class="row"><div><label style="margin-top:0">Log Book / Diary %</label><input name="LOGBOOK" type="number" value="${w.LOGBOOK}"></div><div><label style="margin-top:0">Supervisor Assessment Form D %</label><input name="FORM_D" type="number" value="${w.FORM_D}"></div><div><label>Student Self Evaluation %</label><input name="SELF_EVAL" type="number" value="${w.SELF_EVAL}"></div></div><h3 class="mt">Internship Report (total 100)</h3><div class="row"><div><label style="margin-top:0">Internship Report %</label><input name="REPORT" type="number" value="${w.REPORT}"></div><div><label style="margin-top:0">Career Fair %</label><input name="CAREER_FAIR" type="number" value="${w.CAREER_FAIR}"></div></div><div class="actions"><button class="btn teal">Save weights</button></div></form></div></div><div class="grid g2">${crit('FORM_D')}${crit('SELF_EVAL')}</div>`;
});
Object.assign(A, {
  saverules(f) {
    Object.assign(S.settings, {
      minSemester: +V(f, 'sem'),
      minCredits: +V(f, 'cr'),
      deadlineDays: +V(f, 'dd'),
      careerFairDeadline: V(f, 'cfd'),
      fees: f.elements.fees.checked,
      block: f.elements.block.checked,
    });
    const g = { A: +V(f, 'gA'), B: +V(f, 'gB'), C: +V(f, 'gC'), D: +V(f, 'gD') };
    if (!(g.A > g.B && g.B > g.C && g.C > g.D))
      return toast('Grade boundaries must decrease from A to D.', 'err');
    S.grades = g;
    audit('rules_changed');
    save();
    toast('Rules saved. They apply to new applications.', 'ok');
    render();
  },
  saveweights(f) {
    const v = (k) => +V(f, k),
      p = v('LOGBOOK') + v('FORM_D') + v('SELF_EVAL'),
      r = v('REPORT') + v('CAREER_FAIR');
    if (p !== 100 || r !== 100)
      return toast(`Each module must total 100. Practical Internship: ${p}, Internship Report: ${r}.`, 'err');
    ['LOGBOOK', 'FORM_D', 'SELF_EVAL', 'REPORT', 'CAREER_FAIR'].forEach((k) => (S.weights[k] = v(k)));
    audit('weights_changed');
    save();
    toast('Assessment weights saved.', 'ok');
    render();
  },
  savecrit(f) {
    const k = f.dataset.kind,
      cr = S.criteria[k];
    let t = 0;
    cr.forEach((c) => {
      if (f.elements['a' + c.id].checked) t += +f.elements['m' + c.id].value;
    });
    if (t !== 100) return toast(`The active marks add up to ${t}. They must total exactly 100.`, 'err');
    cr.forEach((c) => {
      c.max = +f.elements['m' + c.id].value;
      c.active = f.elements['a' + c.id].checked;
    });
    audit('criteria_changed', k);
    save();
    toast('Criteria saved.', 'ok');
    render();
  },
});
pg(
  'admin/audit',
  'Audit Log',
  () =>
    `<div class="card">${tbl(
      ['When', 'User', 'Action', 'Details'],
      S.audit
        .slice(0, 100)
        .map((a) => [
          fmtDT(a.at),
          a.uid ? esc(U(a.uid).name) : 'System',
          esc(a.act.replace(/_/g, ' ')),
          esc(a.det),
        ]),
      'No activity yet.',
    )}</div>`,
);
/* ================= start ================= */
function bootApp() {
  load();
  startSplashScreen();
  handleOAuthReturn();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootApp);
else bootApp();
window.addEventListener('online', () => {
  if (!NET) A.net();
});
