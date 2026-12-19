/* Messaging, location sharing and local report-file storage for the existing demo app. */
const diaryDateChange = (el) => {
  if (el.value) go('/student/logbook?date=' + encodeURIComponent(el.value));
};
A.diaryDate = diaryDateChange;

const assignedStudents = () =>
  plRows().filter((r) => r.p.supId === ME.id || (ME.role === 'host' && r.p.hostId === ME.hostId));
function messageRecipients() {
  const active = S.users.filter((u) => u.status === 'active' && u.id !== ME.id);
  if (ME.role === 'student') {
    const placement = placementOf(ME.id);
    return active.filter((u) => u.role === 'admin' || (placement && u.id === placement.supId));
  }
  if (ME.role === 'admin')
    return active.filter((u) => ['admin', 'supervisor', 'student'].includes(u.role));
  if (ME.role === 'supervisor')
    return active.filter(
      (u) =>
        u.role === 'admin' ||
        u.role === 'supervisor' ||
        (u.role === 'student' && assignedStudents().some((r) => r.s.id === u.id)),
    );
  if (ME.role === 'host')
    return active.filter(
      (u) =>
        u.role === 'admin' ||
        (u.role === 'student' && assignedStudents().some((r) => r.s.id === u.id)),
    );
  if (ME.role === 'lecturer')
    return active.filter((u) => ['admin', 'supervisor', 'lecturer'].includes(u.role));
  return [];
}
function canMessage(recipientId) {
  return messageRecipients().some((u) => u.id === +recipientId);
}
const remoteMessageThreads = new Map(),
  remoteMessageLoads = new Set();
function messageBodyHtml(body) {
  return esc(body).replace(
    /https:\/\/www\.openstreetmap\.org\/[^\s<]+/g,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`,
  );
}
function messageSharedLocation(body) {
  const match = String(body || '').match(
    /Location when sent: (-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)(?: \(±(\d+) m)?/,
  );
  if (!match) return null;
  const lat = Number(match[1]),
    lng = Number(match[2]);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  )
    return null;
  return { lat, lng, accuracy: match[3] ? Number(match[3]) : null };
}
function messageBubble(m, current) {
  const shared = messageSharedLocation(m.body);
  return `<article class="message-bubble ${m.from === ME.id ? 'sent' : 'received'}"><p>${messageBodyHtml(m.body)}</p>${
    shared
      ? `<figure class="message-location"><iframe class="message-location-map" title="Map of the supervisor location when this report was sent" loading="lazy" referrerpolicy="no-referrer" src="${locationMapUrl(shared, true)}"></iframe><figcaption class="sm muted">Supervisor location when this report was sent · <a href="${locationMapUrl(shared)}" target="_blank" rel="noopener noreferrer">Open map</a></figcaption></figure>`
      : ''
  }<span>${fmtDT(m.at)} · ${m.from === ME.id ? 'You' : esc(current.name)}</span></article>`;
}
function messagesPage() {
  const recipients = messageRecipients(),
    selected = canMessage(R.q.with) ? +R.q.with : recipients[0] && recipients[0].id,
    current = selected ? U(selected) : null,
    sender = U(ME.id),
    remoteKey = current && sender.profileId && current.profileId
      ? `${sender.profileId}:${current.profileId}`
      : '',
    thread = current
      ? S.messages
          .filter(
            (m) =>
              (m.from === ME.id && m.to === current.id) ||
              (m.from === current.id && m.to === ME.id),
          )
          .concat(remoteMessageThreads.get(remoteKey) || [])
          .sort((a, b) => new Date(a.at) - new Date(b.at))
      : [];
  if (
    current &&
    remoteKey &&
    window.LEAP_SUPABASE &&
    !remoteMessageLoads.has(remoteKey)
  ) {
    remoteMessageLoads.add(remoteKey);
    window.LEAP_SUPABASE.listMessages(sender.profileId, current.profileId).then((rows) => {
      remoteMessageThreads.set(
        remoteKey,
        rows.map((row) => ({
          id: `supabase-${row.id}`,
          from: row.sender_id === sender.profileId ? ME.id : current.id,
          to: row.sender_id === sender.profileId ? current.id : ME.id,
          body: row.body,
          at: row.created_at,
        })),
      );
      render();
    }).catch((error) => {
      remoteMessageLoads.delete(remoteKey);
      console.error('Could not load Supabase messages:', error);
      toast('Messages could not be loaded from Supabase. Check your connection and account permissions.', 'err');
    });
  }
  return `<div class="grid g32"><div class="card"><div class="hd"><div><h2>Messages</h2><span class="sub">${ME.role === 'student' ? 'You can message only your assigned supervisor and the LEAP Coordinator.' : 'Only permitted internship contacts are available.'}</span></div></div>${recipients.length ? `<label for="message-recipient">Recipient</label><select id="message-recipient" data-change="messageRecipient">${recipients
    .map(
      (u) =>
        `<option value="${u.id}" ${selected === u.id ? 'selected' : ''}>${esc(u.name)} · ${esc(ROLES[u.role])}</option>`,
    )
    .join('')}</select><div class="message-thread" aria-live="polite">${thread.length ? thread
    .map((m) => messageBubble(m, current))
    .join('') : empty('No messages in this conversation yet.', 'mail')}</div><form data-submit="sendMessage" data-to="${selected}"><label for="message-body">Write a message</label><textarea id="message-body" name="body" minlength="1" maxlength="2000" required></textarea><div class="actions"><button class="btn teal">Send message</button></div></form>` : empty('No eligible recipients are available for your account yet.', 'users')}</div>
<div class="card"><div class="hd"><h2>Privacy</h2></div><p class="sm muted">${ME.role === 'student' ? 'Student-to-student messaging is disabled. Your available recipients are limited to your assigned supervisor and coordinator.' : 'Recipient lists are scoped to your role and assigned internship relationships. Direct student-to-student messages are never allowed.'}</p></div></div>`;
}
pg('student/messages', 'Messages', messagesPage);
pg('admin/messages', 'Messages', messagesPage);
pg('supervisor/messages', 'Messages', messagesPage);
pg('host/messages', 'Messages', messagesPage);
pg('lecturer/messages', 'Messages', messagesPage);
A.messageRecipient = (el) => go('/' + ME.role + '/messages?with=' + encodeURIComponent(el.value));
A.sendMessage = async (form) => {
  const to = +form.dataset.to,
    body = V(form, 'body');
  if (!canMessage(to)) return toast('This recipient is not available for your role.', 'err');
  if (!body) return toast('Write a message before sending.', 'err');
  const sender = U(ME.id),
    recipient = U(to);
  const remoteKey = `${sender.profileId}:${recipient.profileId}`;
  if (window.LEAP_SUPABASE && sender.profileId && recipient.profileId) {
    try {
      const saved = await window.LEAP_SUPABASE.sendMessage({
        senderId: sender.profileId,
        recipientId: recipient.profileId,
        body,
      });
      const row = Array.isArray(saved) ? saved[0] : saved;
      if (row) {
        const remote = remoteMessageThreads.get(remoteKey) || [];
        remote.push({
          id: `supabase-${row.id}`,
          from: ME.id,
          to,
          body: row.body,
          at: row.created_at,
        });
        remoteMessageThreads.set(remoteKey, remote);
        remoteMessageLoads.add(remoteKey);
      }
    } catch (error) {
      console.error('Supabase message delivery failed:', error);
      return toast('Message could not be sent to Supabase. Check your connection and account permissions.', 'err');
    }
  }
  if (!(window.LEAP_SUPABASE && sender.profileId && recipient.profileId))
    S.messages.push({ id: nid('message'), from: ME.id, to, body, at: new Date().toISOString() });
  save();
  render();
  toast('Message sent.', 'ok');
};

const LOCATION_ACCURACY_LIMIT = 100;
const remoteLocationLoads = new Set();
function locationTypeLabel(entry) {
  if (entry.recordType === 'supervisor_visit') return 'Supervisor site visit';
  if (entry.recordType === 'diary') return 'Daily diary';
  return 'Student internship check-in';
}
function locationMapUrl(entry, embed = false) {
  const lat = Number(entry.lat),
    lng = Number(entry.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
  if (!embed)
    return `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=16/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`;
  const delta = Math.max(0.005, Math.min(0.04, (Number(entry.accuracy) || 500) / 111000)),
    bounds = [lng - delta, lat - delta, lng + delta, lat + delta].map((value) => value.toFixed(6));
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bounds.join('%2C')}&layer=mapnik&marker=${encodeURIComponent(lat)},${encodeURIComponent(lng)}`;
}
function captureGpsOnce(statusElement) {
  if (!navigator.geolocation)
    return Promise.resolve({ error: 'Location is unavailable in this browser.' });
  if (statusElement) statusElement.textContent = 'Requesting browser permission and a one-time GPS reading…';
  return new Promise((resolve) => {
    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = position && position.coords;
          if (
            !coords ||
            !Number.isFinite(coords.latitude) ||
            !Number.isFinite(coords.longitude) ||
            coords.latitude < -90 ||
            coords.latitude > 90 ||
            coords.longitude < -180 ||
            coords.longitude > 180
          )
            return resolve({ error: 'The browser returned invalid location data. No location was recorded.' });
          const accuracy =
            Number.isFinite(coords.accuracy) && coords.accuracy >= 0 ? coords.accuracy : null;
          resolve({
            position: {
              coords: { latitude: coords.latitude, longitude: coords.longitude, accuracy },
              timestamp: position.timestamp,
            },
          });
        },
        (error) => {
          const messages = {
            1: 'Location permission was denied. You can allow it in browser settings and try again.',
            2: 'Your position is unavailable right now. Check device location services and try again.',
            3: 'The location request timed out. Try again when GPS reception is better.',
          };
          resolve({ error: messages[error.code] || 'Unable to retrieve your current location.' });
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    } catch {
      resolve({ error: 'The location request could not start. Check browser permission and device settings.' });
    }
  });
}
function locationClientId() {
  return window.crypto && typeof window.crypto.randomUUID === 'function'
    ? window.crypto.randomUUID()
    : `leap-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function accurateLocation(entry) {
  return (
    entry.accuracy !== null &&
    entry.accuracy !== undefined &&
    Number.isFinite(Number(entry.accuracy)) &&
    Number(entry.accuracy) >= 0 &&
    Number(entry.accuracy) <= LOCATION_ACCURACY_LIMIT
  );
}
function addLocationToState(record) {
  if (!S.locations.some((entry) => entry.id === record.id)) S.locations.push(record);
}
function localPlacementForLocation(record) {
  return S.placements.find((placement) => String(placement.id) === String(record.placementId));
}
async function saveRemoteLocation(record) {
  const person = U(record.userId),
    student = U(record.studentId),
    placement = localPlacementForLocation(record);
  if (!person || !person.profileId || !student || !student.profileId)
    throw new Error('The signed-in profile or assigned student has no Supabase profile mapping.');
  const candidates = await window.LEAP_SUPABASE.resolvePlacementForLocation({
      studentProfileId: student.profileId,
    }),
    host = placement && H(placement.hostId),
    matching = (candidates || []).filter(
      (candidate) =>
        (!placement || !placement.remoteId || candidate.id === placement.remoteId) &&
        (record.recordType !== 'supervisor_visit' || candidate.supervisor_id === person.profileId) &&
        (!host || !host.profileId || candidate.host_id === host.profileId),
    );
  const remotePlacement = matching.length === 1 ? matching[0] : null;
  if (matching.length > 1)
    throw new Error('More than one Supabase placement matches; link the local placement to its Supabase record.');
  if (!remotePlacement || !remotePlacement.id)
    throw new Error('No matching active Supabase placement is available for this check-in.');
  if (record.recordType === 'supervisor_visit' && remotePlacement.supervisor_id !== person.profileId)
    throw new Error('The signed-in supervisor is not assigned to the matching Supabase placement.');
  let diaryEntryId = record.diaryEntryId || null;
  if (
    record.recordType === 'diary' &&
    !diaryEntryId &&
    record.diaryDate &&
    typeof window.LEAP_SUPABASE.resolveDiaryEntryForLocation === 'function'
  ) {
    const diaryRows = await window.LEAP_SUPABASE.resolveDiaryEntryForLocation({
      placementId: remotePlacement.id,
      studentProfileId: student.profileId,
      activityDate: record.diaryDate,
      activityText: record.diaryActivity,
    });
    if (diaryRows && diaryRows.length === 1) diaryEntryId = diaryRows[0].id;
  }
  const rows = await window.LEAP_SUPABASE.saveLocation({
    profileId: person.profileId,
    latitude: Number(record.lat),
    longitude: Number(record.lng),
    accuracy: record.accuracy,
    clientRecordId: record.clientRecordId,
    recordType: record.recordType,
    placementId: remotePlacement.id,
    studentId: student.profileId,
    diaryEntryId,
    relatedRecordId: record.relatedRecordId || null,
    hostOrganizationId: remotePlacement.host_id,
    supervisorId: remotePlacement.supervisor_id || null,
    visitNotes: record.visitNotes || null,
    confirmed: !!record.confirmed,
    capturedAt: record.at,
  });
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (row && row.id) record.remoteId = row.id;
  record.remotePlacementId = remotePlacement.id;
  record.remoteHostId = remotePlacement.host_id;
  record.sync = false;
  record.syncError = '';
  record.verified = accurateLocation(record);
  record.captureStatus = record.verified ? 'captured' : 'low_accuracy';
  save();
}
async function persistLocationRecord(record) {
  record.clientRecordId = record.clientRecordId || locationClientId();
  record.sync = false;
  record.verified = false;
  record.captureStatus = record.demo ? 'demo' : accurateLocation(record) ? 'captured' : 'low_accuracy';
  addLocationToState(record);
  save();
  const person = U(record.userId),
    liveSupabase =
      window.LEAP_SUPABASE_CONFIG &&
      window.LEAP_SUPABASE_CONFIG.url &&
      window.LEAP_SUPABASE &&
      person &&
      person.profileId;
  if (!record.demo && liveSupabase) {
    if (!NET) {
      record.sync = true;
      record.captureStatus = 'pending_sync';
      save();
      return 'pending';
    }
    try {
      await saveRemoteLocation(record);
      return record.verified ? 'saved' : 'low_accuracy';
    } catch (error) {
      record.sync = true;
      record.verified = false;
      record.captureStatus = 'pending_sync';
      record.syncError = error.message;
      save();
      console.error('Supabase location save failed:', error);
      return 'pending';
    }
  }
  return record.demo ? 'demo' : 'local';
}
function createLocationRecord({
  position,
  placement,
  recordType,
  relatedRecordId,
  diaryDate,
  diaryActivity,
  visitNotes,
  confirmed,
}) {
  const coords = position.coords,
    studentId = recordType === 'supervisor_visit' ? appOfPl(placement).studentId : ME.id;
  return {
    id: nid('location'),
    clientRecordId: locationClientId(),
    userId: ME.id,
    studentId,
    supervisorId: recordType === 'supervisor_visit' ? ME.id : placement.supId || null,
    hostId: placement.hostId,
    placementId: placement.id,
    recordType,
    relatedRecordId: relatedRecordId == null ? null : String(relatedRecordId),
    diaryDate: diaryDate || null,
    diaryActivity: diaryActivity || null,
    visitNotes: visitNotes || '',
    confirmed: !!confirmed,
    lat: Number(coords.latitude).toFixed(6),
    lng: Number(coords.longitude).toFixed(6),
    accuracy:
      coords.accuracy !== null &&
      coords.accuracy !== undefined &&
      Number.isFinite(Number(coords.accuracy))
        ? Number(coords.accuracy)
        : null,
    demo: false,
    at: position.timestamp ? new Date(position.timestamp).toISOString() : new Date().toISOString(),
    sync: false,
    verified: false,
  };
}
function localUserForProfile(profileId) {
  const user = S.users.find((item) => item.profileId === profileId);
  return user ? user.id : null;
}
function localPlacementForRemote(row, studentId, hostId) {
  return S.placements.find((placement) => {
    const app = appOfPl(placement),
      host = H(placement.hostId);
    return (
      app &&
      app.studentId === studentId &&
      (!hostId || !host.profileId || host.profileId === hostId) &&
      (!placement.remoteId || placement.remoteId === row.placement_id)
    );
  });
}
function locationFromRemote(row) {
  const userId = localUserForProfile(row.profile_id),
    studentId = localUserForProfile(row.student_id),
    supervisorId = localUserForProfile(row.supervisor_id),
    host = S.hosts.find((item) => item.profileId === row.host_organization_id),
    placement = localPlacementForRemote(row, studentId, row.host_organization_id);
  if (!userId) return null;
  const accuracy = row.accuracy == null ? null : Number(row.accuracy);
  return {
    id: `supabase-${row.id}`,
    clientRecordId: row.client_record_id,
    remoteId: row.id,
    remotePlacementId: row.placement_id,
    userId,
    studentId,
    supervisorId,
    hostId: host ? host.id : null,
    remoteHostId: row.host_organization_id || null,
    placementId: placement ? placement.id : row.placement_id,
    recordType: row.record_type || 'student_checkin',
    relatedRecordId: row.related_record_id || row.diary_entry_id || null,
    visitNotes: row.visit_notes || '',
    confirmed: !!row.confirmed,
    lat: Number(row.latitude).toFixed(6),
    lng: Number(row.longitude).toFixed(6),
    accuracy,
    demo: !!row.demo,
    at: row.captured_at,
    sync: false,
    verified: !row.demo && accuracy !== null && accuracy <= LOCATION_ACCURACY_LIMIT,
    captureStatus: row.demo
      ? 'demo'
      : accuracy !== null && accuracy <= LOCATION_ACCURACY_LIMIT
        ? 'captured'
        : 'low_accuracy',
  };
}
function loadRemoteLocations() {
  const me = U(ME.id);
  if (
    !window.LEAP_SUPABASE_CONFIG ||
    !window.LEAP_SUPABASE_CONFIG.url ||
    !window.LEAP_SUPABASE ||
    !me.profileId ||
    remoteLocationLoads.has(me.profileId)
  )
    return;
  remoteLocationLoads.add(me.profileId);
  window.LEAP_SUPABASE.listLocations().then((rows) => {
    (rows || []).forEach((row) => {
      const location = locationFromRemote(row);
      if (
        location &&
        !S.locations.some(
          (entry) =>
            entry.id === location.id ||
            (location.clientRecordId && entry.clientRecordId === location.clientRecordId),
        )
      )
        S.locations.push(location);
    });
    save();
    render();
  }).catch((error) => {
    remoteLocationLoads.delete(me.profileId);
    console.error('Could not load Supabase locations:', error);
    toast('Locations could not be loaded from Supabase. Check your connection and account permissions.', 'err');
  });
}
function coordinatorCanManageLocation(entry) {
  if (!entry.placementId) return false;
  const placement = localPlacementForLocation(entry),
    student = U(entry.studentId || (placement && appOfPl(placement).studentId));
  if (!student) return false;
  const scope = Array.isArray(ME.accessScope) ? ME.accessScope : [];
  return !scope.length || scope.includes(student.prog);
}
function visibleLocations() {
  return S.locations.filter((entry) => {
    if (ME.role === 'admin')
      return coordinatorCanManageLocation(entry);
    if (ME.role === 'student')
      return entry.studentId === ME.id || (entry.userId === ME.id && !entry.studentId);
    if (ME.role === 'supervisor') {
      if (entry.userId === ME.id) return true;
      return entry.studentId != null && assignedStudents().some((r) => r.s.id === entry.studentId);
    }
    return false;
  }).sort((a, b) => new Date(b.at) - new Date(a.at));
}
function locationStatusLabel(entry) {
  if (entry.demo || entry.captureStatus === 'demo') return 'Demo point · not verified';
  if (entry.sync || entry.captureStatus === 'pending_sync') return 'Captured · awaiting secure sync';
  if (entry.captureStatus === 'low_accuracy') return 'Low accuracy · not verified';
  return entry.verified ? 'GPS captured · synced' : 'GPS captured · local demo';
}
function personName(id, fallback = 'Account') {
  const person = id == null ? null : U(id);
  return person ? person.name : fallback;
}
function locationHostFilterId(entry) {
  const placement = localPlacementForLocation(entry);
  return entry.remoteHostId || entry.hostId || (placement && placement.hostId) || '';
}
function coordinatorLocationPage(entries) {
  const student = R.q.student || '',
    supervisor = R.q.supervisor || '',
    host = R.q.host || '',
    from = R.q.from || '',
    to = R.q.to || '',
    filtered = entries.filter((entry) => {
      const placement = localPlacementForLocation(entry),
        hostId = locationHostFilterId(entry),
        studentId = entry.studentId || (placement && appOfPl(placement).studentId);
      return (
        (!student || String(studentId) === student) &&
        (!supervisor || String(entry.supervisorId || (placement && placement.supId) || '') === supervisor) &&
        (!host || String(hostId || '') === host) &&
        (!from || String(entry.at).slice(0, 10) >= from) &&
        (!to || String(entry.at).slice(0, 10) <= to)
      );
    }),
    selected = filtered.find((entry) => locationMapUrl(entry, true)),
    studentOptions = Array.from(new Set(entries.map((entry) => entry.studentId).filter(Boolean))),
    supervisorOptions = Array.from(new Set(entries.map((entry) => entry.supervisorId).filter(Boolean))),
    hostOptions = Array.from(
      new Map(
        entries
          .map((entry) => {
            const id = locationHostFilterId(entry);
            return id
              ? [
                  String(id),
                  entry.hostId && H(entry.hostId)
                    ? H(entry.hostId).name
                    : `Host organisation (${String(id).slice(0, 8)})`,
                ]
              : null;
          })
          .filter(Boolean),
      ),
    ),
    selectOptions = (values, chosen, label) =>
      `<option value="">All ${label}</option>${values.map((id) => `<option value="${id}" ${String(chosen) === String(id) ? 'selected' : ''}>${esc(personName(id, label))}</option>`).join('')}`,
    rows = filtered.map((entry) => {
      const placement = localPlacementForLocation(entry),
        studentId = entry.studentId || (placement && appOfPl(placement).studentId),
        hostId = entry.hostId || (placement && placement.hostId),
        hostName = hostId && H(hostId)
          ? H(hostId).name
          : entry.remoteHostId
            ? `Host organisation (${String(entry.remoteHostId).slice(0, 8)})`
            : 'Assigned placement',
        map = locationMapUrl(entry);
      return [
        `<b>${esc(personName(entry.userId))}</b><div class="sm muted">${esc(locationTypeLabel(entry))}</div>`,
        esc(personName(studentId)),
        esc(personName(entry.supervisorId, entry.recordType === 'supervisor_visit' ? 'Supervisor' : '—')),
        esc(hostName),
        `${fmtDT(entry.at)}<div class="sm muted">${entry.accuracy == null ? 'Accuracy unavailable' : `±${Math.round(entry.accuracy)} m`} · ${esc(locationStatusLabel(entry))}</div>`,
        `${esc(entry.lat)}, ${esc(entry.lng)}`,
        map ? `<a class="btn sm ghost" href="${map}" target="_blank" rel="noopener noreferrer">Open map</a>` : '—',
      ];
    });
  return `  <div class="card"><div class="hd"><div><h2>Internship location history</h2><span class="sub">Only check-ins and confirmed visits within your authorised programme scope are shown.</span></div></div><form class="location-filters" data-submit="filterLocations"><div><label>Student</label><select name="student">${selectOptions(studentOptions, student, 'students')}</select></div><div><label>Supervisor</label><select name="supervisor">${selectOptions(supervisorOptions, supervisor, 'supervisors')}</select></div><div><label>Host organisation</label><select name="host"><option value="">All host organisations</option>${hostOptions.map(([id, label]) => `<option value="${esc(id)}" ${String(host) === String(id) ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></div><div><label>From</label><input type="date" name="from" value="${esc(from)}"></div><div><label>To</label><input type="date" name="to" value="${esc(to)}"></div><div class="actions"><button class="btn teal">Apply filters</button><a class="btn ghost" href="#/admin/location">Clear</a></div></form><p class="sm muted">${filtered.length} location record${filtered.length === 1 ? '' : 's'} · Map provided by OpenStreetMap when loaded.</p>${selected ? `<div class="location-map-wrap"><iframe class="location-map" title="Map of selected internship location" loading="lazy" referrerpolicy="no-referrer" src="${locationMapUrl(selected, true)}"></iframe></div>` : `<div class="location-map-empty">${empty('No mapped locations match these filters.', 'trend')}</div>`}<div class="tw mt">${tbl(['Checked in by', 'Student', 'Supervisor', 'Host organisation', 'Date / accuracy / status', 'Coordinates', 'Map'], rows, 'No authorised location history yet.')}</div></div>`;
}
function locationPage() {
  loadRemoteLocations();
  const entries = visibleLocations();
  if (ME.role === 'admin') return coordinatorLocationPage(entries);
  if (ME.role === 'student') {
    const placement = placementOf(ME.id),
      rows = entries.map((entry) => {
        const map = locationMapUrl(entry);
        return `<article class="location-entry"><div><b>${esc(locationTypeLabel(entry))}</b> <span class="badge b-info">${esc(locationStatusLabel(entry))}</span><div class="sm muted">${fmtDT(entry.at)}${entry.accuracy == null ? '' : ` · ±${Math.round(entry.accuracy)} m`}</div><div class="sm location-coords">${esc(entry.lat)}, ${esc(entry.lng)}</div></div>${map ? `<a class="btn sm ghost" href="${map}" target="_blank" rel="noopener noreferrer">Open map</a>` : ''}</article>`;
      });
    return `<div class="grid g32"><div class="card"><div class="hd"><div><h2>Internship check-in</h2><span class="sub">GPS is requested only when you choose to check in or submit a diary entry.</span></div></div><p class="sm muted">Your browser will ask permission for a one-time location reading. Denying permission or unavailable GPS will not prevent diary entries. Browser GPS requires your permission and is not collected in the background.</p><div class="actions"><button class="btn teal" data-a="studentLocationCheckin" ${placement ? '' : 'disabled'}>Record internship check-in</button><button class="btn ghost" data-a="saveDemoLocation" ${placement ? '' : 'disabled'}>Use Freetown demo point</button></div><div id="location-status" class="sm muted" role="status"></div><div class="mt">${rows.length ? rows.join('') : empty('No internship location records to show.', 'trend')}</div></div><div class="card"><div class="hd"><h2>Location privacy</h2></div><p class="sm muted">You can see your own internship check-ins, diary-linked location records and site visits assigned to you. Other students’ locations are not visible.</p><p class="sm muted">The Freetown demo point is sample data, not your current position and never verified.</p></div></div>`;
  }
  if (ME.role === 'supervisor') {
    const rows = entries.map((entry) => {
      const map = locationMapUrl(entry);
      return `<article class="location-entry"><div><b>${esc(locationTypeLabel(entry))}</b> · ${esc(personName(entry.studentId, personName(entry.userId)))}<div class="sm muted">${fmtDT(entry.at)}${entry.accuracy == null ? '' : ` · ±${Math.round(entry.accuracy)} m`} · ${esc(locationStatusLabel(entry))}</div></div>${map ? `<a class="btn sm ghost" href="${map}" target="_blank" rel="noopener noreferrer">Open map</a>` : ''}</article>`;
    });
    return `<div class="card"><div class="hd"><div><h2>Assigned internship locations</h2><span class="sub">Send a visit report from the assigned student’s Site visits tab to share your location with the coordinator.</span></div></div><p class="sm muted">GPS capture is available only as an explicit visit report action. No background tracking is performed.</p>${rows.length ? rows.join('') : empty('No assigned location records yet.', 'trend')}</div>`;
  }
  return `<div class="card">${empty('Location history is available only to students, their assigned supervisors, and coordinators with authorised placements.', 'shield')}</div>`;
}
['student', 'admin', 'supervisor', 'host', 'lecturer'].forEach((role) =>
  pg(`${role}/location`, 'Location Check-in', locationPage),
);
async function captureAndStoreStudentCheckin(demo) {
  const placement = placementOf(ME.id),
    status = document.getElementById('location-status');
  if (!placement) return toast('An active internship placement is required for a check-in.', 'err');
  if (demo) {
    const record = {
      id: nid('location'),
      clientRecordId: locationClientId(),
      userId: ME.id,
      studentId: ME.id,
      supervisorId: placement.supId || null,
      hostId: placement.hostId,
      placementId: placement.id,
      recordType: 'student_checkin',
      lat: '8.484000',
      lng: '-13.234000',
      accuracy: null,
      demo: true,
      confirmed: true,
      at: new Date().toISOString(),
      captureStatus: 'demo',
      verified: false,
      sync: false,
    };
    await persistLocationRecord(record);
    render();
    toast('Freetown demo point saved; it is sample data, not your current position.', 'ok');
    return;
  }
  const result = await captureGpsOnce(status);
  if (!result.position) {
    if (status) status.textContent = result.error;
    toast(result.error, 'err');
    return;
  }
  const record = createLocationRecord({
    position: result.position,
    placement,
    recordType: 'student_checkin',
    confirmed: true,
  });
  const resultStatus = await persistLocationRecord(record);
  if (status)
    status.textContent =
      resultStatus === 'pending'
        ? 'GPS captured on this device. Secure Supabase sync is pending; this is not verified yet.'
        : resultStatus === 'low_accuracy'
          ? `GPS captured with low accuracy (±${Math.round(record.accuracy)} m); not marked verified.`
          : resultStatus === 'saved'
            ? 'GPS check-in securely saved.'
            : 'GPS captured locally for this demo; it is not server-verified.';
  render();
  toast(
    resultStatus === 'pending'
      ? 'GPS captured locally; secure sync is pending and the location is not verified.'
      : resultStatus === 'low_accuracy'
        ? 'GPS check-in saved with low accuracy; it is not marked verified.'
        : resultStatus === 'saved'
          ? 'GPS check-in saved.'
          : 'GPS check-in saved in this demo.',
    resultStatus === 'pending' || resultStatus === 'low_accuracy' ? 'err' : 'ok',
  );
}
A.studentLocationCheckin = () => captureAndStoreStudentCheckin(false);
A.saveDemoLocation = () => captureAndStoreStudentCheckin(true);
const VISIT_REPORT_DETAILS_LIMIT = 1500;
function visitReportAccuracyText(accuracy) {
  if (accuracy == null || !Number.isFinite(Number(accuracy))) return 'accuracy unavailable';
  return `±${Math.round(Number(accuracy))} m${accurateLocation({ accuracy }) ? '' : ' · low accuracy, not verified'}`;
}
function visitReportBody({ student, host, details, lat, lng, accuracy }) {
  return [
    `Site visit report — ${student.name} at ${host.name}`,
    details,
    `Location when sent: ${lat}, ${lng} (${visitReportAccuracyText(accuracy)})`,
    `Map: ${locationMapUrl({ lat, lng, accuracy })}`,
  ].join('\n\n');
}
A.sendVisitReport = async (form) => {
  const placement = S.placements.find((item) => item.id === +form.dataset.pid);
  if (!placement || placement.supId !== ME.id || ME.role !== 'supervisor')
    return toast('This site visit is not assigned to your supervisor account.', 'err');
  const details = V(form, 'details').trim();
  if (!details)
    return toast('Write the visit details and progress you observed before sending.', 'err');
  if (details.length > VISIT_REPORT_DETAILS_LIMIT)
    return toast(
      `Keep the visit details under ${VISIT_REPORT_DETAILS_LIMIT} characters so the report and location fit in one message.`,
      'err',
    );
  const coordinators = S.users.filter((user) => user.role === 'admin' && user.status === 'active');
  if (!coordinators.length)
    return toast('No active coordinator account is available to receive the report.', 'err');
  const status = form.querySelector('[data-report-status]'),
    button = form.querySelector('button');
  if (button) button.disabled = true;
  try {
    const result = await captureGpsOnce(status);
    if (!result.position) {
      if (status) status.textContent = result.error + ' The report was not sent.';
      toast(result.error, 'err');
      return;
    }
    const record = createLocationRecord({
      position: result.position,
      placement,
      recordType: 'supervisor_visit',
      visitNotes: details,
      confirmed: true,
    });
    if (status) status.textContent = 'Location captured. Sending the report to the coordinator…';
    await persistLocationRecord(record);
    const sender = U(ME.id),
      student = U(appOfPl(placement).studentId),
      host = H(placement.hostId),
      body = visitReportBody({
        student,
        host,
        details,
        lat: record.lat,
        lng: record.lng,
        accuracy: record.accuracy,
      });
    let deliveryError = '';
    for (const coordinator of coordinators) {
      const recipient = U(coordinator.id),
        remoteKey = `${sender.profileId}:${recipient.profileId}`;
      if (window.LEAP_SUPABASE && sender.profileId && recipient.profileId) {
        try {
          const saved = await window.LEAP_SUPABASE.sendMessage({
            senderId: sender.profileId,
            recipientId: recipient.profileId,
            body,
          });
          const row = Array.isArray(saved) ? saved[0] : saved;
          if (row) {
            const remote = remoteMessageThreads.get(remoteKey) || [];
            remote.push({
              id: `supabase-${row.id}`,
              from: ME.id,
              to: recipient.id,
              body: row.body,
              at: row.created_at,
            });
            remoteMessageThreads.set(remoteKey, remote);
            remoteMessageLoads.add(remoteKey);
          }
        } catch (error) {
          console.error('Supabase visit report delivery failed:', error);
          deliveryError =
            'The visit report could not be sent to the coordinator. Check your connection and account permissions.';
          continue;
        }
      } else
        S.messages.push({
          id: nid('message'),
          from: ME.id,
          to: recipient.id,
          body,
          at: new Date().toISOString(),
        });
      notify(
        recipient.id,
        `Site visit report from ${ME.name}: ${student.name} at ${host.name}`,
        '/admin/messages?with=' + ME.id,
      );
    }
    if (!deliveryError)
      audit(
        'visit_report_sent',
        `${student.name} at ${host.name} — shared with the coordinator with a GPS location`,
      );
    save();
    render();
    if (deliveryError) {
      const freshForm = document.querySelector(
        `form[data-submit="sendVisitReport"][data-pid="${placement.id}"]`,
      );
      if (freshForm) {
        const freshDetails = freshForm.querySelector('textarea[name="details"]'),
          freshStatus = freshForm.querySelector('[data-report-status]');
        if (freshDetails) freshDetails.value = details;
        if (freshStatus) freshStatus.textContent = deliveryError;
      }
      return toast(deliveryError, 'err');
    }
    toast(
      record.sync
        ? 'Visit report sent to the coordinator. The GPS location is still awaiting secure sync.'
        : record.captureStatus === 'low_accuracy'
          ? 'Visit report sent to the coordinator. The GPS reading has low accuracy and is not marked verified.'
          : 'Visit report sent to the coordinator with your location.',
      record.sync || record.captureStatus === 'low_accuracy' ? 'err' : 'ok',
    );
  } finally {
    if (button && button.isConnected) button.disabled = false;
  }
};
A.filterLocations = (form) => {
  const query = new URLSearchParams();
  ['student', 'supervisor', 'host', 'from', 'to'].forEach((name) => {
    const value = V(form, name);
    if (value) query.set(name, value);
  });
  go('/admin/location' + (query.toString() ? '?' + query.toString() : ''));
};
A.syncPendingLocations = async () => {
  if (!ME || !NET || !window.LEAP_SUPABASE_CONFIG || !window.LEAP_SUPABASE_CONFIG.url) return 0;
  const pending = S.locations.filter((entry) => entry.sync && !entry.demo && entry.userId === ME.id);
  let synced = 0;
  for (const entry of pending) {
    try {
      await saveRemoteLocation(entry);
      synced++;
    } catch (error) {
      entry.syncError = error.message;
      entry.verified = false;
      console.error('Queued location sync failed:', error);
    }
  }
  save();
  return synced;
};
window.addEventListener('online', () => {
  if (typeof A.syncPendingLocations === 'function')
    A.syncPendingLocations().then((count) => {
      if (count) toast(`${count} queued location record${count === 1 ? '' : 's'} securely synced.`, 'ok');
    });
});

const REPORT_DB = 'leap_report_files_v1';
const memoryReportFiles = new Map();
function reportFileId() {
  return `report-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function storeReportFile(file) {
  if (!file || typeof file.arrayBuffer !== 'function') return Promise.resolve(null);
  const key = reportFileId();
  if (!window.indexedDB) {
    memoryReportFiles.set(key, file);
    return Promise.resolve(key);
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(REPORT_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onerror = () => reject(request.error || new Error('Could not open report storage.'));
    request.onsuccess = () => {
      const db = request.result,
        transaction = db.transaction('files', 'readwrite');
      transaction.objectStore('files').put(file, key);
      transaction.oncomplete = () => {
        db.close();
        resolve(key);
      };
      transaction.onerror = () => {
        db.close();
        reject(transaction.error || new Error('Could not save the report file.'));
      };
    };
  });
}
function readReportFile(key) {
  if (memoryReportFiles.has(key)) return Promise.resolve(memoryReportFiles.get(key));
  if (!window.indexedDB) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(REPORT_DB, 1);
    request.onerror = () => reject(request.error || new Error('Could not open report storage.'));
    request.onsuccess = () => {
      const db = request.result,
        transaction = db.transaction('files', 'readonly'),
        get = transaction.objectStore('files').get(key);
      get.onsuccess = () => {
        db.close();
        resolve(get.result || null);
      };
      get.onerror = () => {
        db.close();
        reject(get.error || new Error('Could not retrieve the report file.'));
      };
    };
  });
}
async function openStoredFile(fileId, filename) {
  const file = await readReportFile(fileId);
  if (!file) throw new Error('The saved browser file is unavailable.');
  const url = URL.createObjectURL(file),
    link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
A.viewsupporting = async (el) => {
  if (ME.role !== 'admin') return toast('Only the coordinator can review application documents.', 'err');
  const app = S.apps.find((item) => item.id === +el.dataset.app),
    file = app && app.documentFiles && app.documentFiles[el.dataset.kind];
  if (!file || !file.fileId) return toast('This sample application has no digital file attached.', 'err');
  try {
    await openStoredFile(file.fileId, file.name);
  } catch (error) {
    console.error('Could not open application document:', error);
    toast('Could not open this supporting document. Ask the student to upload it again.', 'err');
  }
};
A.viewreport = async (el) => {
  const placement = S.placements.find((p) => p.id === +el.dataset.id),
    report = placement && S.reports[placement.id],
    assignedStudent = placement && appOfPl(placement).studentId;
  const permitted =
    !!placement &&
    (ME.role === 'admin' ||
      (ME.role === 'student' && assignedStudent === ME.id) ||
      (ME.role === 'supervisor' && placement.supId === ME.id) ||
      (ME.role === 'host' && placement.hostId === ME.hostId));
  if (!permitted) return toast('This report is not available to your account.', 'err');
  if (!report || !report.fileId)
    return toast('This older demo report has no stored file copy. Upload the report again to view it here.', 'err');
  try {
    await openStoredFile(report.fileId, report.name);
  } catch (error) {
    console.error('Could not open the saved report:', error);
    toast('Could not open the report file. Please upload it again.', 'err');
  }
};
