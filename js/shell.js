/**
 * shell.js  (file 2 of 4)
 * ------------------------------------------------------------------
 * The "frame" of the application:
 *   - page registry (pg), actions registry (A), navigation menus (NAV)
 *   - toast messages and pop-up windows (modal)
 *   - the layout (sidebar + top bar), the router (render) and the hash URLs
 *   - the login, registration and public document-verification pages
 *   - the notifications page and the actions shared by every role
 *   - the three global event listeners (click, submit, input) that run all buttons and forms
 */
/* ================= shell, router, auth ================= */
let R = { path: '/', q: {} },
  navOpen = false,
  tutorialStep = 0,
  splashTimer = null,
  splashActive = false,
  GOOGLE_REG = null;
const SPLASH_DURATION_MS = 4000;
const LEAP_CAMPUS_EMAIL = 'musa.kayeskamara@limkokwing.edu.sl';
const LEAP_CAMPUS_ADDRESS = '51 Regent Road, Hill Station, Freetown, Sierra Leone';
const LEAP_CAMPUS_MAP =
  'https://www.google.com/maps/search/?api=1&query=51+Regent+Road+Hill+Station+Freetown+Sierra+Leone';
const FACULTY_PROGRAMMES = [
  ['Department Of Information & Communication Technology', [
    'Bachelor of Science (Hons) in Business Information Technology',
    'Bachelor of Science (Hons) in Information & Communication Technology',
    'Bachelor of Science (Hons) Information Technology',
    'Bachelor of Science (Hons) Software Engineering with Multimedia',
    'Diploma in Information Technology',
  ]],
  ['Department Of Business Management & Globalization', [
    'Bachelor of Business (Hons) in International Business',
    'Diploma in International Business',
  ]],
  ['Department Of Communication, Media & Broadcasting', [
    'Bachelor of Arts (Hons) in Broadcasting And Journalism',
    'Diploma in Multimedia Advertising And Broadcasting',
    'Bachelor of Arts (Hons) in Professional Communication',
  ]],
  ['Department Of Architecture & Built Environment/ Department Of Design Innovation', [
    'Bachelor of Arts (Hons) in Interior Architecture',
    'Diploma in Architectural Technology',
    'Diploma in Graphic Design Technology',
  ]],
];
const TUTORIAL = [
  ['Create a student account', 'Student accounts are for Limkokwing students only, registered with a 9-digit university number: 90500 plus the last 4 digits of the student ID. Diploma internships are taken in semester 4; Degree internships are taken in semester 6 or 8.'],
  ['Apply and confirm eligibility', 'Submit your internship application with a CV and transcript. LEAP checks semester, earned credits, fee clearance, academic standing and existing placements before review.'],
  ['Secure a placement', 'The coordinator reviews your application and sends a request to a host organisation. The host can confirm or decline and the coordinator assigns an academic supervisor.'],
  ['Record your daily progress', 'During placement, add a dated diary entry for each working day. Your supervisor reviews entries and can approve them or return them with feedback.'],
  ['Submit reports and assessments', 'Upload your internship report, complete your self-evaluation and submit the Career Fair report using its provided template. The host completes Form D.'],
  ['Review your results', 'LEAP calculates practical and report marks from the saved assessment components and configured weights. Published results unlock your certificate and verification code.'],
];
function renderTutorial() {
  const [title, body] = TUTORIAL[tutorialStep];
  modal(
    'LEAP internship tutorial',
    `<div class="tutorial-card"><span class="auth-kicker">STEP ${tutorialStep + 1} OF ${TUTORIAL.length}</span><h3>${esc(title)}</h3><p>${esc(body)}</p><div class="tutorial-progress" aria-label="Tutorial progress">${TUTORIAL.map((_, i) => `<i class="${i <= tutorialStep ? 'on' : ''}"></i>`).join('')}</div><div class="actions tutorial-actions"><button class="btn ghost" data-a="tutorialPrev" ${tutorialStep === 0 ? 'disabled' : ''}>Previous</button>${tutorialStep < TUTORIAL.length - 1 ? `<button class="btn teal" data-a="tutorialNext">Next step</button>` : '<button class="btn teal" data-a="close">Finish tutorial</button>'}</div></div>`,
  );
}
const LIVE_ROLE = {
  student: 'student',
  coordinator: 'admin',
  supervisor: 'supervisor',
  host: 'host',
  lecturer: 'lecturer',
};
function liveAuthConfigured() {
  return !!(
    window.LEAP_SUPABASE_CONFIG &&
    window.LEAP_SUPABASE_CONFIG.url &&
    window.LEAP_SUPABASE_CONFIG.anonKey &&
    window.LEAP_SUPABASE_AUTH &&
    window.LEAP_SUPABASE
  );
}
function localHostFromProfile(profile, org) {
  let host = S.hosts.find((item) => item.profileId === profile.host_org_id);
  if (!host) {
    host = {
      id: S.hosts.reduce((max, item) => Math.max(max, item.id), 0) + 1,
      profileId: profile.host_org_id,
    };
    S.hosts.push(host);
  }
  Object.assign(host, {
    name: org.name,
    sector: org.sector || 'Not specified',
    contact: profile.display_name,
    email: org.email,
    phone: org.phone || profile.phone || '',
    address: org.address || '',
    status: 'active',
  });
  return host;
}
function localUserFromProfile(profile, hostOrg) {
  const role = LIVE_ROLE[profile.role];
  if (!role) throw new Error('This LEAP account has an unsupported role.');
  let user = S.users.find((item) => item.profileId === profile.id);
  if (!user) {
    user = {
      id: S.users.reduce((max, item) => Math.max(max, item.id), 0) + 1,
      pw: null,
      profileId: profile.id,
      live: true,
    };
    S.users.push(user);
  }
  Object.assign(user, { name: profile.display_name, email: profile.email, role, status: 'active' });
  if (role === 'student')
    Object.assign(user, {
      no: profile.student_number,
      prog: profile.programme,
      semester: profile.semester,
      credits: profile.credits_earned,
      fees: profile.fees_cleared,
      internshipType: profile.internship_type,
      gradeEligible: profile.grade_eligible,
      academicIssues: profile.academic_issues,
    });
  if (role === 'host') user.hostId = localHostFromProfile(profile, hostOrg).id;
  save();
  return user;
}
async function loadLiveUser() {
  const rows = await window.LEAP_SUPABASE.myProfile();
  const profile = rows && rows[0];
  if (!profile) {
    const missing = new Error('No LEAP profile is linked to this login. Ask the coordinator to complete your account.');
    missing.code = 'NO_PROFILE';
    throw missing;
  }
  if (profile.status !== 'active')
    throw new Error(
      profile.status === 'invited'
        ? 'Your LEAP account is invited but not activated yet. Ask the coordinator to activate it.'
        : 'This LEAP account is disabled.',
    );
  let hostOrg = null;
  if (profile.role === 'host') {
    const hosts = await window.LEAP_SUPABASE.hostOrganization(profile.host_org_id);
    hostOrg = (hosts && hosts[0]) || null;
    if (!hostOrg)
      throw new Error('Your host organisation could not be loaded. Ask the coordinator to check your account.');
  }
  return localUserFromProfile(profile, hostOrg);
}
function finishLiveLogin(user) {
  ME = user;
  try {
    localStorage.setItem(SKEY, user.id);
  } catch (x) {}
  audit('login', user.email);
  save();
  const ready = window.LEAP_LIVE
    ? window.LEAP_LIVE.refresh().catch((error) => console.warn('Live data refresh failed:', error))
    : Promise.resolve();
  return ready.then(() => {
    go(`/${user.role}/dashboard`);
    render();
    toast('Welcome, ' + firstName(user.name), 'ok');
  });
}
async function signInLiveAccount(email, password) {
  const auth = window.LEAP_SUPABASE_AUTH;
  await auth.signIn(email, password);
  try {
    return await loadLiveUser();
  } catch (error) {
    if (error && error.code === 'NO_PROFILE') {
      const meta = (auth.currentUser() || {}).user_metadata || {};
      if (meta.role) {
        try {
          if (await completeLiveOnboarding(meta)) return null;
        } catch (failure) {
          await auth.signOut().catch(() => {});
          throw failure;
        }
      }
    }
    await auth.signOut();
    throw error;
  }
}
async function handleOAuthReturn() {
  const auth = window.LEAP_SUPABASE_AUTH;
  if (!auth || typeof auth.completeRedirect !== 'function') return;
  let returned = false;
  try {
    returned = await auth.completeRedirect();
  } catch (error) {
    render();
    toast(error.message || 'Google sign-in failed. Try again with your LEAP email and password.', 'err');
    return;
  }
  if (!returned) return;
  try {
    finishLiveLogin(await loadLiveUser());
  } catch (error) {
    if (error && error.code === 'NO_PROFILE') {
      const meta = (auth.currentUser() || {}).user_metadata || {};
      if (meta.role) {
        try {
          if (await completeLiveOnboarding(meta)) return;
        } catch (failure) {
          await auth.signOut().catch(() => {});
          render();
          toast(failure.message || 'We could not finish setting up your account.', 'err');
          return;
        }
      }
      beginGoogleRegistration();
      return;
    }
    await auth.signOut().catch(() => {});
    render();
    toast(error.message || 'Google sign-in failed. Try again with your LEAP email and password.', 'err');
  }
}
function beginGoogleRegistration() {
  const auth = window.LEAP_SUPABASE_AUTH,
    user = auth && auth.currentUser ? auth.currentUser() : null,
    meta = (user && user.user_metadata) || {},
    email = (user && user.email) || '';
  if (!email) {
    auth.signOut().catch(() => {});
    toast('Google did not share an email address. Try a Google account that has an email.', 'err');
    return;
  }
  GOOGLE_REG = { email, name: meta.full_name || meta.name || '' };
  toast('Signed in with Google. Choose your account type to finish registration.', 'ok');
  if (splashActive) {
    finishSplash();
    return;
  }
  go('/register');
  render();
}
async function registerGoogleAccount(f, role) {
  const api = window.LEAP_SUPABASE,
    emailValid = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    phoneValid = (value) => {
      const digits = value.replace(/\D/g, '');
      return /^\+?[0-9][0-9\s().-]*$/.test(value) && digits.length >= 7 && digits.length <= 15;
    },
    parseList = (value) => [...new Set(String(value || '').split(/[,\n]/).map((item) => item.trim()).filter(Boolean))],
    submit = f.querySelector('[data-register-submit]'),
    label = submit ? submit.textContent : '';
  if (!api || !liveAuthConfigured())
    return toast('Account registration is unavailable right now. Try again later.', 'err');
  if (submit) {
    submit.disabled = true;
    submit.textContent = 'Saving…';
  }
  try {
    if (role === 'student') {
      const name = V(f, 'name').trim(),
        studentNumber = V(f, 'no').trim(),
        faculty = V(f, 'faculty'),
        programme = V(f, 'prog').trim(),
        internshipType = V(f, 'internshipType'),
        semester = +V(f, 'semester');
      if (!name || !faculty || !programme)
        return toast('Enter your full name, faculty/department and programme of study.', 'err');
      if (!/^90500\d{4}$/.test(studentNumber))
        return toast('Enter your Limkokwing number as 90500 followed by the last 4 digits of your student ID (9 digits in total).', 'err');
      if (!['Diploma', 'Degree'].includes(internshipType))
        return toast('Choose Diploma or Degree before creating your account.', 'err');
      if (
        (internshipType === 'Diploma' && semester !== 4) ||
        (internshipType === 'Degree' && ![6, 8].includes(semester))
      )
        return toast('Choose semester 4 for Diploma, or semester 6 or 8 for Degree.', 'err');
      await api.registerSelf({ role: 'student', name, studentNumber, faculty, programme, internshipType, semester });
    } else if (role === 'coordinator') {
      const name = V(f, 'coordinatorName').trim(),
        phone = V(f, 'coordinatorPhone').trim(),
        staffId = V(f, 'coordinatorStaffId').trim(),
        facultyDepartment = V(f, 'coordinatorFacultyDepartment').trim(),
        jobTitle = V(f, 'coordinatorJobTitle').trim(),
        accessScope = parseList(V(f, 'accessScope'));
      if (!name || !phoneValid(phone) || !jobTitle)
        return toast('Enter the required full name, valid phone number and job title.', 'err');
      if (!staffId || !facultyDepartment)
        return toast('Enter your Staff ID and faculty or department.', 'err');
      await api.registerSelf({ role: 'coordinator', name, phone, jobTitle, staffId, facultyDepartment, accessScope });
    } else if (role === 'supervisor') {
      const name = V(f, 'academicName').trim(),
        phone = V(f, 'academicPhone').trim(),
        jobTitle = V(f, 'academicJobTitle').trim(),
        staffId = V(f, 'academicStaffId').trim(),
        faculty = V(f, 'academicFaculty').trim(),
        department = V(f, 'academicDepartment').trim(),
        programmes = parseList(V(f, 'programmes'));
      if (!name || !phoneValid(phone) || !jobTitle)
        return toast('Enter the required full name, valid phone number and job title.', 'err');
      if (!staffId || !faculty || !department || !programmes.length)
        return toast('Complete your Staff ID, faculty, department and supervised programmes.', 'err');
      await api.submitAccountRequest({ role: 'supervisor', name, phone, jobTitle, staffId, faculty, department, programmes });
      await finishGoogleRequest();
      return;
    } else {
      const name = V(f, 'hostContactName').trim(),
        phone = V(f, 'hostContactPhone').trim(),
        jobTitle = V(f, 'hostContactTitle').trim(),
        organization = {
          name: V(f, 'organizationName').trim(),
          sector: V(f, 'sector').trim(),
          email: V(f, 'organizationEmail').trim().toLowerCase(),
          phone: V(f, 'organizationPhone').trim(),
          address: V(f, 'address').trim(),
          registrationNumber: V(f, 'registrationNumber').trim(),
        };
      if (!name || !phoneValid(phone) || !jobTitle)
        return toast('Enter the required contact name, valid phone number and job title.', 'err');
      if (
        !organization.name ||
        !organization.sector ||
        !emailValid(organization.email) ||
        !phoneValid(organization.phone) ||
        !organization.address
      )
        return toast('Complete the organisation details with valid email and phone values.', 'err');
      await api.submitAccountRequest({ role: 'host', name, phone, jobTitle, organization });
      await finishGoogleRequest();
      return;
    }
    GOOGLE_REG = null;
    finishLiveLogin(await loadLiveUser());
  } catch (error) {
    toast(error.message || 'We could not finish your registration. Try again.', 'err');
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = label;
    }
  }
}
async function finishGoogleRequest() {
  GOOGLE_REG = null;
  await window.LEAP_SUPABASE_AUTH.signOut().catch(() => {});
  toast('Request submitted. A coordinator must verify and approve it before access is granted.', 'ok');
  go('/login');
  render();
}
function liveSignupDetails(f, role) {
  const emailValid = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    phoneValid = (value) => {
      const digits = value.replace(/\D/g, '');
      return /^\+?[0-9][0-9\s().-]*$/.test(value) && digits.length >= 7 && digits.length <= 15;
    },
    parseList = (value) => [...new Set(String(value || '').split(/[,\n]/).map((item) => item.trim()).filter(Boolean))],
    fail = (message) => {
      throw new Error(message);
    },
    password = (input, confirm, message) => {
      if (input.length < 8 || input !== confirm) fail(message);
      return input;
    };
  if (role === 'student') {
    const name = V(f, 'name'),
      email = V(f, 'email').toLowerCase(),
      studentNumber = V(f, 'no'),
      faculty = V(f, 'faculty'),
      programme = V(f, 'prog'),
      internshipType = V(f, 'internshipType'),
      semester = +V(f, 'semester'),
      pw = password(f.elements.pw.value, f.elements.pwConfirm.value, 'Use a password of at least 8 characters and enter it the same way twice.');
    if (!name || !emailValid(email) || !faculty || !programme)
      fail('Complete your name, valid email address, faculty/department and programme of study.');
    if (!/^90500\d{4}$/.test(studentNumber))
      fail('Enter your Limkokwing number as 90500 followed by the last 4 digits of your student ID (9 digits in total).');
    if (!['Diploma', 'Degree'].includes(internshipType)) fail('Choose Diploma or Degree before creating your account.');
    if ((internshipType === 'Diploma' && semester !== 4) || (internshipType === 'Degree' && ![6, 8].includes(semester)))
      fail('Choose semester 4 for Diploma, or semester 6 or 8 for Degree.');
    return {
      email,
      password: pw,
      metadata: {
        role: 'student',
        display_name: name,
        student_number: studentNumber,
        programme,
        internship_type: internshipType,
        semester,
        faculty,
      },
    };
  }
  const name = V(f, role === 'host' ? 'hostContactName' : role === 'supervisor' ? 'academicName' : 'coordinatorName'),
    email = V(f, role === 'host' ? 'hostContactEmail' : role === 'supervisor' ? 'academicEmail' : 'coordinatorEmail').toLowerCase(),
    phone = V(f, role === 'host' ? 'hostContactPhone' : role === 'supervisor' ? 'academicPhone' : 'coordinatorPhone'),
    jobTitle = V(f, role === 'host' ? 'hostContactTitle' : role === 'supervisor' ? 'academicJobTitle' : 'coordinatorJobTitle');
  if (!name || !emailValid(email) || !phoneValid(phone) || !jobTitle)
    fail('Enter the required full name, valid email, phone number and job title.');
  if (role === 'coordinator') {
    const staffId = V(f, 'coordinatorStaffId'),
      facultyDepartment = V(f, 'coordinatorFacultyDepartment'),
      pw = password(f.elements.coordPw.value, f.elements.coordPwConfirm.value, 'Use a password of at least 8 characters and enter it the same way twice.');
    if (!staffId || !facultyDepartment) fail('Enter your Staff ID and faculty or department.');
    return {
      email,
      password: pw,
      metadata: {
        role: 'coordinator',
        display_name: name,
        phone,
        job_title: jobTitle,
        staff_id: staffId,
        faculty_department: facultyDepartment,
        access_scope: parseList(V(f, 'accessScope')),
      },
    };
  }
  if (role === 'supervisor') {
    const staffId = V(f, 'academicStaffId'),
      faculty = V(f, 'academicFaculty'),
      department = V(f, 'academicDepartment'),
      programmes = parseList(V(f, 'programmes')),
      pw = password(f.elements.supervisorPw.value, f.elements.supervisorPwConfirm.value, 'Use a password of at least 8 characters and enter it the same way twice.');
    if (!staffId || !faculty || !department || !programmes.length)
      fail('Complete your Staff ID, faculty, department and supervised programmes.');
    return {
      email,
      password: pw,
      metadata: { role: 'supervisor', display_name: name, phone, job_title: jobTitle, staff_id: staffId, faculty, department, programmes },
    };
  }
  const organization = {
    name: V(f, 'organizationName'),
    sector: V(f, 'sector'),
    email: V(f, 'organizationEmail').toLowerCase(),
    phone: V(f, 'organizationPhone'),
    address: V(f, 'address'),
    registrationNumber: V(f, 'registrationNumber'),
  };
  if (!organization.name || !organization.sector || !emailValid(organization.email) || !phoneValid(organization.phone) || !organization.address)
    fail('Complete the organisation details with valid email and phone values.');
  return {
    email,
    password: password(f.elements.hostPw.value, f.elements.hostPwConfirm.value, 'Use a password of at least 8 characters and enter it the same way twice.'),
    metadata: { role: 'host', display_name: name, phone, job_title: jobTitle, organization },
  };
}
function liveOnboardingPayload(meta) {
  const role = meta && meta.role;
  if (role === 'student')
    return {
      role,
      name: meta.display_name,
      studentNumber: meta.student_number,
      programme: meta.programme,
      internshipType: meta.internship_type,
      semester: meta.semester,
    };
  if (role === 'coordinator')
    return {
      role,
      name: meta.display_name,
      phone: meta.phone,
      jobTitle: meta.job_title,
      staffId: meta.staff_id,
      facultyDepartment: meta.faculty_department,
      accessScope: meta.access_scope || [],
    };
  if (role === 'supervisor')
    return {
      role,
      name: meta.display_name,
      phone: meta.phone,
      jobTitle: meta.job_title,
      staffId: meta.staff_id,
      faculty: meta.faculty,
      department: meta.department,
      programmes: meta.programmes || [],
    };
  if (role === 'host')
    return { role, name: meta.display_name, phone: meta.phone, jobTitle: meta.job_title, organization: meta.organization || {} };
  return null;
}
async function completeLiveOnboarding(meta) {
  const auth = window.LEAP_SUPABASE_AUTH,
    api = window.LEAP_SUPABASE,
    payload = liveOnboardingPayload(meta);
  if (!payload) return false;
  if (payload.role === 'student') {
    finishLiveLogin(await loadLiveUser());
    return true;
  }
  if (payload.role === 'coordinator') {
    await api.registerSelf(payload);
    finishLiveLogin(await loadLiveUser());
    return true;
  }
  await api.submitAccountRequest(payload);
  await auth.signOut().catch(() => {});
  toast('Request submitted. A coordinator must approve it before you can sign in.', 'ok');
  go('/login');
  render();
  return true;
}
async function registerLiveEmailAccount(f, role) {
  const auth = window.LEAP_SUPABASE_AUTH,
    submit = f.querySelector('[data-register-submit]'),
    label = submit ? submit.textContent : '';
  let details;
  try {
    details = liveSignupDetails(f, role);
  } catch (error) {
    return toast(error.message, 'err');
  }
  if (submit) {
    submit.disabled = true;
    submit.textContent = 'Sending confirmation…';
  }
  try {
    const result = await auth.signUp(details.email, details.password, details.metadata, location.origin + location.pathname);
    if (result.session) {
      await completeLiveOnboarding(details.metadata);
      return;
    }
    toast(`Confirmation email sent to ${details.email}.`, 'ok');
    go(`/confirm-email?email=${encodeURIComponent(details.email)}&role=${encodeURIComponent(role)}`);
    render();
  } catch (error) {
    toast(error.message || 'We could not create your account. Try again.', 'err');
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = label;
    }
  }
}
function confirmEmailPrompt(email) {
  modal(
    'Confirm your email',
    `<p>This address has not been confirmed yet. Open the confirmation link we emailed to <b>${esc(email)}</b>, then log in again.</p><p class="sm muted">Didn't get the email? Send it again.</p><div class="actions"><button class="btn teal" type="button" data-a="resendconfirmation" data-email="${esc(email)}" data-closemodal="1">Resend confirmation email</button></div>`,
  );
}
const P = {},
  A = {};
const pg = (key, title, fn) => {
  P[key] = { title, fn };
};
const NAV = {
  student: [
    ['dashboard', 'Dashboard', 'home'],
    ['apply', 'Application', 'file'],
    ['placement', 'My Placement', 'briefcase'],
    ['logbook', 'Log Book', 'book'],
    ['report', 'Internship Report', 'upload'],
    ['selfeval', 'Self Evaluation', 'edit'],
    ['careerfair', 'Career Fair Report', 'clip'],
    ['results', 'My Results', 'award'],
    ['messages', 'Messages', 'mail'],
    ['location', 'Location Check-in', 'trend'],
    ['startup', 'LEAP Startup Lab', 'bulb'],
  ],
  admin: [
    ['dashboard', 'Dashboard', 'home'],
    ['operations', 'Coordinator Operations', 'briefcase'],
    ['overview', 'Management Overview', 'chart'],
    ['applications', 'Applications', 'file'],
    ['placements', 'Placements', 'briefcase'],
    ['hosts', 'Host Organisations', 'building'],
    ['progress', 'Progress & Results', 'award'],
    ['reports', 'Reports', 'chart'],
    ['users', 'Users', 'users'],
    ['settings', 'Rules & Assessment', 'settings'],
    ['messages', 'Messages', 'mail'],
    ['location', 'Location Check-in', 'trend'],
    ['audit', 'Audit Log', 'shield'],
  ],
  supervisor: [
    ['dashboard', 'Dashboard', 'home'],
    ['students', 'My Students', 'users'],
    ['messages', 'Messages', 'mail'],
    ['location', 'Location Check-in', 'trend'],
    ['startups', 'Startup Mentoring', 'bulb'],
  ],
  lecturer: [
    ['dashboard', 'Assigned Grades', 'award'],
    ['messages', 'Messages', 'mail'],
    ['location', 'Location Check-in', 'trend'],
  ],
  host: [
    ['dashboard', 'Dashboard', 'home'],
    ['requests', 'Placement Requests', 'mail'],
    ['evaluations', 'Interns & Form D', 'clip'],
    ['messages', 'Messages', 'mail'],
    ['location', 'Location Check-in', 'trend'],
  ],
};
function toast(msg, type = '') {
  const t = $('#toast');
  if (!t) return;
  const d = document.createElement('div');
  d.className = type;
  d.textContent = msg;
  t.appendChild(d);
  setTimeout(() => d.remove(), 3600);
}
function modal(title, html, wide = false) {
  $('#modal').innerHTML =
    `<div class="modalbg" data-a="bg"><div class="modal ${wide ? 'wide' : ''}"><div class="mh"><h2>${title}</h2><button class="btn ghost sm" data-a="close">${ico('x')}Close</button></div><div class="mb">${html}</div></div></div>`;
}
const closeModal = () => {
  $('#modal').innerHTML = '';
};
const V = (f, n) => (f.elements[n] ? f.elements[n].value : '').trim(),
  VA = (f, n) => new FormData(f).getAll(n).map((x) => String(x).trim());
const go = (p) => {
  location.hash = '#' + p;
};
function siteFooter() {
  const accessHome = ME ? `#/${ME.role}/dashboard` : '#/login';
  return `<footer class="site-footer"><div class="site-footer-inner">
<div class="site-footer-top"><div class="site-footer-intro"><span class="site-footer-eyebrow">LEAP · Internship management system</span><h2 class="site-footer-title">Supporting the internship journey.</h2><p class="site-footer-lead">Placements, weekly log books, reports and verified results — one workspace for Limkokwing University of Creative Technology, Sierra Leone.</p></div><button type="button" class="site-footer-cta" data-a="tutorial">${ico('play')}<span>Internship process tutorial</span></button></div>
<div class="site-footer-grid">
<div class="site-footer-brand"><div class="site-footer-brand-logo"><img src="Image/Badge_Transparent.png" alt="LEAP logo"></div><img class="site-footer-brand-name" src="Image/Badge_name.png" alt="Limkokwing Entrepreneurship Acceleration Platform, Sierra Leone"><p class="site-footer-brand-note">Limkokwing Entrepreneurship Acceleration Platform — connecting students, supervisors and host organisations.</p></div>
<nav class="site-footer-links" aria-label="Explore LEAP"><h2>Explore</h2><a href="#/welcome">LEAP home</a><a href="#/about">About LEAP</a><a href="#/verify">Verify a document</a><button type="button" data-a="tutorial">Help &amp; tutorial</button></nav>
<nav class="site-footer-links" aria-label="Platform access"><h2>Access</h2><a href="${accessHome}">${ME ? 'Your dashboard' : 'Log in'}</a><a href="#/register">Create an account</a><span>Accounts are issued to students, supervisors, hosts and coordinators.</span></nav>
<nav class="site-footer-links" aria-label="Contact"><h2>Contact</h2><a href="mailto:${LEAP_CAMPUS_EMAIL}">Campus enquiries</a><a href="tel:+23290517585">+232 90 517585</a><span>${LEAP_CAMPUS_ADDRESS}</span></nav>
</div>
<div class="site-footer-bottom"><span>© ${new Date().getFullYear()} LEAP Internship Management System</span><span>Limkokwing University of Creative Technology · Freetown, Sierra Leone</span><button type="button" class="site-footer-backtop" data-a="landingTop">Back to top ↑</button></div>
</div></footer>`;
}
function landingPage() {
  return `<div class="landing">
<header class="landing-header">
<div class="landing-wrap landing-header-inner">
<a class="landing-mark" href="#/welcome" aria-label="LEAP home"><img class="landing-mark-badge" src="Image/Badge_Transparent.png" alt="LEAP logo"><img class="landing-mark-name" src="Image/Badge_name.png" alt="Limkokwing Entrepreneurship Acceleration Platform, Sierra Leone"></a>
<nav class="landing-nav" id="landing-nav" aria-label="LEAP sections">
<button type="button" data-a="landingScroll" data-target="landing-home">Home</button>
<button type="button" data-a="landingScroll" data-target="landing-about">About</button>
<button type="button" data-a="landingScroll" data-target="landing-guide">LEAP Guide</button>
<button type="button" data-a="landingScroll" data-target="landing-team">Our Team</button>
<button type="button" data-a="landingScroll" data-target="landing-contact">Contact Us</button>
<a class="landing-nav-auth" href="#/login">Log in</a>
<a class="landing-nav-auth" href="#/register">Create account</a>
</nav>
<div class="landing-header-actions"><a class="landing-header-ghost" href="#/register">Create account</a><a class="landing-header-cta" href="#/login">Log in</a><button class="landing-burger" type="button" data-a="toggleLandingNav" aria-expanded="false" aria-controls="landing-nav" aria-label="Open menu">${ico('menu')}</button></div>
</div>
</header>
<main id="landing-home">
<section class="landing-wrap landing-hero" aria-labelledby="landing-title">
<div class="landing-hero-copy">
<span class="landing-eyebrow"><i aria-hidden="true"></i>Limkokwing Entrepreneurship Acceleration Platform · Sierra Leone</span>
<h1 id="landing-title">Build your future <em>with LEAP.</em></h1>
<p class="landing-hero-lead">LEAP brings students, academic supervisors and host organisations into one workspace — from your first application to a verified internship result.</p>
<div class="landing-hero-actions">
<button class="landing-btn landing-btn-primary" type="button" data-a="playGuide">${ico('play')}Watch the LEAP tutorial</button>
<button class="landing-btn landing-btn-ghost" type="button" data-a="landingScroll" data-target="landing-about">Discover our story<span aria-hidden="true">→</span></button>
</div>
<p class="landing-hero-note">Already registered? <a href="#/login">Sign in to your workspace</a>.</p>
</div>
<figure class="landing-hero-figure">
<img src="Image/landing-hero.jpg?v=2" width="1600" height="1199" alt="Students attending a class in a lecture hall at the Limkokwing campus in Freetown" fetchpriority="high">
<span class="landing-photo-tag">Freetown · Sierra Leone</span>
<figcaption class="landing-hero-caption"><span>Student life</span><strong>Learning in motion</strong><small>Limkokwing University · Sierra Leone</small></figcaption>
</figure>
</section>
<section class="landing-wrap landing-stats" aria-label="LEAP at a glance">
<div class="landing-stat"><b>1991</b><span>Limkokwing founded</span><small>Creative education, Malaysia</small></div>
<div class="landing-stat"><b>2017</b><span>Freetown campus opens</span><small>Sierra Leone's first foreign university</small></div>
<div class="landing-stat"><b>6</b><span>Steps to a verified result</span><small>From application to certificate</small></div>
</section>
<section class="landing-wrap landing-pillars" aria-label="Explore LEAP">
<button class="landing-pillar" type="button" data-a="landingScroll" data-target="landing-about">
<span class="landing-pillar-no">01</span><span class="landing-pillar-title">Understand LEAP</span><span class="landing-pillar-copy">The programme, the people it serves and why the internship journey belongs in one place.</span><span class="landing-pillar-link">Read the story <b aria-hidden="true">→</b></span>
</button>
<button class="landing-pillar" type="button" data-a="landingScroll" data-target="landing-guide">
<span class="landing-pillar-no">02</span><span class="landing-pillar-title">Learn the steps</span><span class="landing-pillar-copy">Six clear steps from account creation and eligibility to reports, results and verification.</span><span class="landing-pillar-link">Open the guide <b aria-hidden="true">→</b></span>
</button>
<button class="landing-pillar" type="button" data-a="landingScroll" data-target="landing-contact">
<span class="landing-pillar-no">03</span><span class="landing-pillar-title">Get in touch</span><span class="landing-pillar-copy">Questions about eligibility, host organisations or placements? Reach the campus office.</span><span class="landing-pillar-link">Contact us <b aria-hidden="true">→</b></span>
</button>
</section>
<section id="landing-guide" class="landing-guide">
<div class="landing-wrap">
<div class="landing-section-head landing-guide-head">
<span class="landing-eyebrow">LEAP guide</span>
<h2>Your LEAP guide.</h2>
<p>A short introduction to how the programme works — six steps from creating your account to collecting a verified result.</p>
</div>
<div class="landing-video">
<iframe class="landing-video-frame" src="https://www.youtube-nocookie.com/embed/plOn7aZTK00?autoplay=1&mute=1&loop=1&playlist=plOn7aZTK00&rel=0&playsinline=1" title="LEAP guide video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
</div>
<ol class="landing-steps">
<li><b>01</b><span>Create your account</span></li>
<li><b>02</b><span>Apply &amp; confirm eligibility</span></li>
<li><b>03</b><span>Secure a placement</span></li>
<li><b>04</b><span>Record daily progress</span></li>
<li><b>05</b><span>Submit reports</span></li>
<li><b>06</b><span>Review your results</span></li>
</ol>
</div>
</section>
<section id="landing-about" class="landing-wrap landing-about">
<aside class="landing-founder" aria-label="Founder of Limkokwing University">
<figure class="landing-founder-media">
<img src="Image/founder-lim-kok-wing.jpg?v=2" width="1000" height="500" alt="Tan Sri Dato' Sri Paduka Lim Kok Wing smiling">
<div class="landing-founder-top"><img src="Image/Badge_Transparent.png" alt="" aria-hidden="true"><span>Est. 1991</span></div>
<div class="landing-founder-year" aria-hidden="true">1991</div>
</figure>
<div class="landing-founder-body"><span class="landing-founder-label">Founder</span><strong>Tan Sri Dato' Sri Paduka Lim Kok Wing</strong><span>Designer · Educator · Founder and President</span><p>Creative education for nation building.</p></div>
</aside>
<div class="landing-about-copy">
<span class="landing-eyebrow">About Limkokwing</span>
<h2>A university built on creative ambition.</h2>
<p>Limkokwing University was founded in 1991 in Malaysia by Tan Sri Dato' Sri Paduka Lim Kok Wing, a designer and educator whose idea of creative education grew into a global university.</p>
<p>Today it teaches more than 30,000 students from over 150 countries, with campuses across Asia, Africa and Europe. In March 2017, Freetown became home to Sierra Leone's first foreign university.</p>
<p>LEAP is the internship layer of that campus: eligibility, placements, supervision, assessment and verified results in one system.</p>
<div class="landing-about-facts"><div><b>1991</b><span>Founded</span></div><div><b>150+</b><span>Countries</span></div><div><b>2017</b><span>Freetown campus</span></div></div>
<div class="landing-about-note"><p class="landing-about-note-lead">LEAP helps students make progress with confidence.</p>
<p>Every student learns in their own way and at their own pace. LEAP is designed to make learning clearer and more encouraging by helping students understand what they know, identify what they can work on next, and recognize the progress they make along the way.</p>
<p>With clear goals and useful learning support, students can build knowledge, strengthen good study habits, and take a more active role in their education. LEAP’s aim is simple: to help every student keep moving forward, one step at a time.</p></div>
</div>
</section>
<section id="landing-campus" class="landing-wrap landing-campus">
<div class="landing-campus-card">
<figure class="landing-campus-media">
<img src="Image/landing-campus.jpg?v=2" width="1200" height="800" alt="Limkokwing University campus building with its branded facade in Freetown" loading="lazy">
<figcaption>Hill Station · Freetown</figcaption>
</figure>
<div class="landing-campus-copy">
<span class="landing-eyebrow">Limkokwing University · Sierra Leone</span>
<h2>A creative campus in the hills of Freetown.</h2>
<p>Set on Regent Road in Hill Station, the Freetown campus opened in 2017 and offers diplomas and degrees across creative technology, business and tourism. Students learn in studios, labs and lecture rooms built around project work.</p>
<div class="landing-campus-facts"><div><span>Opened</span><b>2017</b></div><div><span>Location</span><b>Hill Station</b></div><div><span>Study</span><b>Diplomas &amp; degrees</b></div><div><span>Focus</span><b>Creative technology</b></div></div>
<button class="landing-btn landing-btn-dark" type="button" data-a="landingScroll" data-target="landing-contact">Ask us about the campus <span aria-hidden="true">→</span></button>
</div>
</div>
</section>
<section id="landing-team" class="landing-wrap landing-team">
<div class="landing-section-head">
<span class="landing-eyebrow">Our team</span>
<h2>Meet the team behind LEAP.</h2>
<p>Three desks support every placement — from the first application to the final verified result.</p>
</div>
<div class="landing-team-grid">
<article class="landing-member"><span class="landing-member-mark">PO</span><div class="landing-member-name"><h3>Programme Office</h3><span>Applications &amp; placements</span></div><p>Eligibility checks, application review, placement records and LEAP account support.</p></article>
<article class="landing-member"><span class="landing-member-mark">AS</span><div class="landing-member-name"><h3>Academic Supervision</h3><span>Log books &amp; site visits</span></div><p>Supervisors review weekly entries, confirm site visits and record assessments.</p></article>
<article class="landing-member"><span class="landing-member-mark">HP</span><div class="landing-member-name"><h3>Host Partnerships</h3><span>Industry placements</span></div><p>Host organisations confirm placement requests, complete Form D and evaluate interns.</p></article>
</div>
</section>
<section id="landing-contact" class="landing-contact">
<div class="landing-wrap landing-contact-grid">
<div class="landing-contact-copy">
<span class="landing-eyebrow">Contact us</span>
<h2>Talk to the LEAP office.</h2>
<p>Questions about eligibility, a placement, a host organisation or your results? The campus office can help.</p>
<ul class="landing-contact-list">
<li><span class="landing-contact-icon">${ico('pin')}</span><div><b>Campus</b><span>${LEAP_CAMPUS_ADDRESS}</span><a href="${LEAP_CAMPUS_MAP}" target="_blank" rel="noopener">Open in Google Maps →</a></div></li>
<li><span class="landing-contact-icon">${ico('phone')}</span><div><b>Phone</b><a href="tel:+23290517585">+232 90 517585</a><a href="tel:+23299306617">+232 99 306617</a></div></li>
<li><span class="landing-contact-icon">${ico('mail')}</span><div><b>Campus enquiries</b><a href="mailto:${LEAP_CAMPUS_EMAIL}">${LEAP_CAMPUS_EMAIL}</a></div></li>
<li><span class="landing-contact-icon">${ico('clock')}</span><div><b>Office hours</b><span>Monday–Friday, 9:00–17:00</span></div></li>
</ul>
<div class="landing-social"><span>Follow</span><a href="https://www.facebook.com/p/Limkokwing-Sierra-Leone-100063778429058/" target="_blank" rel="noopener">Facebook</a><a href="https://sl.linkedin.com/company/limkokwing-university-of-creative-technology-sierra-leone" target="_blank" rel="noopener">LinkedIn</a><a href="https://www.instagram.com/limkokwing/" target="_blank" rel="noopener">Instagram</a></div>
</div>
<form class="landing-form" data-submit="landingContact" novalidate>
<span class="landing-eyebrow">Send a message</span>
<h3>How can we help?</h3>
<div class="landing-form-row">
<label>Your name<input name="name" type="text" autocomplete="name" required></label>
<label>Your email<input name="email" type="email" autocomplete="email" required></label>
</div>
<label>Message<textarea name="message" rows="5" required></textarea></label>
<button class="landing-btn landing-btn-primary" type="submit">Send message ${ico('mail')}</button>
<p class="landing-form-note">This opens your email app with the message ready to send. We only use your details to reply to this enquiry.</p>
</form>
</div>
</section>
</main>
${siteFooter()}
</div>`;
}
function aboutPage() {
  const backPath = ME ? `#/${ME.role}/dashboard` : '#/welcome';
  return `<main class="about-page"><div class="about-page-inner"><a class="about-back" href="${backPath}">← Back to ${ME ? 'dashboard' : 'LEAP home'}</a><span class="auth-kicker">ABOUT LEAP</span><h1>Limkokwing Entrepreneurship Acceleration Platform</h1><p class="about-lead">A browser-based internship management platform for Limkokwing University of Creative Technology, Sierra Leone.</p><section class="about-card"><h2>Supporting the internship journey</h2><p>LEAP brings key internship activities together, including account registration and requests, application eligibility, placements, daily diaries, reports, assessments, and results.</p><p>This project is a browser-based prototype. Demo records are stored in the browser, and the optional Supabase integration is not a complete live synchronization of every workflow.</p></section></div></main>`;
}
function shell(title, body) {
  const unread = S.notes.filter((n) => n.uid === ME.id && !n.read).length,
    cur = R.path.split('/')[2] || 'dashboard';
  return `<div class="app ${navOpen ? 'nav-open' : ''} ${ME.role === 'admin' ? 'admin-shell' : ''}"><aside class="side"><div class="brand"><img class="brand-logo" src="Image/Splashscreen_logo_transparent.png" alt="LEAP Internship Management System"></div>
${ME.role === 'admin' ? `<div class="side-profile"><div class="side-profile-avatar">${initials(ME.name)}</div><div><b>${esc(ME.name)}</b><small>${esc(ROLES[ME.role])}</small></div></div>` : ''}
<nav class="nav"><div class="sec">${esc(ROLES[ME.role])}</div>${NAV[ME.role].map(([p, l, i]) => `<a href="#/${ME.role}/${p}" class="${cur === p ? 'on' : ''}">${ico(i)}<span>${l}</span></a>`).join('')}</nav>
<div class="sidefoot">Limkokwing University of Creative Technology, Sierra Leone<br><a href="#/verify" style="color:#9ccbb5">${ico('qr', 'style="width:14px;height:14px;vertical-align:-2px"')} Verify a document</a><br><a href="#" data-a="reset" style="color:#8b9486">Reset demo data</a></div></aside>
<div class="main"><header class="top"><button class="burger" data-a="burger">${ico('menu')}</button><h1>${esc(title)}</h1>
${ME.role === 'admin' ? `<form class="admin-search" data-submit="adminSearch" role="search"><input type="search" name="q" aria-label="Search accounts" placeholder="Search accounts..." value="${R.path === '/admin/users' ? esc(R.q.q || '') : ''}"><button class="iconbtn" type="submit" aria-label="Search accounts">${ico('search')}</button></form>` : ''}
${ME.role === 'student' ? `<button class="net ${NET ? '' : 'off'}" data-a="net" title="Simulate losing your internet connection"><i></i>${NET ? 'Online' : 'Offline mode'}</button>` : ''}
<a class="iconbtn" href="#/notifications" title="Notifications">${ico('bell')}${unread ? `<span class="dot">${unread}</span>` : ''}</a>
<div class="chip"><div class="av">${initials(ME.name)}</div><div><b>${esc(ME.name)}</b><small>${esc(ROLES[ME.role])}</small></div></div><button class="iconbtn" data-a="logout" title="Log out">${ico('logout')}</button></header>
<div class="content">${body}</div>${siteFooter()}</div></div>`;
}
function parse() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [p, qs] = h.split('?');
  const q = {};
  (qs || '')
    .split('&')
    .filter(Boolean)
    .forEach((kv) => {
      const [k, v] = kv.split('=');
      q[k] = decodeURIComponent(v || '');
    });
  return { path: p, q };
}
function render() {
  R = parse();
  const app = $('#app');
  if (!app) return;
  if (splashActive) return;
  if (R.path === '/welcome' || (R.path === '/' && !ME)) {
    app.innerHTML = landingPage();
    window.scrollTo(0, 0);
    return;
  }
  if (R.path === '/about') {
    app.innerHTML = `<div class="public-info">${aboutPage()}${siteFooter()}</div>`;
    return;
  }
  if (R.path === '/verify') {
    app.innerHTML = verifyPage();
    return;
  }
  if (R.path === '/confirm-email') {
    app.innerHTML = confirmEmailPage();
    window.scrollTo(0, 0);
    return;
  }
  if (!ME) {
    app.innerHTML = `<div class="auth-page">${R.path === '/register' ? registerPage() : loginPage()}${siteFooter()}</div>`;
    return;
  }
  const parts = R.path.split('/').filter(Boolean);
  if (['coordinator', 'management'].includes(parts[0]) && ME.role === 'admin') {
    const page =
        parts[1] === 'dashboard'
          ? parts[0] === 'coordinator'
            ? 'operations'
            : 'overview'
          : parts[1] || 'dashboard',
      path = page === 'dashboard' || NAV.admin.some(([slug]) => slug === page) ? page : 'dashboard';
    go(`/admin/${path}${R.path.includes('?') ? '?' + R.path.split('?')[1] : ''}`);
    return;
  }
  if (parts[0] === 'notifications') {
    app.innerHTML = shell('Notifications', P['notifications'].fn());
    return;
  }
  if (parts[0] !== ME.role) {
    go(`/${ME.role}/dashboard`);
    return;
  }
  const key = parts[0] + '/' + (parts[1] || 'dashboard'),
    p = P[key];
  app.innerHTML = p
    ? shell(p.title, p.fn())
    : shell('Not found', `<div class="card">${empty('This page does not exist.')}</div>`);
  if (key === 'admin/users') loadLiveAccountRequests();
  window.scrollTo(0, 0);
}
function finishSplash() {
  if (!splashActive) return;
  if (splashTimer !== null) window.clearTimeout(splashTimer);
  splashTimer = null;
  splashActive = false;
  const path = location.hash.replace(/^#/, '').split('?')[0],
    publicRoute = ['/', '/login', '/welcome', '/about', '/verify', '/register', '/confirm-email'].includes(path);
  if (GOOGLE_REG && location.hash !== '#/register') location.hash = '#/register';
  else if (!GOOGLE_REG && !ME && !publicRoute) location.hash = '#/welcome';
  render();
  const email = $('#login-email');
  if (email) email.focus();
}
function startSplashScreen() {
  const app = $('#app');
  if (!app || splashActive) return;
  splashActive = true;
  app.innerHTML = `<main id="splash-screen" class="splash-screen" aria-label="Welcome to LEAP"><div class="splash-content"><div class="splash-stage"><div class="splash-scrim" aria-hidden="true"></div><div class="splash-frame" aria-hidden="true"><span class="splash-brandline"><span>LIMKOKWING UNIVERSITY OF CREATIVE TECHNOLOGY <em>·</em> SIERRA LEONE</span></span><span class="splash-rail">LEAP · INTERNSHIP MANAGEMENT SYSTEM</span><span class="splash-progress"><span></span></span></div><section id="splash-leap" class="splash-leap" aria-labelledby="splash-welcome"><div class="splash-leap-inner"><img class="splash-leap-logo" src="Image/Splashscreen_logo_transparent.png" alt="LEAP logo"><div class="splash-leap-copy"><h1 id="splash-welcome">Welcome to the Limkokwing Entrepreneurship Acceleration Platform</h1><p id="splash-loader" class="splash-loader" role="status"><span class="splash-spinner" aria-hidden="true"></span><span>Loading LEAP</span></p></div></div></section></div></div></main>`;
  splashTimer = window.setTimeout(finishSplash, SPLASH_DURATION_MS);
}
function landingReducedMotion() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function closeLandingNav() {
  const nav = $('#landing-nav'),
    header = $('.landing-header'),
    burger = $('.landing-burger');
  if (nav) nav.classList.remove('open');
  if (header) header.classList.remove('nav-open');
  if (burger) burger.setAttribute('aria-expanded', 'false');
}
function scrollToLandingTarget(id) {
  const target = id && document.getElementById(id);
  if (!target) return;
  const behavior = landingReducedMotion() ? 'auto' : 'smooth';
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ behavior, block: 'start' });
  } else {
    window.scrollTo(0, Math.max(0, target.getBoundingClientRect().top + window.scrollY - 92));
  }
}
A.landingScroll = (el) => {
  closeLandingNav();
  scrollToLandingTarget(el.dataset.target);
};
A.playGuide = (el) => {
  const box = (el && el.closest && el.closest('.landing-video')) || document.querySelector('.landing-video');
  if (!box) return;
  if (!box.querySelector('iframe')) {
    const frame = document.createElement('iframe');
    frame.className = 'landing-video-frame';
    frame.src = 'https://www.youtube-nocookie.com/embed/plOn7aZTK00?autoplay=1&rel=0&playsinline=1';
    frame.title = 'LEAP guide video';
    frame.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    frame.setAttribute('allowfullscreen', '');
    box.replaceChildren(frame);
    box.removeAttribute('aria-label');
  }
  if (typeof box.scrollIntoView === 'function') {
    box.scrollIntoView({ behavior: landingReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  }
  box.focus();
};
A.toggleLandingNav = (el) => {
  const nav = $('#landing-nav'),
    header = $('.landing-header');
  if (!nav) return;
  const open = !nav.classList.contains('open');
  nav.classList.toggle('open', open);
  if (header) header.classList.toggle('nav-open', open);
  el.setAttribute('aria-expanded', String(open));
};
A.landingTop = () => {
  closeLandingNav();
  window.scrollTo({ top: 0, behavior: landingReducedMotion() ? 'auto' : 'smooth' });
};
A.landingContact = (f) => {
  const name = V(f, 'name'),
    email = V(f, 'email'),
    message = V(f, 'message');
  if (name.length < 2) return toast('Enter your name so we know who we are replying to.', 'err');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Enter a valid email address.', 'err');
  if (message.length < 10) return toast('Add a little more detail to your message.', 'err');
  const subject = encodeURIComponent(`LEAP enquiry from ${name}`),
    body = encodeURIComponent(`${message}\n\nFrom: ${name}\nEmail: ${email}`);
  try {
    window.location.href = `mailto:${LEAP_CAMPUS_EMAIL}?subject=${subject}&body=${body}`;
  } catch (error) {}
  f.reset();
  toast('Your email app is opening with the message ready to send.', 'ok');
};
function loginPage() {
  const demo = [
    ['student1@leap.test', 'Student', 'Sahr Kobba'],
    ['admin@leap.test', 'LEAP Coordinator/Management', 'LEAP Coordinator/Management'],
    ['supervisor1@leap.test', 'Supervisor', 'Dr. Isatu Conteh'],
    ['host3@leap.test', 'Host', 'Salone Tech Hub'],
  ];
  return `<div class="login login-editorial"><section class="lhero auth-hero"><div class="auth-brand landing-brand"><img class="landing-brand-badge" src="Image/Badge.jpeg" alt="LEAP badge"><img class="landing-brand-name" src="Image/Badge_name.png" alt="Limkokwing Entrepreneurship Acceleration Platform, Sierra Leone"></div>
<div class="auth-title"><span class="auth-kicker">INTERNSHIP MANAGEMENT SYSTEM</span><h1>Your next chapter starts here.</h1><p>Learn. Contribute. Grow.</p>
<ul class="auth-points"><li><span class="auth-point-no">01</span><div><b>Placements with host organisations</b><span>Apply, confirm eligibility and begin your placement.</span></div></li><li><span class="auth-point-no">02</span><div><b>Weekly log book and reports</b><span>Record daily work and submit it for sign-off.</span></div></li><li><span class="auth-point-no">03</span><div><b>Assessments and verified results</b><span>Follow marks, feedback and final outcomes.</span></div></li></ul><a class="auth-explore" href="#/welcome">Explore the LEAP programme <span aria-hidden="true">→</span></a></div>
<button type="button" class="tutorial-trigger" data-a="tutorial">${ico('play')} Internship process tutorial</button>
<footer class="auth-footer"><span class="auth-footer-rule" aria-hidden="true"></span><b>Limkokwing University of Creative Technology</b><span>Freetown, Sierra Leone</span></footer></section>
<section class="lform"><div class="lbox"><span class="lbox-eyebrow">Secure sign in</span><h2>Welcome back</h2><p class="muted">Sign in to continue to LEAP.</p>
${liveAuthConfigured() ? `<button class="google-button" type="button" data-a="googleLogin"><span class="google-mark" aria-hidden="true">G</span>Continue with Google</button><div class="login-divider"><span>or sign in with email</span></div>` : ''}
<form data-submit="login"><label for="login-email">Email</label><input id="login-email" name="email" type="email" placeholder="you@leap.test" autocomplete="username" required><div class="login-password-heading"><label for="login-password">Password</label><button class="login-forgot" type="button" data-a="forgotPassword">Forgot password?</button></div><div class="password-field"><input id="login-password" name="password" type="password" placeholder="Password" autocomplete="current-password" required><button class="password-toggle" type="button" data-a="togglePassword" aria-controls="login-password" aria-label="Show password">Show</button></div><div class="actions"><button class="btn teal" style="width:100%;justify-content:center">Log in</button></div></form>
<p class="login-create">New to LEAP? <a href="#/register">Create an account or request access</a></p><div class="demo-heading"><label for="demo-account">Quick demo login</label></div><select id="demo-account" class="demo-select" data-change="demo"><option value="" selected disabled>Select an account</option>${demo.map((d) => `<option value="${d[0]}">${d[1]} — ${d[2]}</option>`).join('')}</select><p class="lbox-note">${ico('shield')}<span>${liveAuthConfigured() ? 'Secure sign-in with Supabase. Use your LEAP email and password.' : 'Demo workspace — your records stay in this browser.'}</span></p></div></section></div>`;
}
function registerPage() {
  const field = (name, label, type = 'text', required = true, attrs = '', wide = false) =>
      `<div class="register-field ${wide ? 'register-field-wide' : ''}"><label for="register-${name}">${label}${required ? ' *' : ''}</label><input id="register-${name}" name="${name}" type="${type}" ${attrs} ${required ? 'required' : ''}></div>`,
    area = (name, label, placeholder = '', required = false) =>
      `<div class="register-field register-field-wide"><label for="register-${name}">${label}${required ? ' *' : ''}</label><textarea id="register-${name}" name="${name}" placeholder="${placeholder}" ${required ? 'required' : ''}></textarea></div>`,
    rolePanel = (role, content) => `<section class="register-role-fields" data-register-role="${role}" hidden>${content}</section>`,
    hostOptions = S.hosts
      .filter((host) => host.status === 'active')
      .map((host) => `<option value="${host.id}">${esc(host.name)}</option>`)
      .join(''),
    ssoUser = GOOGLE_REG && GOOGLE_REG.email ? GOOGLE_REG : null,
    nameAttrs = ssoUser && ssoUser.name ? `value="${esc(ssoUser.name)}"` : '',
    emailAttrs = ssoUser ? `value="${esc(ssoUser.email)}" readonly aria-readonly="true"` : '',
    studentPasswords = ssoUser
      ? ''
      : `${field('pw', 'Password <span>(minimum 8 characters)</span>', 'password', true, 'minlength="8" autocomplete="new-password"')}${field('pwConfirm', 'Confirm password', 'password', true, 'minlength="8" autocomplete="new-password"', true)}`,
    coordinatorPasswords = ssoUser
      ? ''
      : `${field('coordPw', 'Password', 'password', true, 'minlength="8" autocomplete="new-password"')}${field('coordPwConfirm', 'Confirm password', 'password', true, 'minlength="8" autocomplete="new-password"')}`,
    hostPasswords = ssoUser
      ? ''
      : `${field('hostPw', 'Password (minimum 8 characters)', 'password', true, 'minlength="8" autocomplete="new-password"')}${field('hostPwConfirm', 'Confirm password', 'password', true, 'minlength="8" autocomplete="new-password"', true)}`,
    supervisorPasswords = ssoUser
      ? ''
      : `${field('supervisorPw', 'Password (minimum 8 characters)', 'password', true, 'minlength="8" autocomplete="new-password"')}${field('supervisorPwConfirm', 'Confirm password', 'password', true, 'minlength="8" autocomplete="new-password"', true)}`;
  return `<div class="register-page"><section class="register-hero auth-hero"><div class="auth-brand landing-brand"><img class="landing-brand-badge" src="Image/Badge.jpeg" alt="LEAP badge"><img class="landing-brand-name" src="Image/Badge_name.png" alt="Limkokwing Entrepreneurship Acceleration Platform, Sierra Leone"></div>
<div class="auth-title"><span class="auth-kicker">ACCOUNT REGISTRATION</span><h1>Begin your LEAP journey.</h1><p>Choose your account type and follow the steps for your role.</p></div>
<button type="button" class="tutorial-trigger" data-a="tutorial">${ico('play')} Internship process tutorial</button>
<footer class="auth-footer">Limkokwing University of Creative Technology<br><span>Freetown, Sierra Leone</span></footer></section>
<section class="register-form-panel"><div class="register-box"><div class="register-heading"><span class="register-step" id="register-step">ACCOUNT TYPE</span><h2 id="register-title">Create your account</h2><p id="register-description">Choose an account type to see its required information.</p></div>
<form data-submit="register" class="register-fields">
${ssoUser ? `<div class="register-sso register-field-wide">${ico('shield')}<div><b>Signed in with Google</b><span>${esc(ssoUser.email)}</span></div><button class="btn ghost sm" type="button" data-a="googleUseAnother">Use another account</button></div>` : `<button class="google-button register-google register-field-wide" type="button" data-a="googleRegister"><span class="google-mark" aria-hidden="true">G</span>Continue with Google</button><div class="login-divider register-field-wide"><span>or register with email</span></div>`}
<div class="register-field register-field-wide"><label for="register-accountType">Account type *</label><select id="register-accountType" name="accountType" data-change="registerAccountTypeChanged" required><option value="" selected disabled>Select account type</option><option value="student">Student — Limkokwing only</option><option value="coordinator">Coordinator</option><option value="supervisor">Academic Supervisor</option><option value="host">Host Organisation</option></select></div>
${liveAuthConfigured() ? '<p class="register-note register-field-wide">We email a confirmation link to the address you enter. Open it, then sign in with your password.</p>' : ''}
${rolePanel('student', `<div class="register-student-notice register-field-wide">${ico('shield')}<p><b>Limkokwing students only.</b> Student accounts are for Limkokwing University of Creative Technology students. Your university number is <b>90500</b> followed by the last 4 digits of your student ID — 9 digits in total.</p></div>
<div class="register-field"><label for="register-name">Full name *</label><input id="register-name" name="name" autocomplete="name" ${nameAttrs} required></div><div class="register-field"><label for="register-email">Email address *</label><input id="register-email" name="email" type="email" autocomplete="email" ${emailAttrs} required></div>
<div class="register-field"><label for="register-no">Limkokwing university number *</label><input id="register-no" name="no" type="text" inputmode="numeric" pattern="90500[0-9]{4}" minlength="9" maxlength="9" title="Enter 90500 followed by the last 4 digits of your student ID" aria-describedby="register-no-hint" data-input="studentNumber" required><p class="register-field-hint" id="register-no-hint">90500 + the last 4 digits of your student ID (for example 905001234).</p></div>
<div class="register-field"><label for="register-faculty">Faculty/Department *</label><select id="register-faculty" name="faculty" data-change="facultyChanged" required><option value="" selected disabled>Select faculty/department</option>${FACULTY_PROGRAMMES.map(([name]) => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}</select></div>
<div class="register-field"><label for="register-prog">Programme of study *</label><select id="register-prog" name="prog" data-change="programmeChanged" required disabled><option value="" selected disabled>Select faculty first</option></select></div><div class="register-field"><label for="internshipType">Programme type *</label><select id="internshipType" name="internshipType" data-change="internshipTypeChanged" required><option value="" selected disabled>Select type</option><option value="Diploma">Diploma</option><option value="Degree">Degree</option></select></div>
<div class="register-field"><label for="register-semester">Internship semester *</label><select id="register-semester" name="semester" required disabled><option value="" selected disabled>Choose programme type first</option></select></div>
${studentPasswords}`)}
${rolePanel('coordinator', `${field('coordinatorName', 'Full name')}${field('coordinatorEmail', 'Official Limkokwing email', 'email', true, emailAttrs)}${field('coordinatorStaffId', 'Staff ID')}${field('coordinatorPhone', 'Phone number', 'tel')}${field('coordinatorFacultyDepartment', 'Faculty or department')}${field('coordinatorJobTitle', 'Job title')}${coordinatorPasswords}${area('accessScope', 'Access scope (optional)', 'Faculties or programmes this coordinator manages')}<p class="register-note register-field-wide">Placements, accounts and student assignments are managed from the coordinator dashboard.</p>`)}
${rolePanel('supervisor', `${field('academicName', 'Full name')}${field('academicEmail', 'Official Limkokwing email', 'email', true, emailAttrs)}${field('academicStaffId', 'Staff ID')}${field('academicPhone', 'Phone number', 'tel')}${field('academicFaculty', 'Faculty')}${field('academicDepartment', 'Department')}${field('academicJobTitle', 'Job title or academic rank')}${area('programmes', 'Programmes supervised', 'Enter one or more programmes, separated by commas', true)}${supervisorPasswords}<p class="register-note register-field-wide">Student assignments are managed by the coordinator after account approval.</p>`)}
${rolePanel('host', `${ssoUser || liveAuthConfigured() ? '' : `<div class="register-field"><label for="register-organizationMode">Organisation *</label><select id="register-organizationMode" name="organizationMode" data-change="registerHostModeChanged" required><option value="new" selected>Create a new organisation</option><option value="existing" ${hostOptions ? '' : 'disabled'}>Join an existing organisation</option></select></div>
<div class="register-field" data-register-existing-host hidden><label for="register-existingHostId">Existing organisation *</label><select id="register-existingHostId" name="existingHostId" disabled><option value="" selected disabled>Select organisation</option>${hostOptions}</select></div>`}
<div class="register-role-fields register-field-wide" data-register-new-host><div class="register-fields">${field('organizationName', 'Organisation name')}${field('sector', 'Industry or sector')}${field('organizationEmail', 'Organisation email', 'email')}${field('organizationPhone', 'Organisation phone', 'tel')}${field('address', 'Physical address', 'text', true, '', true)}${field('registrationNumber', 'Business registration number (optional)', 'text', false)}</div></div>
<h3 class="register-subheading register-field-wide">Contact person</h3>${field('hostContactName', 'Full name')}${field('hostContactTitle', 'Job title')}${field('hostContactEmail', 'Email address', 'email', true, emailAttrs)}${field('hostContactPhone', 'Phone number', 'tel')}${hostPasswords}<p class="register-note register-field-wide">Your account is created after the administrator approves this request. You will sign in with the email and password you enter here. Assigned students and placements are managed by the coordinator. Multiple contact users may join one organisation.</p>`)}
<div class="register-actions"><button class="btn teal" data-register-submit disabled>Create account</button><a class="register-back" href="#/login">Already have an account? <b>Log in</b></a></div></form></div></section></div>`;
}
function confirmEmailPage() {
  const email = R.q.email || '',
    role = R.q.role || '',
    review = role === 'host' || role === 'supervisor';
  return `<div class="lform" style="min-height:100vh;background:var(--bg)"><div class="lbox" style="max-width:560px"><div class="brand" style="padding:0 0 16px;color:var(--navy2)"><div class="logo">L</div><div><b>Confirm your email</b><small style="color:var(--mut)">LEAP Internship Management System</small></div></div>
<div class="card"><h2 style="margin-top:0">Check your inbox</h2><p>We sent a confirmation link to <b>${esc(email || 'your email address')}</b>. Open it to confirm your address and finish creating your account.</p><p class="sm muted">The email can take a minute to arrive. Check your spam folder if you do not see it.</p><p class="sm muted">${review ? 'After you confirm your address, a coordinator still has to approve your request before you can sign in.' : 'Once confirmed, sign in with the email and password you chose.'}</p><div class="actions"><button class="btn teal" type="button" data-a="resendconfirmation" data-email="${esc(email)}">Resend confirmation email</button><a class="btn ghost" href="#/login">Back to login</a></div></div></div></div>`;
}
function verifyPage() {
  const c = (R.q.c || '').toUpperCase();
  let found = null,
    kind = '';
  if (c) {
    const p = S.placements.find((p) => p.code === c);
    if (p) {
      found = p;
      kind = 'letter';
    } else {
      const e = Object.entries(S.results).find(([id, r]) => r.cert === c && r.status === 'published');
      if (e) {
        found = S.placements.find((p) => p.id === +e[0]);
        kind = 'certificate';
      }
    }
  }
  let body = '';
  if (c && !found)
    body = `<div class="card" style="border-color:var(--red-line);background:var(--red-soft)">${ico('x', 'style="width:28px;height:28px;stroke:var(--red)"')}<h2 style="color:var(--red)">No genuine document found</h2><p class="muted">The code ${esc(c)} does not match any document issued by this system.</p></div>`;
  else if (found) {
    const a = appOfPl(found),
      s = U(a.studentId);
    const r = S.results[found.id];
    body = `<div class="card" style="border-color:var(--accent-line);background:var(--accent-soft)">${ico('shield', 'style="width:30px;height:30px;stroke:var(--accent)"')}<h2 style="color:var(--accent)">Genuine ${kind === 'letter' ? 'introduction letter' : 'internship certificate'}</h2>${tbl(['Detail', 'Value'], [['Student', esc(s.name) + ' (' + esc(s.no) + ')'], ['Programme', esc(s.prog)], ['Host organisation', esc(H(found.hostId).name)], ['Internship period', fmtD(found.start) + ' to ' + fmtD(found.end)], kind === 'certificate' ? ['Results', `Practical Internship: ${grade(r.practical)} (${r.practical}%), Internship Report: ${grade(r.report)} (${r.report}%)`] : ['Placement status', badge(found.status)]])}</div>`;
  }
  return `<div class="lform" style="min-height:100vh;background:var(--bg)"><div class="lbox" style="max-width:560px"><div class="brand" style="padding:0 0 16px;color:var(--navy2)"><div class="logo">L</div><div><b>Document verification</b><small style="color:var(--mut)">LEAP Internship Management System</small></div></div>
<form data-submit="verify" class="card"><label style="margin-top:0">Verification code</label><div class="actions" style="margin-top:6px"><input name="c" placeholder="e.g. LTR1A2B3C4D5E6F7" value="${esc(c)}" style="flex:1"><button class="btn teal">Verify</button></div></form>${body}<p class="sm"><a href="#${ME ? '/' : '/login'}">&larr; Back to ${ME ? 'dashboard' : 'login'}</a></p></div></div>`;
}
/* notifications */
pg('notifications', 'Notifications', () => {
  const rows = S.notes.filter((n) => n.uid === ME.id);
  return `<div class="card"><div class="hd"><h2>Your notifications</h2><button class="btn ghost sm" data-a="readall">Mark all as read</button></div>${rows.length ? rows.map((n) => `<div class="notif ${n.read ? 'read' : ''}"><i></i><div style="flex:1"><a href="#${n.link || '/'}" data-a="read" data-id="${n.id}" style="color:inherit"><b>${esc(n.msg)}</b></a><div class="sm muted">${fmtDT(n.at)}</div></div></div>`).join('') : empty('No notifications yet.', 'bell')}</div>`;
});
/* ================= core actions ================= */
Object.assign(A, {
  tutorial() {
    tutorialStep = 0;
    renderTutorial();
  },
  tutorialPrev() {
    tutorialStep = Math.max(0, tutorialStep - 1);
    renderTutorial();
  },
  tutorialNext() {
    tutorialStep = Math.min(TUTORIAL.length - 1, tutorialStep + 1);
    renderTutorial();
  },
  studentNumber(el) {
    const digits = el.value.replace(/\D/g, '').slice(0, 9);
    if (el.value !== digits) el.value = digits;
  },
  registerAccountTypeChanged(el) {
    const form = el.form,
      role = el.value;
    if (!form) return;
    form.querySelectorAll('[data-register-role]').forEach((section) => {
      const active = section.dataset.registerRole === role;
      section.hidden = !active;
      section.querySelectorAll('input,select,textarea').forEach((control) => {
        control.disabled = !active;
      });
    });
    const copy = {
      student: ['STUDENT ACCOUNT', 'Create your student account', 'Limkokwing students register directly with their university number. Registry confirms credits and fee status after registration.', 'Create student account'],
      coordinator: ['COORDINATOR ACCOUNT', 'Create your coordinator account', 'Coordinators can register directly. Placement and account tools are available as soon as the account is created.', 'Create coordinator account'],
      supervisor: ['SUPERVISOR REQUEST', 'Request a supervisor account', 'An administrator must verify and approve this request before an invitation is sent.', 'Submit for administrator review'],
      host: ['HOST ORGANISATION REQUEST', 'Request a host account', 'An administrator must verify and approve this request. Choose the password you will use to sign in once it is approved.', 'Submit for administrator review'],
    }[role];
    if (copy) {
      document.getElementById('register-step').textContent = copy[0];
      document.getElementById('register-title').textContent = copy[1];
      document.getElementById('register-description').textContent = copy[2];
      const submit = form.querySelector('[data-register-submit]');
      submit.textContent = copy[3];
      submit.disabled = false;
    }
    if (role === 'student') {
      A.internshipTypeChanged(form.elements.internshipType);
      form.elements.prog.disabled = !form.elements.faculty.value;
    }
    if (role === 'host') A.registerHostModeChanged(form.elements.organizationMode);
  },
  registerHostModeChanged(el) {
    if (!el) return;
    const form = el.form,
      isNew = el.value === 'new',
      newFields = form.querySelector('[data-register-new-host]'),
      existingFields = form.querySelector('[data-register-existing-host]'),
      newHostSelect = form.elements.existingHostId;
    if (!newFields || !existingFields) return;
    newFields.hidden = !isNew;
    existingFields.hidden = isNew;
    newFields.querySelectorAll('input,select,textarea').forEach((control) => {
      control.disabled = !isNew;
    });
    newHostSelect.disabled = isNew;
  },
  facultyChanged(el) {
    const form = el.form;
    if (!form) return;
    const programmes = FACULTY_PROGRAMMES.find(([name]) => name === el.value)?.[1] || [],
      prog = form.elements.prog;
    if (!prog) return;
    prog.innerHTML = `<option value="" selected disabled>${programmes.length ? 'Select programme' : 'Select faculty first'}</option>${programmes.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}`;
    prog.disabled = !programmes.length;
    const type = form.elements.internshipType;
    if (type) {
      type.value = '';
      A.internshipTypeChanged(type);
    }
  },
  programmeChanged(el) {
    const form = el.form;
    if (!form) return;
    const type = form.elements.internshipType;
    if (!type) return;
    const next = /^Diploma/i.test(el.value) ? 'Diploma' : 'Degree';
    if (el.value && type.value !== next) {
      type.value = next;
      A.internshipTypeChanged(type);
    }
  },
  internshipTypeChanged(el) {
    const semester = document.getElementById('register-semester');
    if (!semester) return;
    if (!el.value) {
      semester.disabled = true;
      semester.innerHTML = '<option value="" selected disabled>Choose programme type first</option>';
      return;
    }
    const options = el.value === 'Diploma' ? [['4', 'Semester 4']] : [['6', 'Semester 6'], ['8', 'Semester 8']];
    semester.disabled = false;
    semester.innerHTML = `<option value="" selected disabled>Select semester</option>${options.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}`;
  },
  async googleRegister() {
    const auth = window.LEAP_SUPABASE_AUTH;
    if (!liveAuthConfigured() || !/^https?:$/.test(location.protocol) || !auth || typeof auth.beginOAuth !== 'function') {
      toast('Google sign-up is not configured in this demo. Use the email registration form instead.', 'err');
      return;
    }
    try {
      await auth.beginOAuth('google', { redirectTo: location.origin + location.pathname });
    } catch (error) {
      toast(error.message || 'Google sign-up is unavailable right now. Use the email registration form instead.', 'err');
    }
  },
  async googleUseAnother() {
    await window.LEAP_SUPABASE_AUTH.signOut().catch(() => {});
    GOOGLE_REG = null;
    go('/register');
    render();
    toast('Choose the Google account you want to register with.', 'ok');
  },
  async googleLogin() {
    const auth = window.LEAP_SUPABASE_AUTH;
    if (!liveAuthConfigured() || !/^https?:$/.test(location.protocol) || !auth || typeof auth.beginOAuth !== 'function') {
      toast('Google sign-in is not configured in this demo. Use the email login form.', 'err');
      return;
    }
    try {
      await auth.beginOAuth('google', { redirectTo: location.origin + location.pathname });
    } catch (error) {
      toast(error.message || 'Google sign-in is unavailable right now. Try again.', 'err');
    }
  },
  forgotPassword() {
    toast('Password recovery is not configured in this demo. Contact your LEAP administrator.', 'err');
  },
  async resendconfirmation(el) {
    const email = (el.dataset.email || '').toLowerCase();
    if (!email) return toast('Enter the email address you registered with.', 'err');
    if (el.disabled) return;
    el.disabled = true;
    try {
      await window.LEAP_SUPABASE_AUTH.resendConfirmation(email);
      if (el.dataset.closemodal) closeModal();
      toast(`Confirmation email sent to ${email}.`, 'ok');
    } catch (error) {
      toast(error.message || 'We could not resend the confirmation email.', 'err');
    } finally {
      el.disabled = false;
    }
  },
  togglePassword(el) {
    const input = document.getElementById(el.getAttribute('aria-controls'));
    if (!input) return;
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    el.textContent = visible ? 'Hide' : 'Show';
    el.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  },
  async login(f) {
    const e = V(f, 'email').toLowerCase(),
      p = f.elements.password.value,
      u = S.users.find((x) => x.email === e);
    if (u && u.status === 'active' && u.pw === p) {
      ME = u;
      try {
        localStorage.setItem(SKEY, u.id);
      } catch (x) {}
      audit('login', u.email);
      save();
      go(`/${u.role}/dashboard`);
      render();
      toast('Welcome, ' + firstName(u.name), 'ok');
      return;
    }
    if ((!u || !u.pw) && liveAuthConfigured()) {
      const submit = f.querySelector('button.btn.teal'),
        label = submit ? submit.textContent : '';
      if (submit) {
        submit.disabled = true;
        submit.textContent = 'Signing in…';
      }
      try {
        const liveUser = await signInLiveAccount(e, p);
        if (liveUser) finishLiveLogin(liveUser);
        return;
      } catch (error) {
        if (submit) {
          submit.disabled = false;
          submit.textContent = label;
        }
        if (error && /email not confirmed/i.test(error.message || '')) {
          confirmEmailPrompt(e);
          return;
        }
        toast(
          u && !u.pw
            ? 'This account was created with Google. Use "Continue with Google" above to sign in.'
            : error && error.status === 400
              ? 'Incorrect email or password, or the account is disabled.'
              : (error && error.message) ||
                  'LEAP sign-in is unavailable. Demo accounts still work offline.',
          'err',
        );
        return;
      }
    }
    const pendingRequest = S.accountRequests.find(
      (r) => r.email.toLowerCase() === e && ['pending', 'invited'].includes(r.status),
    );
    if (u && u.status === 'invited')
      return toast('Your account has been approved but not activated yet. Ask the coordinator to activate it.', 'err');
    if (pendingRequest)
      return toast('Your account request is still awaiting administrator approval. You can log in once it is approved.', 'err');
    toast(
      u && !u.pw
        ? 'This account was created with Google. Use "Continue with Google" to sign in.'
        : 'Incorrect email or password, or the account is disabled.',
      'err',
    );
  },
  demo(el) {
    if (!el.value) return;
    const u = S.users.find((x) => x.email === el.value);
    if (!u || u.status !== 'active') {
      toast('This demo account is unavailable.', 'err');
      return;
    }
    ME = u;
    try {
      localStorage.setItem(SKEY, u.id);
    } catch (x) {}
    go(`/${u.role}/dashboard`);
    render();
  },
  logout() {
    audit('logout');
    ME = null;
    if (window.LEAP_SUPABASE_AUTH) window.LEAP_SUPABASE_AUTH.signOut().catch(() => {});
    try {
      localStorage.removeItem(SKEY);
    } catch (e) {}
    save();
    go('/login');
    render();
  },
  register(f) {
    const role = V(f, 'accountType'),
      emailValid = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      phoneValid = (value) => {
        const digits = value.replace(/\D/g, '');
        return /^\+?[0-9][0-9\s().-]*$/.test(value) && digits.length >= 7 && digits.length <= 15;
      },
      parseList = (value) => [...new Set(String(value || '').split(/[,\n]/).map((item) => item.trim()).filter(Boolean))],
      requestIsOpen = (request) => ['pending', 'invited'].includes(request.status),
      duplicateEmail = (email) =>
        S.users.some((user) => user.email.toLowerCase() === email) ||
        S.accountRequests.some((request) => request.email.toLowerCase() === email && requestIsOpen(request));
    if (!['student', 'coordinator', 'supervisor', 'host'].includes(role))
      return toast('Choose an account type before continuing.', 'err');
    if (GOOGLE_REG && GOOGLE_REG.email) return registerGoogleAccount(f, role);
    if (liveAuthConfigured()) return registerLiveEmailAccount(f, role);

    if (role === 'student') {
      const name = V(f, 'name').trim(),
        email = V(f, 'email').trim().toLowerCase(),
        studentNumber = V(f, 'no').trim(),
        internshipType = V(f, 'internshipType'),
        semester = +V(f, 'semester'),
        faculty = V(f, 'faculty'),
        programme = V(f, 'prog').trim(),
        password = f.elements.pw.value;
      if (!name || !emailValid(email) || !faculty || !programme)
        return toast('Complete your name, valid email address, faculty/department and programme of study.', 'err');
      if (!/^90500\d{4}$/.test(studentNumber))
        return toast('Enter your Limkokwing number as 90500 followed by the last 4 digits of your student ID (9 digits in total).', 'err');
      if (!['Diploma', 'Degree'].includes(internshipType))
        return toast('Choose Diploma or Degree before creating your account.', 'err');
      if (
        (internshipType === 'Diploma' && semester !== 4) ||
        (internshipType === 'Degree' && ![6, 8].includes(semester))
      )
        return toast('Choose semester 4 for Diploma, or semester 6 or 8 for Degree.', 'err');
      if (password.length < 8 || password !== f.elements.pwConfirm.value)
        return toast('Use a password of at least 8 characters and enter it the same way twice.', 'err');
      if (duplicateEmail(email) || S.users.some((user) => user.no === studentNumber))
        return toast('An account or request with this email or student number already exists.', 'err');
      const account = {
        id: Math.max(0, ...S.users.map((user) => +user.id || 0)) + 1,
        name,
        email,
        role: 'student',
        pw: password,
        status: 'active',
        no: studentNumber,
        faculty,
        prog: programme,
        semester,
        internshipType,
        credits: 0,
        fees: false,
        academicIssues: false,
        gradeEligible: true,
      };
      S.users.push(account);
      audit('student_registered', email);
      save();
      toast('Student account created. You can log in now.', 'ok');
      go('/login');
      return;
    }

    const prefix = role === 'coordinator' ? 'coordinator' : role === 'supervisor' ? 'academic' : 'hostContact',
      name = V(f, role === 'host' ? 'hostContactName' : `${prefix}Name`).trim(),
      email = V(f, role === 'host' ? 'hostContactEmail' : `${prefix}Email`).trim().toLowerCase(),
      phone = V(f, role === 'host' ? 'hostContactPhone' : `${prefix}Phone`).trim(),
      jobTitle = V(f, role === 'host' ? 'hostContactTitle' : `${prefix}JobTitle`).trim();
    if (!name || !emailValid(email) || !phoneValid(phone) || !jobTitle)
      return toast('Enter the required full name, valid email, phone number and job title.', 'err');
    if (duplicateEmail(email))
      return toast('An account or request already uses this email address.', 'err');
    const hostPassword = role === 'host' ? f.elements.hostPw.value : '';
    if (role === 'host' && (hostPassword.length < 8 || hostPassword !== f.elements.hostPwConfirm.value))
      return toast('Use a password of at least 8 characters and enter it the same way twice.', 'err');

    if (role === 'coordinator') {
      const staffId = V(f, 'coordinatorStaffId').trim(),
        facultyDepartment = V(f, 'coordinatorFacultyDepartment').trim(),
        accessScope = parseList(V(f, 'accessScope')),
        password = f.elements.coordPw.value;
      if (!staffId || !facultyDepartment)
        return toast('Enter your Staff ID and faculty or department.', 'err');
      if (password.length < 8 || password !== f.elements.coordPwConfirm.value)
        return toast('Use a password of at least 8 characters and enter it the same way twice.', 'err');
      if (
        S.users.some((user) => user.staffId && user.staffId.toLowerCase() === staffId.toLowerCase()) ||
        S.accountRequests.some(
          (existing) =>
            requestIsOpen(existing) &&
            existing.staffId &&
            existing.staffId.toLowerCase() === staffId.toLowerCase(),
        )
      )
        return toast('That Staff ID is already assigned or awaiting review.', 'err');
      const account = {
        id: Math.max(0, ...S.users.map((user) => +user.id || 0)) + 1,
        name,
        email,
        role: 'admin',
        pw: password,
        status: 'active',
        phone,
        jobTitle,
        staffId,
        facultyDepartment,
        accessScope,
      };
      S.users.push(account);
      audit('coordinator_registered', email);
      save();
      toast('Coordinator account created. You can log in now.', 'ok');
      go('/login');
      return;
    }

    const request = {
      id: Math.max(0, ...S.accountRequests.map((item) => +item.id || 0)) + 1,
      role,
      name,
      email,
      phone,
      jobTitle,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    if (role === 'supervisor') {
      request.staffId = V(f, 'academicStaffId').trim();
      request.faculty = V(f, 'academicFaculty').trim();
      request.department = V(f, 'academicDepartment').trim();
      request.programmes = parseList(V(f, 'programmes'));
      if (!request.staffId || !request.faculty || !request.department || !request.programmes.length)
        return toast('Complete your Staff ID, faculty, department and supervised programmes.', 'err');
    } else {
      const isNew = V(f, 'organizationMode') === 'new';
      if (isNew) {
        request.organizationName = V(f, 'organizationName').trim();
        request.sector = V(f, 'sector').trim();
        request.organizationEmail = V(f, 'organizationEmail').trim().toLowerCase();
        request.organizationPhone = V(f, 'organizationPhone').trim();
        request.address = V(f, 'address').trim();
        request.registrationNumber = V(f, 'registrationNumber').trim();
        if (
          !request.organizationName ||
          !request.sector ||
          !emailValid(request.organizationEmail) ||
          !phoneValid(request.organizationPhone) ||
          !request.address
        )
          return toast('Complete the organisation details with valid email and phone values.', 'err');
        if (
          S.hosts.some(
            (host) =>
              host.name.toLowerCase() === request.organizationName.toLowerCase() ||
              host.email.toLowerCase() === request.organizationEmail,
          ) ||
          S.accountRequests.some(
            (existing) =>
              requestIsOpen(existing) &&
              existing.role === 'host' &&
              ((existing.organizationName || '').toLowerCase() === request.organizationName.toLowerCase() ||
                (existing.organizationEmail || '').toLowerCase() === request.organizationEmail),
          )
        )
          return toast('That organisation already exists or has a pending request. Choose it from the list instead.', 'err');
      } else {
        const existingHost = H(+V(f, 'existingHostId'));
        if (!existingHost || existingHost.status !== 'active')
          return toast('Choose an active host organisation.', 'err');
        request.hostId = existingHost.id;
      }
    }
    if (role === 'host') request.pw = hostPassword;
    if (request.staffId) {
      const duplicateStaffId =
        S.users.some((user) => user.staffId && user.staffId.toLowerCase() === request.staffId.toLowerCase()) ||
        S.accountRequests.some(
          (existing) =>
            requestIsOpen(existing) &&
            existing.staffId &&
            existing.staffId.toLowerCase() === request.staffId.toLowerCase(),
        );
      if (duplicateStaffId) return toast('That Staff ID is already assigned or awaiting review.', 'err');
    }
    S.accountRequests.push(request);
    audit('account_request_submitted', `${role}: ${email}`);
    save();
    toast(
      role === 'host'
        ? 'Request submitted. Once the administrator approves it, log in with the email and password you chose.'
        : 'Request submitted. An administrator will review it; you will be able to sign in once approved.',
      'ok',
    );
    go('/login');
  },
  verify(f) {
    go('/verify?c=' + encodeURIComponent(V(f, 'c').toUpperCase()));
  },
  close() {
    closeModal();
  },
  bg(el, e) {
    if (e.target === el) closeModal();
  },
  burger() {
    navOpen = !navOpen;
    render();
  },
  reset(el, e) {
    e.preventDefault();
    if (confirm('Reset all demo data and log out?')) {
      resetDemo();
      go('/login');
      render();
      toast('Demo data reset.', 'ok');
    }
  },
  read(el) {
    const n = S.notes.find((x) => x.id === +el.dataset.id);
    if (n) {
      n.read = true;
      save();
    }
  },
  readall() {
    S.notes.filter((n) => n.uid === ME.id).forEach((n) => (n.read = true));
    save();
    render();
  },
  net() {
    NET = !NET;
    if (NET) {
      const q = S.logs.filter((l) => l.sync);
      q.forEach((l) => {
        l.sync = false;
        const p = S.placements.find((x) => x.id === l.pid);
        if (p && p.supId)
          notify(p.supId, `${ME.name} submitted a daily diary entry for ${fmtD(l.date)}`, '/supervisor/students');
      });
      save();
      if (q.length) toast(`Back online: ${q.length} saved entr${q.length > 1 ? 'ies' : 'y'} synced.`, 'ok');
      else toast('Back online.', 'ok');
      if (typeof A.syncPendingLocations === 'function')
        A.syncPendingLocations().then((count) => {
          if (count) toast(`${count} queued location record${count === 1 ? '' : 's'} securely synced.`, 'ok');
        });
    } else toast('Offline mode: your entries will be saved on this device and synced later.');
    render();
  },
});
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const f = A[el.dataset.a];
  if (!f) return;
  const backdropClick = el.dataset.a === 'bg' && e.target !== el;
  if (!backdropClick && (el.tagName !== 'A' || el.dataset.a === 'reset')) e.preventDefault();
  f(el, e);
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-submit]');
  if (!f) return;
  e.preventDefault();
  const fn = A[f.dataset.submit];
  if (fn) fn(f, e);
});
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  if (el && A[el.dataset.input]) A[el.dataset.input](el, e);
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el && A[el.dataset.change]) A[el.dataset.change](el, e);
});
window.addEventListener('hashchange', () => {
  navOpen = false;
  render();
  if (window.LEAP_LIVE) window.LEAP_LIVE.maybeRefresh();
});
