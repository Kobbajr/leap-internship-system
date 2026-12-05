/**
 * live-data.js
 * Mirrors internship applications and placements between the local store and
 * Supabase for signed-in live accounts. Demo accounts keep using localStorage only.
 */
(function () {
  const liveOn = () => !!(ME && ME.live && ME.profileId && window.LEAP_SUPABASE);
  const api = () => window.LEAP_SUPABASE;
  const links = () =>
    (S.liveLinks = Object.assign(
      { apps: {}, placements: {}, users: {}, hosts: {} },
      S.liveLinks,
    ));
  const nextId = (kind, list) => {
    const max = list.reduce((m, item) => Math.max(m, +item.id || 0), 0);
    S.seq = S.seq || {};
    S.seq[kind] = Math.max(S.seq[kind] || 0, max) + 1;
    return S.seq[kind];
  };

  function ensureHost(org) {
    if (!org || !org.id) return null;
    let host = S.hosts.find((item) => item.profileId === org.id);
    if (!host) {
      host = {
        id: nextId('h', S.hosts),
        profileId: org.id,
        live: true,
        name: 'Host organisation',
        sector: 'Not specified',
        contact: '',
        email: '',
        phone: '',
        address: '',
        status: 'active',
      };
      S.hosts.push(host);
    }
    if (org.name) host.name = org.name;
    if (org.sector) host.sector = org.sector;
    if (org.email) host.email = org.email;
    if (org.phone) host.phone = org.phone;
    if (org.address) host.address = org.address;
    host.status = org.status === 'disabled' ? 'disabled' : 'active';
    return host;
  }

  function ensureUser(profile) {
    if (!profile || !profile.id) return null;
    const map = links().users;
    let user = ME && profile.id === ME.profileId ? ME : null;
    if (!user) user = S.users.find((item) => item.profileId === profile.id && item.live);
    if (!user && map[profile.id]) user = S.users.find((item) => item.id === map[profile.id]);
    if (!user) {
      user = { id: nextId('u', S.users), pw: null, profileId: profile.id, live: true };
      S.users.push(user);
    }
    map[profile.id] = user.id;
    const role = LIVE_ROLE[profile.role] || user.role || profile.role;
    Object.assign(user, {
      name: profile.display_name || user.name || 'LEAP user',
      email: profile.email || user.email || '',
      role,
      status: profile.status || user.status || 'active',
    });
    if (role === 'student')
      Object.assign(user, {
        no: profile.student_number ?? user.no,
        prog: profile.programme ?? user.prog,
        semester: profile.semester ?? user.semester,
        credits: profile.credits_earned ?? user.credits,
        fees: profile.fees_cleared ?? user.fees,
        internshipType: profile.internship_type ?? user.internshipType,
        gradeEligible: profile.grade_eligible ?? user.gradeEligible,
        academicIssues: profile.academic_issues ?? user.academicIssues,
      });
    if (role === 'host' && profile.host_org_id) {
      const org = ensureHost({ id: profile.host_org_id });
      if (org) user.hostId = org.id;
    }
    return user;
  }

  function ensureApp(row, profiles, orgs) {
    const map = links().apps;
    let app =
      (map[row.id] && S.apps.find((item) => item.id === map[row.id])) ||
      S.apps.find((item) => item.serverId === row.id);
    if (!app) {
      app = { id: nextId('a', S.apps), serverId: row.id, live: true, documentFiles: {} };
      S.apps.push(app);
    }
    map[row.id] = app.id;
    const student =
      ME && row.student_id === ME.profileId
        ? ME
        : ensureUser(profiles[row.student_id] || { id: row.student_id });
    const snapshot = row.eligibility_snapshot || {},
      org = row.preferred_host_id ? ensureHost(orgs[row.preferred_host_id] || { id: row.preferred_host_id }) : null;
    Object.assign(app, {
      studentId: student.id,
      at: row.created_at,
      status: row.status,
      sector: row.preferred_sector || '',
      prefHost: org ? org.id : null,
      note: row.statement || '',
      elig: snapshot.elig || 'eligible',
      reasons: Array.isArray(snapshot.reasons) ? snapshot.reasons : [],
      docs: (row.supporting_files || []).map((file) => (file && file.name ? file.name : String(file))),
      comments: row.coordinator_response || '',
    });
    if (snapshot.verified) app.verified = snapshot.verified;
    return app;
  }

  function ensurePlacement(row, profiles, orgs) {
    const map = links().placements;
    let placement =
      (map[row.id] && S.placements.find((item) => item.id === map[row.id])) ||
      S.placements.find((item) => item.serverId === row.id);
    if (!placement) {
      placement = {
        id: nextId('p', S.placements),
        serverId: row.id,
        live: true,
        code: 'LTR' + code16().slice(0, 13),
      };
      S.placements.push(placement);
    }
    map[row.id] = placement.id;
    let app =
      (links().apps[row.application_id] &&
        S.apps.find((item) => item.id === links().apps[row.application_id])) ||
      S.apps.find((item) => item.serverId === row.application_id);
    if (!app) {
      const student =
        ME && row.student_id === ME.profileId
          ? ME
          : ensureUser(profiles[row.student_id] || { id: row.student_id });
      app = {
        id: nextId('a', S.apps),
        serverId: row.application_id,
        live: true,
        studentId: student.id,
        at: row.created_at,
        status: 'approved',
        elig: 'eligible',
        reasons: [],
        docs: [],
        comments: '',
        note: '',
        sector: '',
        prefHost: null,
        documentFiles: {},
      };
      S.apps.push(app);
    }
    links().apps[row.application_id] = app.id;
    const host = ensureHost(orgs[row.host_id] || { id: row.host_id }),
      sup = row.supervisor_id ? ensureUser(profiles[row.supervisor_id] || { id: row.supervisor_id }) : null,
      lecturer = row.lecturer_id ? ensureUser(profiles[row.lecturer_id] || { id: row.lecturer_id }) : null;
    Object.assign(placement, {
      appId: app.id,
      hostId: host.id,
      supId: sup ? sup.id : null,
      lecturerId: lecturer ? lecturer.id : null,
      start: row.start_date,
      end: row.end_date,
      status: row.status,
      reason: row.host_response || '',
    });
    return placement;
  }

  const byId = (rows) => (rows || []).reduce((map, row) => ((map[row.id] = row), map), {});

  async function refresh() {
    if (!liveOn()) return false;
    const client = api();
    const [apps, placements, orgs, profiles] = await Promise.all([
      client.listApplications().catch(() => []),
      client.listPlacements().catch(() => []),
      client.listHostOrganizations().catch(() => []),
      client.listProfiles().catch(() => []),
    ]);
    const signature = JSON.stringify([apps, placements]);
    if (signature === S.liveSignature) return false;
    const orgMap = byId(orgs),
      profileMap = byId(profiles);
    Object.values(orgMap).forEach(ensureHost);
    Object.values(profileMap).forEach(ensureUser);
    (apps || []).forEach((row) => ensureApp(row, profileMap, orgMap));
    (placements || []).forEach((row) => ensurePlacement(row, profileMap, orgMap));
    S.liveSignature = signature;
    save();
    return true;
  }

  let lastRefresh = 0,
    refreshing = false;
  async function maybeRefresh() {
    if (!liveOn() || refreshing) return;
    const now = Date.now();
    if (now - lastRefresh < 1500) return;
    lastRefresh = now;
    refreshing = true;
    try {
      if (await refresh()) render();
    } catch (error) {
      console.warn('Live data refresh failed:', error);
    } finally {
      refreshing = false;
    }
  }

  async function submitApplication(rec) {
    const client = api(),
      host = rec.prefHost ? H(rec.prefHost) : null,
      body = {
        status: 'submitted',
        preferred_sector: rec.sector || null,
        preferred_host_id: (host && host.profileId) || null,
        statement: rec.note,
        supporting_files: (rec.docs || []).map((name) => ({ name })),
        eligibility_snapshot: { elig: rec.elig, reasons: rec.reasons || [] },
      };
    if (rec.serverId) {
      const rows = await client.updateApplication(rec.serverId, {
        ...body,
        coordinator_response: null,
      });
      return rows && rows[0];
    }
    const rows = await client.submitApplication({ ...body, student_id: ME.profileId });
    return rows && rows[0];
  }

  function decideApplication({ serverId, status, comments, snapshot }) {
    return api().updateApplication(serverId, {
      status,
      coordinator_response: comments || null,
      eligibility_snapshot: snapshot,
    });
  }

  async function createPlacement({ app, host, start, end }) {
    const student = U(app.studentId);
    const rows = await api().createPlacement({
      application_id: app.serverId,
      student_id: student.profileId,
      host_id: host.profileId,
      status: 'requested',
      start_date: start,
      end_date: end,
    });
    return rows && rows[0];
  }

  async function updatePlacement(serverId, patch) {
    const rows = await api().updatePlacement(serverId, patch);
    return rows && rows[0];
  }

  function respondPlacement({ serverId, status, response }) {
    return api().respondToPlacement({ placementId: serverId, status, response });
  }

  window.LEAP_LIVE = Object.freeze({
    isLive: liveOn,
    refresh,
    maybeRefresh,
    submitApplication,
    decideApplication,
    createPlacement,
    updatePlacement,
    respondPlacement,
  });
})();
