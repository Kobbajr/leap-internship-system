# LEAP Internship Management System

Browser-based internship management prototype for Limkokwing University of Creative Technology, Sierra Leone. It keeps the existing seeded demo accounts and sample records and runs without a server.

The shared footer links to the About page and the existing internship tutorial. Contact details and published Privacy Policy or Terms of Service pages are not included in this project, so the footer identifies them as unavailable rather than linking to placeholders.

## Run the demo

Open `index.html` in a modern browser. The splash screen shows the Limkokwing University logo, then the LEAP logo and welcome message, before leading to login after seven seconds. Choose **Skip intro** to go straight to login. Choose an account from **Quick demo login**. Demo accounts use the password `Password@123`, except the coordinator account, which uses `Admin@123`.

| Role | Demo email |
|---|---|
| Student | `student1@leap.test` |
| LEAP Coordinator/Management | `admin@leap.test` |
| Supervisor | `supervisor1@leap.test` |
| Host organisation | `host3@leap.test` |

Use **Reset demo data** in the coordinator menu to restore the seeded local data. This only resets this browser's demo data; it does not change a Supabase project.

## Account registration and workflow

The registration form starts with a required account-type selector for Student, Coordinator, Academic Supervisor, and Host Organisation. Students register directly with a nine-digit student number beginning with `90500`, a password confirmation, and the unchanged semester rules: Diploma semester 4; Degree semester 8. Coordinator, supervisor, and host submissions are stored as pending requests in the local demo. An administrator reviews each request and sends an invitation; the requested role alone never grants access. Invited staff remain locked until they accept and the coordinator activates them. Supervisors' student assignments and hosts' placements are managed by the coordinator. Multiple host contacts can request access to the same organisation.

The browser demo stores pending account requests in this browser's `localStorage`, so they are not shared across browsers or devices.

### Live Supabase accounts

`js/config.js` points at the live Supabase project. Registration and sign-in use the email forms; the Google buttons were removed. If a Google OAuth return is still in flight, the create-account form pre-fills and locks the verified email. The applicant still chooses a role:

- **Student** and **Coordinator** — `leap_register_self` creates an active profile immediately (no password needed, Supabase Auth owns the credential) and signs the user in.
- **Academic Supervisor** and **Host Organisation** — `leap_submit_account_request` stores a pending application and signs the user out. A coordinator approves or declines it from the **Users** page in the admin area; approval creates the supervisor profile or the host organisation plus host profile.

Database changes live in `supabase/migrations/` (`20261201120000_google_registration.sql` contains the request table and RPCs). The anonymous API key in `js/config.js` is safe to publish; the service-role key and Google client secret are not stored in this repository.

## GitHub Codespaces

`.devcontainer/devcontainer.json` starts `npm start` on port 8088 and forwards it, so opening the repository in a Codespace previews the app automatically. Without Codespaces, run `npm start` and open `http://localhost:8088`, or simply open `index.html` for the demo-only experience.

The demo supports application eligibility checks, placement requests and host responses, date-based daily diary entries with supervisor review, report and supporting-document uploads, messaging, student GPS check-ins, supervisor site visits, coordinator location history, assessments, and results. GPS is requested only after a student check-in, diary submission, or supervisor visit action; browser permission is required and there is no background tracking. Browser GPS requires a secure origin (HTTPS or localhost); it may be unavailable when opening the app directly as a `file://` page. The coordinator history includes student, supervisor, host, date, and map filters. Map tiles are embedded from OpenStreetMap. The internship-report workflow includes a structured HTML template that can be downloaded and completed in a document editor. The login and registration pages link to a narrated internship walkthrough. It uses browser speech synthesis; no video file is included. Add a video asset later by replacing or extending the tutorial modal in `js/shell.js`.

Demo records are stored in browser `localStorage`. Uploaded report and supporting files are kept in browser `IndexedDB`; seeded historical report entries contain filenames only, not file contents. Attach a new file to view or download its stored copy. The location demo point is clearly identified as a Freetown sample, not the user's location, and is never presented as verified.

## Project files

| File | Purpose |
|---|---|
| `index.html` | Page shell and script load order |
| `css/style.css` | Responsive layouts and application styling |
| `Image/Logo.jpeg` | Limkokwing University logo shown first on the splash screen and used by the authentication background |
| `Image/Splashscreen_logo_transparent.png` | Transparent LEAP mark shown in the full-screen splash and shared dashboard sidebar |
| `Image/Badge_Transparent.png` | Transparent white LEAP mark used in the footer; derived from `Image/Badge.jpeg`, which remains unchanged |
| `Image/Badge_name.png` | Limkokwing Entrepreneurship Acceleration Platform wordmark shown below the footer logo and in authentication branding |
| `js/helpers.js` | Demo data, storage helpers, eligibility rules, and grading calculations |
| `js/shell.js` | Login, role-based account requests/student signup, routing, shared footer, About page, actions, and narrated tutorial |
| `js/student.js` | Student applications, daily diary, report, and results workflows |
| `js/staff.js` | Coordinator, supervisor, host, and lecturer workflows |
| `js/engagement.js` | Role-scoped messaging, location check-ins, and local file storage |
| `js/supabase.js` | Optional authenticated Supabase REST bridge and staff-invitation client |
| `supabase/functions/invite-staff/index.ts` | Coordinator-authorized server-side staff invitation endpoint |
| `supabase/migrations/20261125190000_leap_core_rls.sql` | Optional schema, eligibility enforcement, storage setup, and row-level policies |
| `supabase/migrations/20261125203000_role_secure_gps_checkins.sql` | Placement-linked GPS records, supervisor visits, and scoped location RLS |
| `tests/ui_test.js` | Browser UI regression tests |

Run the UI tests from the project folder with `node tests\ui_test.js` (requires `jsdom` to be installed in the environment).

## Optional Supabase configuration

The demo remains local by default. Live sign-in and the messages/location bridge are enabled by filling the project URL and **publishable** key in `js/config.js`. The sign-in client lives in `js/auth.js` and authenticates against Supabase Auth (`/auth/v1/token?grant_type=password`), keeping the session in `localStorage` under `leap_sb_session_v1` and refreshing it before expiry. Never put a service-role key in frontend code.

Login works in two layers:

1. A seeded demo email and password (the accounts listed under **Quick demo login**) signs in against the browser's `localStorage` and never contacts Supabase.
2. Any other email attempts live Supabase Auth. On success the app calls `rpc/leap_my_profile`, mirrors the profile into the local demo store with its Supabase `profileId`, and opens the dashboard for that role. Invited, disabled, or profile-less accounts are rejected. Logging out clears both the local session and the Supabase session.

To set up a live project, apply the migrations in `supabase/migrations` in timestamp order, deploy the `invite-staff` function, and fill `js/config.js`. The messages and location bridge then requires each participating live account to map to its Supabase profile UUID via `profileId`; GPS writes also require one unambiguous active Supabase placement. Demo accounts have no `profileId`, so their messages and GPS check-ins stay local even with a live project configured. Applications, placements, diary submissions, reports, and grades remain in local demo storage for every account and are not synchronized to Supabase.

### Staff invitations and account status

The coordinator account form supports invitations for Coordinator, Academic Supervisor, Host Organisation, and Lecturer/grade-reviewer accounts. Public student registration is immediate; public staff submissions only create pending demo requests. Demo-mode invitations record the new account as `invited` without storing a password and do not send email. A host user may be linked to an existing organisation, allowing multiple host users for one organisation. Coordinator assignment of students and placements remains in the existing placement workflow.

For live invitations, deploy `supabase/functions/invite-staff` and configure its `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` secrets in the Edge Function environment; optionally set `LEAP_INVITE_REDIRECT_URL` and `LEAP_ALLOWED_ORIGIN`. The service-role key must remain server-side and must never be added to frontend configuration. Configure Supabase Auth email delivery and the allowed redirect URL. Provision the initial active Coordinator profile through a trusted administrative process before invoking the function. The endpoint verifies that caller is an active coordinator, writes an invitation record, and uses Supabase Auth's invitation email so the recipient chooses their password. After email confirmation, a coordinator activates the account; the migration blocks activation before acceptance and disables access for deactivated accounts.

The frontend invitation client requires `LEAP_SUPABASE_CONFIG` with the project URL, anon/publishable key, and a current coordinator access-token provider. The local demo login is not live Supabase authentication. Review and apply the migration, Edge Function, Auth email configuration, CORS origin, and role provisioning in a test Supabase project before using real student or staff data.

The migration creates coordinator-controlled eligibility settings (60 minimum credits, fees required, and no existing active placement) and enforces the application checks server-side. The browser demo's eligibility and grading settings remain local and may be configured separately. No production credentials, Supabase project URL, video, Auth email provider, or live authentication configuration is included.

## Install as an Android app (PWA / TWA)

The site is installable: `manifest.webmanifest`, icons in `icons/`, a service worker (`sw.js`), and the `/.well-known/assetlinks.json` template are included. Vercel does not build APKs; generate one from the hosted PWA:

1. Open https://www.pwabuilder.com and enter `https://leap-internship-system.vercel.app`.
2. Choose **Android**, then **Generate package**. Set the package ID (for example `com.limkokwing.leap`) and note the SHA-256 signing fingerprint.
3. Replace the two placeholders in `.well-known/assetlinks.json` (`package_name` and `sha256_cert_fingerprints`) with the values from PWABuilder, commit, and push so Vercel redeploys. Without the match, Android shows a URL bar over the app; the app still works.
4. Download the generated **APK** (sideload to a phone) or **AAB** (Play Store). The APK is produced by PWABuilder, not by Vercel.

Google sign-in keeps working because a TWA opens OAuth pages in Chrome Custom Tabs (a plain WebView wrapper would be rejected with `disallowed_useragent`). Supabase Auth must allowlist every deployed origin — the Vercel origin and the local preview URLs are already in the redirect allow list.
