# Cue — Decisions (Phase 1: D1–D15, Phase 2: M1–M19, Phase 3: W1–W20, product scope: PS1–PS3)

This document records every open decision from the Phase 1 and Phase 2 prompts, the confirmed
answer, and any discrepancy found between the design bundle and the master prompt's assumed
context. It is the single place later phases should check before assuming how something behaves.

Confirmed with the product owner on 2026-09-16, before any migration was written.

---

## Context verification (Section 0/1)

`design/design_handoff_cue_final/CLAUDE_CODE_HANDOFF.md` was read in full, along with the
`VERSIONS` / `RELEASES` / `ACTIVE` / `USERS` / `ADMINS` constants in
`cue-web-admin/Cue Admin Portal.dc.html`. The product context in Section 1 of the prompt is
accurate: three surfaces on one Supabase backend, app users are a single role, admin portal has
Admin/Super admin roles, and the sample data does show **two releases marked `Live`** at once
(2.4.0 and 2.3.1) — confirming the exact inconsistency D1 describes. No `MVP-doc-version1.docx`
was present in the uploaded bundle; per Section 0.2 it is not the source of truth regardless, so
its absence has no scope impact.

---

## D1 — Meaning of "Live"

**Decision:** Accept default. The sample data's two simultaneous "Live" releases is a data bug,
not a spec. Exactly one release is ever *current*: the published, non-archived release with the
highest `version_code`. Every other published, non-archived release displays `Superseded`.
Archived releases display `Archived`. This status is **derived** (a view/function), never a stored
editable column — see `supabase/migrations/..._releases.sql` and the `releases_with_status` view.

## D2 — Rollback

**Decision:** Accept default. Archiving the current release automatically promotes the
next-highest published, non-archived release to current. History is never deleted (`archived` is
a state, not a delete). **Documented risk:** Android refuses to install a lower `versionCode` over
a higher one already installed (`INSTALL_FAILED_VERSION_DOWNGRADE`). A user who already installed
the now-archived build cannot be moved back down by the app; the only real fix for them is a new
release with a higher `versionCode` than what they have installed. This is why `version_code` is
monotonic and never reused (enforced in `admin-release-create` and in a DB constraint/trigger).

## D3 — Mandatory updates and minimum supported version

**Decision:** Accept default. No `minimum_supported_version_code` column is added in Phase 1. An
update is:
- **required** if any `published`, non-archived release with `version_code` greater than the
  installed code has `is_mandatory = true` (covers a user who skipped a mandatory build), else
- **available** if the current release's `version_code` is greater than the installed code, else
- neither.

`get_app_update_status` returns `update_available` and `update_required` as two independent
booleans so a future `minimum_supported_version_code` column can be introduced later without
changing the function's contract or any client code.

**Edge case — a skipped mandatory release that is later archived:** archiving removes it from "any
published, non-archived release" in the `update_required` computation, so an archived mandatory
release no longer forces an update by itself. If the *current* release is itself mandatory,
`update_required` is still true through the normal "installed < current, current mandatory" path.
This rule is tested explicitly in `supabase/tests/012_update_status.sql`.

## D4 — Admin vs Super admin permissions not stated in the design

**Decision:** Accept default.
- Both roles: read Dashboard, Recent releases, Release management, App users, Admins list; create
  drafts, upload, and publish releases; copy links.
- Super admin only: archive/restore releases; invite/resend/revoke invites; suspend/restore/change
  role of admins; export the app user list (personal data).
- A Super admin can never suspend or demote **themselves** (`admin-member-update` rejects
  `target_user_id = auth.uid()` for those actions).
- The system must never be left with zero active Super admins — enforced in
  `private.would_remove_last_active_super_admin()`, checked before any suspend/demote/role-change.

## D5 — Invite flow

**Decision:** Accept default. Supabase's built-in invite-by-email is not used because its
link/OTP expiry is a single project-wide setting, and that setting must stay at 30 minutes for
password resets (design requirement). Instead:
- `admin_invites` stores `token_hash` = SHA-256 of a random 32-byte token (the raw token is
  returned to the caller once, at creation/resend time, and is never stored).
- Invites expire 7 days after creation (or after the most recent resend, which rotates the token
  and resets `expires_at`).
- Only one **open** (unaccepted, unrevoked, unexpired) invite per email — enforced with a partial
  unique index on `lower(email)`.
- If "Send invite email now" is off, the invite row is created (status derives to `Invited`) but
  `admin-invite`'s `send` sub-action is what actually calls Resend; the first send happens when the
  admin uses "Resend invite" from the Admins page.
- Inviting an email that already has an app-user account (a row in `auth.users` without
  `app_metadata.account_type = 'admin'`) is rejected with a generic, non-account-confirming error
  (see D-password-reset below for why the wording matters).

**Design gap (flagged for Phase 3):** neither the invite-acceptance page nor the "set your admin
password" landing page appears anywhere in the design bundle. `admin-accept-invite` is built and
tested as an Edge Function contract; the web page that calls it does not exist yet.

## D6 — Email delivery

**Decision:** **Resend** (confirmed by product owner), via a Supabase Auth **Send Email Hook**
(Edge Function `send-email`) plus direct Resend API calls from `admin-invite` for invite mail.
Rationale for the Hook approach: Supabase's built-in email sender is documented as being for
testing only and rate-limited; a Send Email Hook lets us intercept every auth email
(signup-not-used-here, recovery, email-change) and render the right template per audience — the
app's 6-digit code vs. the portal's magic-link-style reset — instead of Supabase's one shared
recovery template. This matches current Supabase documentation for customizing auth emails
(Auth Hooks → "Send Email" hook, verified against the CLI's `[auth.hook.send_email]` config
surface used in `supabase/config.toml`).
**Not verified in this sandbox:** an actual Resend send, because no `RESEND_API_KEY` exists here
and outbound HTTPS to arbitrary third-party APIs is not something to exercise without a real key.
The hook's signature verification and payload shaping are unit-tested with a mocked Resend client.

## D7 — Email confirmation on sign-up

**Decision:** Accept default. `enable_confirmations = false` in `supabase/config.toml`.
**Risk (documented per Section 4):** a typo'd email address is never caught, and that user can
never complete `forgot`/`reset` (the 6-digit code has nowhere to arrive) and support has no email
trail to fall back on. If the product later wants confirmation, the design needs a new "verify
your email" screen between signup and permissions — not built here.

## D8 — Device-local data

**Decision:** Accept default. Alert log, recent destinations/searches, pairing state, permissions,
and practice progress are never sent to or stored in Supabase. Only `profiles`, `user_settings`,
`saved_places`, and `emergency_contacts` sync. No table for log/searches/pairing/practice exists in
any migration.

## D9 — Web companion

**Decision:** Accept default. Out of scope. Nothing in the schema, RLS, or Edge Functions assumes
a "web session for app users" — app users authenticate as `authenticated` role via the same
Supabase Auth project the mobile app will use, so a future web companion is not blocked, just not
built.

## D10 — Saved place and emergency contact fields

**Decision:** Accept default minimal fields (see `supabase/migrations/..._app_user_data.sql`):
- `saved_places`: `label`, `icon` (enum: `house`, `briefcase`, `train-front`, `stethoscope`,
  `coffee`, `map-pin`), `address_text`, `latitude`, `longitude`, optional `note`, `sort_order`.
  Walk time is computed on-device and never stored.
- `emergency_contacts`: one row per user — `name`, `relationship`, `phone_e164`. *(Superseded by PS7: up to four per user, with a `priority`.)*

**Design gap (flagged for Phase 3):** there is no "Add a place" form or "edit emergency contact"
screen anywhere in `Cue Prototype.dc.html`. Field choices above are inferred from the "Places" and
"Settings" screens' *display* copy (e.g. "Dr Rao · Wednesdays", "Priya · sister") and the icon set
listed in the handoff's icon inventory (§6, "Mobile app" list: house, briefcase, train-front,
stethoscope, coffee, map-pin, banknote...). Confirm field set with design before building the forms.

## D11 — Website copy conflict

**Decision:** Accept default. Flagged only; no backend impact. The website's "No account needed to
try" versus the app's Start setup opening Create account is a product/marketing decision for
Phase 3 (website copy), not something the backend can resolve.

## D12 — Metrics timezone

**Decision:** Accept default. `Asia/Kolkata`, stored as a single row in a small
`private.app_config` key/value table (`metrics_timezone`), read by every metrics RPC via
`private.metrics_timezone()` — never hardcoded inline in a query. Changing it later is a one-row
UPDATE, not a migration.

## D13 — Password policy

**Decision:** Accept default, with the mismatch documented here as required. Design requires
"8+ characters and a number." Supabase's local/hosted password policy (`password_requirements` in
`config.toml`, equivalently the Auth dashboard's "Password Requirements" setting) only offers:
`no_letter_case_digit` requirements are not configurable per-character-class beyond fixed presets;
the closest available preset that guarantees a digit is `letters_digits` (requires at least one
letter **and** one digit). **Mismatch:** this is strictly stronger than the design (design does not
require a letter), so no design-compliant password is ever rejected by this policy — it only
rejects passwords Cue's own design already disallows implicitly (all-digit passwords), which is
actually a security improvement. Minimum length is set to 8, matching the design exactly.


**Update 2026-11-26 (owner's choice):** the hosted project's policy is
"lowercase, uppercase letters and digits" (8+ characters), and that is now
the rule everywhere: `packages/shared` `passwordSchema` (portal, invite
acceptance), the app's sign-up and reset checklists (separate lowercase and
capital-letter rows), and `supabase/config.toml`
(`lower_upper_letters_digits`). Before this, the app's checklist could go
all green for a password the server then refused.

## D14 — Android identity

**Decision:** Android `applicationId` = **`com.cue.app`** (confirmed by product owner). Recorded
here, not in source, migrations, or seed data. **Risk (must be repeated to whoever owns the
release pipeline):** every release must be signed with the same keystore; losing that keystore
means no future release can ever update existing installs — those users would have to uninstall
and reinstall, losing all on-device state (saved-place cache, pairing, practice progress). Keystore
generation/custody is out of scope for Phase 1.

## D15 — Public download domain

**Decision:** Accept default — **placeholder for Phase 1** (confirmed by product owner: the
`cue.app` domain is not yet confirmed as owned/controlled). The `release-download` Edge Function is
the actual download mechanism in Phase 1; mapping `releases.cue.app` to it (custom domain + DNS +
TLS in front of the Edge Function, or a Cloudflare Worker route) is Phase 3/4 deployment work.
Nothing in the schema or functions hardcodes that hostname — `docs/release-and-update-flow.md`
shows the real Edge Function URL shape and the eventual pretty-domain mapping as a follow-up.

---

## Additional decisions not enumerated as D-numbers but required by Section 4/7/14

### R2 SigV4 signer

**Decision:** [`aws4fetch`](https://github.com/mhart/aws4fetch) — a ~5 KB, zero-dependency,
Web-standard-`fetch`-based SigV4 signer designed for exactly this use case (Cloudflare
Workers/Deno Edge runtimes talking to S3-compatible APIs like R2). It has no Node-specific APIs, so
it runs unmodified in Supabase's Deno Edge Function runtime, unlike the full `@aws-sdk/*` packages
which pull in Node built-ins that need polyfills under Deno. Used from
`supabase/functions/_shared/r2.ts` to presign PUT (upload) and GET (download) URLs.

### Supabase region / R2 location hint

**Recommendation (not provisioned — no hosted resources created without approval, per Section
14):** Supabase region **`ap-south-1` (Mumbai)** — closest first-party Supabase region to the
stated user base (India-based, `Asia/Kolkata` metrics timezone). Cloudflare R2 location hint
**`apac`** (Cloudflare does not offer a Mumbai-specific hint at the time of writing; `apac` is the
closest available and keeps R2↔Supabase latency reasonable for presigned-URL round trips, though
the browser/device talks to R2 directly for the actual upload/download bytes so this mostly affects
API/manifest-parsing latency inside the Edge Function).

### Local development environment limitation (not a product decision, but affects verification)

This Phase 1 build ran in a sandboxed container where **Docker Hub / GHCR image pulls are blocked
by organizational egress policy** (confirmed via the proxy's `/__agentproxy/status` endpoint:
`connect_rejected` / `403` on `production.cloudfront.docker.com`). `supabase start` cannot boot the
local stack (Postgres+GoTrue+PostgREST+Storage+Realtime+Kong images) here. To still validate real
SQL behavior rather than only reading it, migrations and pgTAP tests were run against a **native
PostgreSQL 16 + `postgresql-16-pgtap`** install (via `apt`), with a minimal, clearly-labeled
`supabase/tests/_fixtures/auth_stub.sql` that recreates just enough of Supabase's `auth` schema
(`auth.users`, `auth.uid()`, `auth.role()`, `auth.jwt()`, the `anon`/`authenticated`/`service_role`
roles) for RLS and trigger tests to run for real. This fixture is a **test-only** file, never part
of the applied migration history, and is not a substitute for running the actual Supabase stack
before shipping. Edge Functions were type-checked and unit-tested with Deno directly (installed
from GitHub Releases, which was reachable). See `docs/phase-1-report.md` → "Not Tested" for the
exact list of things that still need a real `supabase start` or a hosted branch to verify.

---

# Phase 2 — Android app decisions (M1–M19)

Confirmed with the product owner before scaffolding `apps/mobile`. Expo SDK version pinned at
**57** (current stable at the time this phase started, verified via `npm view expo version`).

## Context verification (Section 0)

The full `Component` class in `design/design_handoff_cue_final/Cue Prototype.dc.html` was read
end to end (all 939 lines), not sampled — every `go(screen, line)` call, every `speak(...)`
string, the `goBack` map, `tabFor`, `PLACES`, `SCRIPT`, and every timer (1.8s pairing search,
2600ms alert interval, 2.4s "Code resent", the 800ms SOS hold, the 1000ms SOS countdown tick).
All design tokens (`colors.css`, `typography.css`, `spacing.css`, `elevation.css`, `motion.css`,
`base.css`, `fonts.css`) were read in full for the theme port.

## M1 — Glasses hardware interface

**Decision:** Accept default. `GlassesDevice` and `DetectionEngine` interfaces, simulated
implementations only, reproducing the prototype's `searchAgain()` (1.8s timeout → "Cue Glasses
found. Battery 82 percent.") and the six-entry `SCRIPT` alert cycle on a 2600ms interval. No
Bluetooth/USB permissions requested in Phase 2.

## M2 — Guiding with the screen off

**Decision:** Accept default. Guiding runs only in the foreground; `expo-keep-awake` is engaged
while guiding is active; backgrounding mid-guide speaks a clear line and guiding stops. A short
technical spike on Android foreground-service options for Expo dev builds is written up in
`apps/mobile/README.md` (not implemented — this is the single biggest product risk carried
forward explicitly, per the master prompt).

## M3 — Gestures versus TalkBack

**Decision:** Accept default. Tap/swipe/hold are implemented as a full-screen gesture area on
Guiding, each also exposed as a named `accessibilityAction` and mirrored by the visible Repeat
button, so TalkBack users are never gesture-blocked.

## M4 — "Duck under TalkBack" / "Spatial tone before speech"

**Decision:** Accept default: investigate and report exactly what's achievable. Android exposes
*whether* a screen reader is enabled (`AccessibilityInfo.isScreenReaderEnabled`) but not whether
it is *currently speaking*, and there is no public API to duck TalkBack's own output. What Phase
2 actually implements: when TalkBack is on and "duck" is on, Cue's own `expo-speech` TTS is
skipped in favor of routing the same sentence through an `AccessibilityInfo.announceForAccessibility`
call, so only one voice speaks instead of two competing ones — this is a reasonable
approximation of "ducking," not literal audio ducking of TalkBack. Spatial tone (a short stereo-panned
tone before speech) needs a native audio module for true stereo panning; Phase 2 plays a
non-panned short tone (a system beep via `expo-av`/`expo-speech` pre-roll is not available, so
this is implemented as a brief pause + earcon-style TTS prefix, not real panning) and this
limitation is stated plainly in the Phase 2 report rather than presented as full stereo
panning.

## M5 — Voice input

**Decision:** Accept default. `VoiceInput` interface, simulated implementation only (always
resolves to "Office", matching the prototype's `voiceSearch()`). Library evaluated for a future
real implementation: `@react-native-voice/voice` (Android support via `SpeechRecognizer`, requires
a config plugin, on-device recognition depends on the OS/Google app language pack rather than
being guaranteed offline, actively maintained). No hotword listening in Phase 2.

## M6 — SOS timing and cancel behavior

**Decision:** Accept default — **user-facing copy wins**. The prototype's code arms on an
**800ms** press-and-hold (`sosCancelDown`'s `setTimeout(() => this.sosArm(), 800)`), but the
on-screen copy says "Press and hold anywhere in this red area for **two seconds**" and Practice
says "Hold two seconds." Phase 2 implements a **2000ms** hold to arm and a hold (not tap) to
cancel the countdown, so what the screen tells a visually impaired user to do is exactly what
works. Hardware back is ignored on this screen while armed/counting/calling — "taps happen in
pockets," and back-button presses are exactly as accidental as taps.

## M7 — What SOS actually does

**Decision:** `EmergencyCaller` interface; the Phase 2 implementation opens the Android dialer
pre-filled with the contact's number (`Linking.openURL('tel:...')`, no extra permission). Per the
product owner's explicit answer: the SOS screen says **"Calling Priya now."** only — the
design's "Your location has been sent as a message" line is dropped entirely in Phase 2 rather
than shown with a caveat, since no SMS/location-sharing feature exists yet to make that claim
true. Revisit this copy in the phase that actually builds SMS sending.

## M8 — Update screens (not in the design)

**Decision:** Accept default. Built from existing DS components (Card, StatusAlert, Button, a
VoiceStatus-styled progress row). Every new copy string introduced is listed in
`docs/phase-2-report.md` → "Design Gaps and Adaptations" for approval, per the master prompt.

## M9 — Mandatory update must not block emergencies

**Decision:** Accept default. The mandatory-update screen renders only **Update now** and
**Emergency call** (which opens SOS) — no other navigation is reachable from it.

## M10 — Mandatory update when offline

**Decision:** Accept default. The last successful `getUpdateStatus` result is persisted; if the
most recent successful check said `update_required` for the currently installed version code,
the mandatory screen keeps showing even if the next check fails outright (network loss). A
failed check that was never preceded by a `required` result does not block the app.

## M11 — Add a place and emergency contact editing

**Decision:** Accept default. "Add a place" follows the prototype's exact line ("Say the name of
the place, then hold still while Cue records where you are.") using the simulated `VoiceInput`
plus a typed-name fallback plus a real `expo-location` read. A minimal emergency-contact form
(name, relationship, phone) is built from existing DS components and flagged as a design-gap
screen (no such screen exists in the bundle). No place edit/delete screens are built.

## M12 — Route guidance data

**Decision:** Accept default. `RouteGuide` is fully simulated; walk time is computed/display-only
and never persisted (matches D10 from Phase 1).

## M13 — Text-to-speech voice

**Decision:** Accept default. `expo-speech` requests an `en-IN` voice where the device reports
one available, falling back to the device's default English voice otherwise; default rate.
Currency amounts are normalized before being spoken (e.g. `"₹500"` → `"500 rupees"` fed to TTS)
because `expo-speech`/Android TTS engines read the ₹ glyph inconsistently (some skip it, some
spell "rupee sign") — verified only via the engine's documented text-normalization behavior in
this sandbox (no device to listen on; see `docs/phase-2-report.md` → "Not Tested").

> **Superseded in part by PS1 (below):** the currency-amount normalization was removed along with
> the currency feature — nothing in the app speaks a ₹ amount any more. The `en-IN` voice
> selection above is unchanged.

## M14 — When setup runs

**Decision:** Accept default, explicitly flagged as new behavior. Setup completion is persisted
per device (`SecureStore`/`AsyncStorage` flag). A signed-in user whose device hasn't completed
permissions/pairing routes from Home's status list back into the relevant setup step — this
routing does not exist in the prototype (which has no concept of "signed in but setup
incomplete") and is called out as an adaptation in the Phase 2 report.

## M15 — "Keep me signed in"

**Decision:** Accept default. On = session persisted via the secure storage adapter (Section 10)
across restarts. Off = session held in memory only, cleared on process end — implemented by
simply not writing to persistent storage rather than by writing-then-deleting.

## M16 — Password requirements card

**Decision:** Per the product owner's explicit approval, add a third **"Contains a letter"** row
to both the signup and reset/change-password requirements cards, in the same visual style
(✓/· marker) as the existing two rows, so the checklist a user sees matches what Phase 1's
password policy (D13) actually enforces.

## M17 — Alert log persistence and sharing

**Decision:** Accept default. In-memory only for the current app session, capped at 12 entries
(matching the prototype's `slice(0, 12)`). "Send status summary" opens the Android share sheet
with a plain-text summary built the same way the prototype's `shareStatus()` composes its spoken
line. "Ask a sighted helper" (wired to the same `shareStatus` handler in the prototype) is left
as an open product question — Phase 2 wires it to nothing beyond speaking the existing status
line, and does not invent a new destination for it.

## M18 — Version numbering

**Decision:** Accept default. `versionCode = MAJOR*10000 + MINOR*100 + PATCH`; Phase 2 ships as
`1.0.0` / `10000`. Both read from one source (`app.config.ts`) so `expo-application` and every
release-comparison in the update flow agree with what's actually installed.

## M19 — Orientation and appearance

**Decision:** Accept default. `orientation: "portrait"` and `userInterfaceStyle: "light"` locked
in `app.config.ts`; no dark-mode variant.

---

## Navigation skeleton and hardware-back table (new ground, not covered by M1–M19)

The design bundle is a web prototype with a single mouse-driven "back" affordance (the AppBar's
own arrow, wired only for auth/setup screens — `goBack()` in Cue Prototype.dc.html). A browser has
no hardware back key distinct from that arrow, so the design never had to define what Android's
physical/gesture back does on the nine core-app screens. This is genuinely new product surface,
built for Phase 2's navigation skeleton (`src/navigation/backBehavior.ts`) and recorded here for
the same traceability the M1–M19 decisions get:

- **Auth and setup screens**: hardware back reproduces `goBack()` exactly (signin/signup → welcome,
  forgot → signin, sent → forgot, done → signin, reset → wherever it was opened from, permissions
  through practice step back one at a time). Welcome has no back target — Android's own default
  (exit) applies.
- **Home**: back asks for confirmation via Android's standard "press back again to exit" pattern
  (`useExitOnDoubleBack`), rather than exiting immediately or doing nothing.
- **Places / Log / Settings**: back returns to Home, matching what tapping the Home tab already
  does (`tabFor`).
- **Guiding**: back stops the detection engine before returning to Home — leaving it running would
  keep speaking alerts for a screen that's no longer shown, breaking the same guarantee `go()`
  already gives every other transition away from `guiding`.
- **Search / Profile**: back returns to the screen each was reached from (Places, Settings
  respectively). *(This row originally also covered Currency → Home; the Currency screen was
  removed by PS1.)*
- **Add a place / Emergency contact** (M11 design-gap screens): back returns to Places/Settings.
- **Optional update** (M8): back dismisses it, same as its own "Not now".
- **Mandatory update** (M9): back is blocked entirely — only the screen's own Emergency-call button
  is an escape hatch, never the back key.
- **SOS**: back cancels an armed/counting hold and returns to Home, but is blocked outright while a
  call is in progress — mirroring how Android's own in-call UI ignores the back key.

All of the above is pure, unit-tested logic (`src/navigation/backBehavior.test.ts`,
`src/navigation/routeMeta.test.ts`, `src/navigation/launchRoute.test.ts`); wiring it to Android's
actual `BackHandler` and to `expo-router`'s navigation (`src/navigation/useAppChrome.ts`,
`useHardwareBack.ts`) could not be exercised on a device or emulator in this sandbox — see the
Android-SDK/KVM limitation below, and `docs/phase-2-report.md` → "Not Tested".

---

## Guiding screen gesture layer and backgrounding (new ground, not covered by M1–M19)

Two more gaps the web prototype couldn't have specified, surfaced during the Android platform
behavior pass and resolved the same way as the navigation skeleton above — a sensible default,
recorded here:

- **M3's tap/swipe/hold, on the actual Guiding screen.** The prototype only ever demonstrates
  these three gestures on the Practice screen (Section 4, step 4 of setup), as a button tap per
  gesture — the real Guiding screen in the design has no gesture affordance at all, just VoiceStatus,
  the live-alerts list, and Repeat/Stop. Phase 2 wires a `PanResponder` to the VoiceStatus row
  (the screen's one non-interactive display element) so a plain tap repeats the last alert (mirroring
  the visible Repeat button exactly), a horizontal swipe speaks a one-shot "what's ahead" description
  (`DetectionEngine.describeAhead()`, a new simulated capability returning the same canned
  path-clear alert `DEMO_ALERTS[0]` already used at the start of every demo route — Cue has no live
  "look ahead" query to draw on instead), and a 2000ms hold (the same duration convention M6 already
  established) navigates to the existing SOS screen rather than re-implementing SOS's own
  arm/countdown state machine a second time inline. Deliberately scoped to that one element, not the
  whole screen, so the Repeat/Stop buttons and each alert card's own replay-on-tap keep normal touch
  handling — an actually full-screen responder would fight the buttons for the touch. The same three
  actions are additionally exposed as named `accessibilityActions` on that same element (`repeat`,
  `describeAhead`, `callEmergencyContact`) with the exact labels Practice already uses
  (`setupCopy.gestureDefs`), since TalkBack's own exploration mode consumes raw swipe/hold touches
  before this PanResponder ever sees them — matching M3's "TalkBack users are never gesture-blocked."
- **Guiding while backgrounded.** The prototype is a web demo with no backgrounding concept at all.
  M2 already decided guiding only runs in the foreground; Phase 2 makes that concrete with
  `AppLifecycle.addStateListener` — any transition away from `"active"` while `DetectionEngine.isGuiding()`
  stops guiding, speaks a new line ("Cue moved to the background. Guiding has stopped.", `danger`
  priority so it preempts whatever alert is mid-speech) and returns to Home, matching how leaving the
  glasses disconnected already behaves. `expo-keep-awake` is engaged for the lifetime of the screen
  (M2) and released on stop/unmount either way.

Both are pure-glue additions on top of already-existing pieces (`DetectionEngine`, `SpeechController`,
`AppLifecycle`, `KeepAwake`, the SOS screen) — no new service contracts beyond the one
`describeAhead()` method — and are unit/component-tested (`guiding.test.tsx`,
`detectionEngine.test.ts`) with the device APIs' real availability unverifiable in this sandbox, same
as the rest of Section 1 (see `docs/phase-2-report.md` → "Not Tested").

---

## Sandbox limitation carried into Phase 2 (not a product decision, but affects verification)

This build ran in the same kind of network-and-hardware-restricted sandbox as Phase 1, with two
additional, harder blockers specific to Android native development:

- **No Android SDK, and it cannot be installed here.** `sdkmanager`'s package repository
  (`dl.google.com`) is blocked by the same organizational egress policy that blocked Docker Hub
  in Phase 1 (confirmed: `curl` to `dl.google.com:443` returns a policy-denied 403 via the
  proxy's own status endpoint). Without the SDK, Gradle cannot resolve the Android build tools,
  so no `.apk`/`.aab` can be assembled in this sandbox at all — not even for structural
  verification.
- **No hardware virtualization.** `/dev/kvm` does not exist and the CPU reports no VMX/SVM
  virtualization flags, so even if the SDK could be installed, no Android emulator could boot
  here. There is also, obviously, no physical Android device attached to this container.

An actual build was attempted in Phase 2 (Task 31) rather than assumed impossible from the above
alone: `npx expo prebuild --platform android` succeeds (generates a real `android/` Gradle
project — Expo's own tooling needs no SDK for this step), and `./gradlew assembleDebug` gets
further than expected — the Gradle wrapper itself downloads fine (`services.gradle.org` isn't
blocked) — before failing on its first real dependency:
`Cannot find a Java installation ... matching {languageVersion=17 ...}. ... foojay: Unable to
tunnel through proxy. Proxy returns "HTTP/1.1 403 Forbidden"`. This sandbox's JDK is 21
(`/usr/lib/jvm/java-21-openjdk-amd64`); the Android Gradle plugin's own toolchain pins JDK 17 and
tries to auto-provision it via the foojay API, which the same egress policy blocks. Even past
that, `ANDROID_HOME` is unset and no SDK directory exists anywhere on the machine, so the next
failure would be the missing SDK described above regardless. Both `android/` and the `.gradle`
caches created by this attempt were deleted afterward — Expo-managed apps don't commit generated
native projects (`apps/mobile/.gitignore` already excludes `android/`/`ios/`).

Consequently, everything in Section 9 (real APK download/install verification), the "Build"
subsection of Section 12, Maestro E2E execution, and the manual on-device accessibility
checklist are **Not Tested** in this phase, with the exact reason and the exact commands to run
them recorded in `docs/phase-2-report.md`. Everything that does not require the Android SDK or a
device — TypeScript compilation, `jest-expo` unit and component tests, ESLint, and the pure-logic
modules (copy catalogue completeness, `formatAlert`, the update decision mapping, the SOS state
machine, the hardware-back table as data, version helpers) — was run for real in this sandbox and
is reported as such.

---

# Phase 3 — Public website + Super Admin portal decisions (W1–W20)

## Context verification (Section 0)

Read before proposing defaults: `design/design_handoff_cue_final/CLAUDE_CODE_HANDOFF.md`,
`Cue Website.dc.html`, `Cue Admin Portal.dc.html`, the `_ds` bundle, D1–D15, M1–M19,
`docs/phase-1-report.md`, `docs/phase-2-report.md`, `docs/security-and-rls.md`,
`docs/release-and-update-flow.md`, `docs/analytics-metrics.md`, `docs/environment.md`, the Phase 1
migrations/RPCs/Edge Function source, and `packages/shared/src/*`. Three findings from that
reading changed what would otherwise have been open questions, recorded here rather than as W-items
since they're facts, not decisions:

- `release-download` (`supabase/functions/release-download/index.ts`) is **already GET-only**,
  keyed by `?version=<code|latest>&source=...`. The master prompt's contingency ("check whether
  Phase 2 already fixed this... if still POST-only, fix it") does not apply — no function change
  needed for W18.
- `admin-invite`'s `acceptUrlFor()` builds `${ADMIN_PORTAL_URL}/accept-invite?token=...` — it
  expects to own the root of whatever `ADMIN_PORTAL_URL` points at. Setting
  `ADMIN_PORTAL_URL=<origin>/super-admin` makes this land exactly on W20's
  `/super-admin/accept-invite` with zero function changes.
- No `admin_me()`-equivalent RPC exists. `private.require_active_admin()` /
  `require_active_super_admin()` are `security definer` functions in the `private` schema, revoked
  from `anon`/`public`, granted only to `authenticated` for use *inside* other functions — they are
  not PostgREST-callable and return `void`, not an identity. A small new RPC is a genuine backend
  follow-up (§7.1).
- No first-Super-Admin bootstrap script exists — `docs/environment.md` explicitly deferred it in
  Phase 1 ("not built as part of this phase's deliverables"). Phase 3 has no way to sign in to a
  real portal without one.

## W1 — Real backend in this phase

**Decision:** No credentials available. Phase 3 is built behind a typed data layer
(`src/lib/api/`) whose shape mirrors the Phase 1 RPC/Edge Function contracts exactly, with a mock
adapter behind it (mirroring Phase 2's `services/container.ts` pattern) — never a real Supabase/R2
call in this phase. GoTrue behavior, the Send Email Hook, presigned R2 upload/publish
verification, R2 CORS, and the Supabase advisors remain **Not verified**, same posture Phase
1/Phase 2 already carry for their own sandbox-blocked items. The mock adapter models real session/
role state (active admin, suspended admin, app user, invite tokens) so the authorization gate and
role-aware UI are still genuinely exercised, not stubbed to always-allow.

## W2 — Hosting target

**Decision:** Netlify. Built host-agnostic regardless (no host-specific APIs, no long-running-
server assumption) per the master prompt's own instruction; Netlify specifics (its Next.js
runtime/plugin) are deployment configuration only, added but not exercised — no deploy without
separate approval.

## W3 — Website breakpoints

**Decision:** Accept default. Section grids split at 768px; the header's hamburger breakpoint is
measured (the exact width where the 4-link nav plus the amber pill stops fitting on one row), not
guessed. Tested at 360/414/768/1024/1280/1440px.

## W4 — Hero product photo

**Decision:** Accept default. No placeholder image or "drop a photo here" text ships. The hero
panel renders as a neutral decorative surface until a real photo is supplied via `next/image`.
**Launch blocker.**

## W5 — Privacy Policy and Terms

**Decision:** Accept default. `/privacy` and `/terms` render client-supplied Markdown in the
site's typography. No legal text is written by this phase. Until content arrives, both pages state
the document is being prepared and give a contact email. **Launch blocker** until real copy
arrives. Footer links point at these routes now (see Phase 3 report → "What Phase 4 Needs From
This Phase" for the URLs the Android app should link to).

## W6 — Which button downloads

**Decision:** Accept default. Every CTA outside the `#download` section scrolls to it; the button
inside that section starts the real download of the current release. No version/size text is
added (optional adaptation, off). When no release is published, the button is replaced by a short
status line (new copy, listed in the Phase 3 report's "Design Gaps and Adaptations").

## W7 — "No account needed to try"

**Decision:** Accept default. D11 is still open, flagged only, no backend impact — kept exactly as
the design's copy and re-flagged here rather than resolved, since it's a marketing/product call
outside a single phase's scope.


**Update 2026-11-26 (owner):** the line now reads "Free. Android only." The app needs an account, so "No account needed to try" was untrue.
## W8 — Prototype bugs

**Decision:** Corrected while building the website (Task 37) against the actual template source
rather than the proposed default above, per "the design bundle wins every UI and copy conflict":
`Cue Website.dc.html`'s desktop nav has exactly one FAQ link — no duplicate to remove, so nothing
changes there. FAQ behavior is `faqSingleOpen: true` (one row open at a time), but the template's
own `state = { open: 0, ... }` means **the first row (`What is CUE?`) starts open on load**, not
all rows closed as originally proposed — built that way instead.

## W9 — Sample-data markers

**Decision:** Accept default. The portal header's "Sample data" chip and the "All values are
sample data." sentences on Dashboard/App users subtitles are removed — the data is real (or, in
this phase, a mock adapter standing in for real), not sample.

## W10 — Role-aware UI

**Decision:** Accept default (confirms D4). Actions a role cannot perform are not rendered:
Archive/Restore, "Invite admin", admin row actions, "Export user list" for Admins. Existing design
copy explaining a restriction is kept. The sidebar user chip shows real name/initials/role. The
server enforces every rule regardless of what's rendered — proven by crafted-request tests against
the mock adapter's authorization logic (§8/§9 of the master prompt).

## W11 — States the design doesn't show

**Decision:** Accept default. Loading, empty (no releases/users/activity/search-matches), error
banners, session-expired, signed-in-not-admin, suspended-admin, invalid/expired invite, table
pagination, form validation, upload progress/cancel/failure, unfinished drafts, and the Mandatory
flag in Release management's details panel are all built from existing design-system patterns.
Every new string is listed in the Phase 3 report's "Design Gaps and Adaptations" for approval.

## W12 — Archiving the Live release

**Decision:** Accept default. Archiving the current Live release requires confirmation naming
which release becomes Live and stating that already-installed users stay on the archived version
(Android/D2 cannot roll them back). Archiving a Superseded release, and restoring, need no
confirmation.

## W13 — Suspending an admin

**Decision:** Accept default. Suspending an admin requires a confirmation dialog naming the
person, since it signs them out immediately. Restore and resend need no confirmation.

## W14 — "Keep me signed in" on the web

**Decision:** Accept default. On = persistent auth cookies surviving browser restarts; off =
session cookies cleared when the browser closes, implemented via `@supabase/ssr`'s cookie options
(mocked in this phase — see W1). Genuinely verifying this against real GoTrue cookies is one of
the items carried as Not Verified per W1 until real credentials exist.

## W15 — Version distribution chart

**Decision:** Accept default. A CSS-built donut, no charting library — the "Users by version"
table already gives screen readers the same data.

## W16 — User export format

**Decision:** Accept default. Server-side CSV, Super-admin-only, columns Name/Email/App
version/Joined/Last active, filename `cue-app-users-YYYY-MM-DD.csv`, cells starting with `=`, `+`,
`-`, `@`, tab, or carriage return are prefixed to prevent spreadsheet formula injection. Audited
(mocked audit call in this phase per W1).

## W17 — Dates and numbers

**Decision:** Accept default. `Asia/Kolkata` (D12). Formats follow the sample data exactly ("12
Sep 2026", "12 Sep 2026, 14:20", "Today, 09:12", "Yesterday, 17:40", "18,406", "38.4 MB", "—" for
never-active). Shared formatting helpers extended in `packages/shared` where they already exist
for the mobile app, re-used rather than duplicated.

## W18 — Download link routes

**Decision:** Accept default, refined by the Section-0 finding above: `/android/cue-<name>-
<code>.apk` and `/android/latest.apk` route handlers validate the filename strictly against
`^cue-(\d+\.\d+\.\d+)-(\d+)\.apk$` or `latest.apk`, resolve the release, verify a parsed name/code
pair actually matches that release's real version name (rejecting a URL that names one release but
resolves another), and 302 to the presigned URL the (already-GET) `release-download` contract
returns. `Cache-Control: no-store`. No function-level fix needed.

## W19 — Portal on small screens

**Decision:** Accept default. No redesign. The portal layout holds down to 1024px; below that the
page scrolls horizontally rather than reflowing, and data tables scroll within their own wrappers
as the design already specifies.

## W20 — Auth landing routes

**Decision:** Accept default, refined by the Section-0 finding above: `/super-admin/login`,
`/super-admin/forgot-password`, `/super-admin/reset-password`, `/super-admin/accept-invite?token=…`.
`ADMIN_PORTAL_URL` is set to `<origin>/super-admin` so the existing `admin-invite` function's
`acceptUrlFor()` needs no code change. The two landing pages with no design counterpart
(forgot-password confirmation, reset-password form) are built in the login-card style; their copy
is listed in the Phase 3 report's "Design Gaps and Adaptations".

---

# Product-scope decisions (PS1–), made after Phase 4

Decisions that change what the product *is*, rather than how a designed feature is built. Numbered
PS1, PS2, … so they can't be confused with the phase-scoped D/M/W series above. Each one names the
single commit that implements it so it can be reverted whole.

## PS1 — Currency recognition is removed from the MVP

**Decision (2026-10-01, product owner):** Remove currency recognition from the product entirely.
This is **not** a deferral behind a feature flag and not a "simulated, labelled as such" feature —
the code, copy, screen, route, contract and marketing card are deleted. It is implemented as one
clearly-labelled commit (*"Remove currency recognition from the MVP (PS1)"*) so that, if a real
classifier is ever built, `git revert` of that commit restores the whole feature surface in one step.

**Why** (the reasoning is in `docs/perception-research.md` §4.5):

1. **No general detector recognises Indian banknotes.** Off-the-shelf on-device detectors
   (COCO-trained models, ML Kit) have no banknote class, and ML Kit Text Recognition reads
   characters, not note designs. Nothing can be dropped in.
2. **A real classifier is its own workstream.** It needs a labelled dataset across every
   denomination in circulation, in the conditions real notes are actually in (folded, worn, damaged,
   poor light — published Indian-note datasets are 3,700–10,000+ images and still treat damaged
   notes as a separate problem), then training, validation, and threshold tuning against real
   misclassifications. That does not fit inside a perception MVP built on a single Android phone.
3. **A confidently wrong denomination costs the user money.** For a blind or low-vision user who
   cannot cross-check a note by sight, a spoken "₹500" for a ₹50 is an actively harmful answer, not a
   degraded one. Shipping a simulated reader that returns a *random* note — which is all the current
   implementation can do — alongside real perception would put a fake, confidently-spoken answer
   next to real ones. Removing it is safer than labelling it.

**What was removed**

- *App:* the Currency screen and route (`src/app/currency.tsx`, its test), the "Read a note"
  button on Home and its `goCurrency` handler, the `currency` screen title / `RouteKey` / tab
  mapping / hardware-back case, the `CurrencyRecognizer` + `CurrencyReadResult` contract, the
  `SimulatedCurrencyRecognizer` (and test) and its `services.currency` entry, every currency string
  in `copy/main.ts` (`holdNoteInView`, `noteReadResult`, the note hints, the confidence alert titles
  and details), the ₹→"rupees" speech normalisation in `SpeechController` (its only purpose was
  currency reads — see M13), and the now-unused `banknote` icon.
- *Home layout:* "Emergency call" is now full width, filling the space the 2-up grid left.
- *Website:* the Currency Recognition feature card and its mini-visual; the Key features grid is
  now 3-across from 1024px up and a single column below (the 768–1023 range is deliberately one
  column rather than a 2+1 layout so no card is orphaned or stretched; verified at 1180/1024/768/360).
- *Sample data:* the 2.3.0 sample release note (`supabase/seed.sql` and the web mock fixtures) no
  longer mentions currency recognition.
- *Tests:* the copy-completeness test no longer expects the removed prototype string
  (*"Hold the note anywhere in view."*). Instead the removed strings are listed in
  `REMOVED_PROTOTYPE_STRINGS` and the catalogue is asserted **not** to contain them, so they are an
  intentional, visible exclusion — the same way the two M7 SOS lines are — and re-adding one is a
  reviewed decision rather than an accident.

**Verified not affected:** Phase 1's schema, RPCs, Edge Functions, pgTAP tests and `packages/shared`
contain no currency reference (searched for currency / banknote / rupee / denomination / ₹; the only
hit anywhere under `supabase/` was the `seed.sql` sample release note above, and `saved_places.note`
is an unrelated free-text place note). No migration is needed, and the hosted project is unchanged.

**Left as-is on purpose**

- `design/design_handoff_cue_final/` (the original design bundle) still contains the currency screen
  and website card. It is the frozen source-of-truth reference, not shipped code; it is not edited.
- `docs/phase-2-report.md` is a point-in-time report and still describes the Currency screen as
  built in Phase 2. It is historical; this decision supersedes it.
- `formatAlert`, the `DetectionEngine` contract and the alert-confidence concepts elsewhere in the
  app are unrelated to currency and are untouched.

**If a real classifier is ever built:** revert the PS1 commit to get the screen, contract and tests
back, then replace `SimulatedCurrencyRecognizer` with a real implementation behind the same
interface — and decide the website copy at that point, not before.

## PS2 — Real obstacle detection on the Guiding screen with RF-DETR Nano

**Decision (2026-10-02, product owner):** "RF-DETR Nano is the better version for my application —
continue with it and integrate it in the main application." The spike's numbers are in
`docs/perception-research.md` §3.11. On the A35 it was not clearly more accurate than SSDLite
(27% vs 29% top-1, 48% vs 45% top-3), but it was better on several objects that matter, and it is
Apache-2.0. It is about 7× slower (~1.1 s per frame), which is accepted.

**What it does now (apps/mobile)**

- **Guiding uses the phone's back camera in a Cue development/release build.** It takes a silent
  still photo about once a second (P3), runs RF-DETR Nano on the phone through
  react-native-executorch, deletes the photo, and turns what it finds into `obstacle` alerts. These
  go through the same `formatAlert` → live feed → activity log → speech path as before. No photo
  leaves the phone. The model file (its size not yet measured) downloads once on first use and is then cached, so the first
  run needs internet.
- **Only `obstacle` alerts are real.** In camera mode the scripted demo alerts (path clear, crowded,
  step down, turn right, arriving) are **not** played. Mixing them in would put made-up alerts next
  to real ones, and P5 forbids a "path clear" derived from silence. An empty frame says nothing.
- **Which objects trigger an alert (P6/P8).** `src/services/perception/cocoLabels.ts` holds the
  class table, rebuilt against the model's real 80 COCO labels (a test asserts it covers exactly
  those 80). Each label has a spoken name ("dining table" → "Table", "couch" → "Sofa",
  "cell phone" → "Phone") and a hazard flag. Live alerts are spoken only for walking hazards:
  people, animals that share a pavement, vehicles, street furniture, furniture, suitcases, fridges.
  Everything else (bottles, laptops, cups…) is named only when the user asks.
- **"What's in front of me?"** The Guiding screen's swipe gesture (M3) now answers from the latest
  camera frame. It names up to three things with their direction, the object covering the centre
  first (the revised centre rule from §3.11), e.g. "I can see: Bottle, straight ahead; Chair, on
  your left." If the frame is more than 5 s old it says the camera is still starting, and if
  nothing is recognised it says so. It never says the way is clear.
- **When an alert is spoken (P9).** Alerts need confidence ≥ 0.5; the swipe answer uses ≥ 0.35. An
  object must appear in 2 of the last 3 frames, so a one-frame flicker is ignored at a cost of about
  a second. The same object in the same direction is not repeated within 10 s, and the same object
  in a new direction not within 4 s. The biggest hazard box in the frame wins, as a rough "nearest".
  These are starting values to tune on the device. They are not measured optima.
- **Direction and distance (P4, P7).** Direction comes from the box's horizontal third (left /
  ahead / right). `"ahead"` was added to `Direction`, and the §6 "straight ahead" sentences are now
  in `formatAlert` (golden tests unchanged; new tests added). **No distance is spoken for camera
  alerts**, because one camera cannot measure it. Camera alerts use new distance-free sentences
  ("Chair ahead, on your left." / "Chair, left." / "Chair detected ahead, slightly to your left.").
  These sentences, and the six new Guiding status lines in `copy/main.ts`, are **proposed copy
  pending the product owner's approval**. Qualitative proximity ("close") is still owed under P7.
- **Fallbacks.** Expo Go, Jest, or a refused camera permission → the original simulated demo,
  unchanged (`src/features/guiding/loadObstacleCamera.ts` loads the native code lazily, so the app
  still runs where it doesn't exist). If the camera or model fails mid-guiding, Cue says "The
  camera could not start. Use your cane." and shows the error. It does **not** switch to fake alerts.
- **UI addition (not in the design):** a 160 px camera preview and one status line under the voice
  status on the Guiding screen. The preview is hidden from TalkBack. It is there so a sighted tester
  can see what the camera sees. Whether it stays for blind users is open.

**Build changes**

- New dependencies (licences re-checked at install time, P2 — all MIT): `react-native-executorch`
  0.10.4, `@shopify/react-native-skia` 2.14.0 (JPEG decode), `expo-camera` ~57.0.6,
  `react-native-worklets` 0.12.2, `react-native-blob-util` ^0.24.0. The spike ran Worklets 0.10.4,
  but the app already contains Reanimated 4.6.0 (via Expo Router), whose Android build refuses
  anything below Worklets 0.12 (first EAS build failed on exactly that). ExecuTorch accepts
  0.10.0 up to, but not including, 0.13.0, so 0.12.2 is allowed — **but that exact combination was
  not run on the A35**; if detection misbehaves on the phone, this is the first thing to suspect.
- `pnpm-workspace.yaml` allows react-native-executorch's postinstall (`allowBuilds` for pnpm 11+, the older `onlyBuiltDependencies` for pnpm 10) (it downloads the native
  ExecuTorch/XNNPACK/OpenCV libraries; pnpm 10 skips install scripts by default). The root
  `package.json` limits it to `objectDetection`; in a hoisted workspace the library reads that
  block from the root manifest.
- `expo-camera` config plugin added (camera permission text; no audio). `expo-dev-client` moved
  to `dependencies` so it is autolinked in the EAS build.
- `apps/mobile/eas.json` (development profile, APK, **arm64-v8a only**: the first full build's Gradle process was killed during the C++ compile of ExecuTorch, Skia and Worklets for four chip types at once, which looks like running out of memory on the build machine. `ORG_GRADLE_PROJECT_reactNativeArchitectures=arm64-v8a` cuts the native work to one ABI. The dev APK therefore runs on real arm64 phones such as the Galaxy A35, not on x86 emulators.)
  The second arm64-only build still lost its Gradle process, now during the Reanimated C++ compile
  while ExecuTorch and Skia were also compiling, so `app.config.ts` also sets
  `org.gradle.parallel=false` and `org.gradle.workers.max=1` (a small config plugin writing
  `gradle.properties`): one native library at a time. Slower, flat memory. Still unverified on EAS. The EAS project ID is set by hand in
  `app.config.ts` (`extra.eas.projectId`), because `eas init` cannot write into a dynamic config.
- **The main app can no longer show real detection in Expo Go.** It needs one EAS development
  build (one of the free tier's 15 Android builds a month, P1).

**Not done / not verified:** not yet run on a phone. Typecheck, lint, all unit/screen tests and an
Android Metro export pass in the sandbox, but the native build and on-device behaviour are
unverified until the EAS build is installed. Screen-off guiding (M2) is unchanged: guiding stops
when the app backgrounds. The battery cost of running RF-DETR at ~1 frame/s during guiding is unmeasured.

## PS3 — Targeted fixes: SOS panel, app-bar logo (2026-10-04)

Four-item change request; items 1 and 4 are done, items 2 and 3 are waiting on the product owner's answers.

**Emergency (SOS) screen rendered white — root cause.** Not a crash and not a theme token. The screen
rendered fine (every element existed in the tree and in the tests), but the pressable panel had **no
`backgroundColor` at all**, and the shell's content area behind it is `surface.page` (`#F6F8FB`). All of
its text, the ring and the hold-box border were white, so they drew white on off-white (1.06:1). The
design's panel is a literal `background:#D64545` (prototype line 419); the port copied the white text and
dropped the red. No colour token was wrong, so nothing else is affected by it. The no-contact state had
the same flaw (white icon and text straight onto the page). The existing tests passed because none of them
looked at styles. Fixed in `src/app/sos.tsx`; `sos.test.tsx` now fails if the panel loses its background
(checked by deleting the line and watching it fail), if text contrast drops below 4.5:1, if the no-contact
state loses the panel, or if a dark system theme changes it. The app is locked to a light theme and every
SOS colour is a fixed hex, so there is no theme-dependent token.

**Deviation from the design, for approval.** The design's `#D64545` with white text measures 4.38:1, below
the 4.5:1 AA minimum, and the old `#FFE2E2` secondary text measured 3.59:1. The panel is now `#D24141`
(white text 4.59:1) and every line of text is white. To revert, change `SOS_PANEL_BG` in
`src/features/sos/sosTheme.ts`. The ring-pulse stops under "remove animations" (parked invisible, no longer
left at half opacity). The amber focus ring is drawn as amber over a navy inner line, because amber alone
is only 2.5:1 on the red panel and 1.6:1 on the page.

**Logo.** The app bar already shows `cue-mark.png` on every screen without a back button (Home included),
so no second logo was added. It is now hidden from the accessibility tree (it had no announced label, but
this makes it explicit and tested) and 40px instead of the design's 32px, which sat visibly smaller than the
44px profile button beside it. That 44px button already sets the bar height, so the bar does not grow.
`IconButton` (back, profile) also gained the amber focus ring, which only shows for keyboard or switch focus.

**Found while checking, not yet changed.** The static *Earphones* row (Home, and the pairing screen) renders
with its icon stacked above the text and none of the row's padding, background or border. `ListRow` gives
its container a `style` *function*, which only a `Pressable` understands; for a row with no `onPress` the
container is a plain `View`, which ignores it. Both Earphones rows also say "Connected" unconditionally,
as do four copy-catalogue lines. Waiting on the product owner's answer to item 2 before touching them.

**Not done, awaiting confirmation:** item 2 (Earphones) and item 3 (direct emergency call; adds the
`CALL_PHONE` permission, so it needs a new EAS build). The "location has been sent as a message" copy is
**not** present: it was removed under M7 (`copy/sos.ts`, `docs/decisions.md`).

## PS4 — Guiding camera: shutter flash, startup rebind, hidden frame errors (2026-10-04)

**Report from the first device run:** on Guiding (from a saved place), the camera preview "shutters" but
no obstacle is detected and nothing is spoken.

**Found and fixed (`src/features/guiding/ObstacleCamera.tsx`, `src/app/guiding.tsx`):**

- **The "shuttering" was expo-camera's capture animation.** `animateShutter` defaults to `true`, which
  paints the preview white on every `takePictureAsync` (Android `ExpoCameraView.takePicture`). Guiding
  captures once a second, so the preview flashed once a second. Now `animateShutter={false}`.
- **The camera opened at full resolution, then rebound.** `pictureSize` started `undefined`
  (CameraX `HIGHEST_AVAILABLE_STRATEGY`) and was only set to 640×480 inside `onCameraReady`, the same
  moment the capture loop started, so the first captures raced a camera that was reconfiguring. It
  now starts at 640×480, as the spike did, and only changes on a phone that doesn't list that size.
- **Frame failures were silent and, once reported, permanent.** Errors were swallowed until three in a
  row, then the status stuck on "could not start" even if later frames worked. Every failed frame is
  now logged (`[cue] Obstacle frame failed …` in Metro / logcat), the error clears on the next good
  frame (Cue then says "Camera on" again), and a capture that never settles times out after 5 s
  instead of stalling the loop for good.
- **Download progress was multiplied by 100 twice.** react-native-executorch reports 0–100; the status
  line now shows the right percentage.
- **New, on-screen only:** a "Camera sees: …" line under the camera status, updated every frame with
  up to three recognised objects and their direction (hazard or not), or "Camera sees nothing it
  recognises." It is not spoken. It shows whether detection is running, separately from whether
  there was anything worth an alert.

**Which objects are spoken: product-owner direction (2026-10-04).** "When they are not a hazard there is
no need to speak. If it's a hazard, Cue has to speak even if it's an everyday object." So hazard is now
decided by *where* an object is, not only by *what* it is:

- Hazard kinds in `cocoLabels.ts` (people, animals, vehicles, furniture, street furniture) are spoken
  wherever they are in view, as before.
- Any other recognised object (bottle, bag, box-like things, laptop…) is spoken **only when it is in
  the walking path and close** (`PATH_RULE` in `src/services/perception/obstacles.ts`): its box
  overlaps the middle third of the frame, **and** either its bottom edge reaches the lowest quarter
  of the frame (low and near, e.g. on the floor just ahead) or it fills at least 20% of the frame
  (close enough to walk into). Off to the side, or small and high in the frame (far away, on a
  shelf), it stays silent and is only named by the swipe gesture.
- Alert gating is unchanged: ≥ 0.5 confidence, 2 of the last 3 frames, no repeat of the same object
  within 10 s.

One camera cannot measure distance (P7), so "close" is read from position in an upright frame. The
three numbers are starting values to tune on the phone (P9). Known trade-off: a cup on a table right
in front of the user also reaches the bottom of the frame and will be spoken.

**Not verified on a device.** If frames still fail, the logged message usually shows which step failed
(photo, decode or model). The Worklets 0.12.2 / ExecuTorch pairing noted under PS2 is still untested on the A35.
These are JavaScript-only changes, so a Metro reload of the existing development build picks them up.
No new EAS build is needed.

## PS5 — Camera obstacles measured in feet, with a sidestep (2026-10-04) — revises P7

**Product-owner direction:** "The model has to measure objects in feet. If a sofa is ahead and it's a
hazard, Cue must say 'Sofa ahead, move three feet right'." This replaces P7 (qualitative proximity only,
no spoken distance) for camera alerts.

**How it is measured** (`src/services/perception/geometry.ts`). The phone has no depth sensor, so this
is the bounding-box method from `perception-research.md` §4.1: each of the 80 classes now has a typical
real-world height and width (`cocoLabels.ts`), and distance ≈ real size × focal length ÷ box size in
pixels. The focal length is read once from the photo's EXIF (`FocalLengthIn35mmFilm`; 26 mm, a typical
phone main camera, if missing). Height is used first (it changes least with which way the object is
turned); width if the top or bottom of the box is cut off by the frame; no distance at all if both are.
The object's left and right edges then come from where the box sits horizontally.

**What Cue says** (`formatAlert.ts`, alert detail "normal"; brief and detailed variants are tested):
- In the way, with a clear side: "Sofa ahead, move three feet right." The sidestep takes the user's
  centre line past the object's nearer edge plus 0.45 m (half a body plus room). It never points to a
  side the frame cuts off, because the object may continue past the edge of the photo.
- In the way, both sides cut off: "Sofa ahead, about four feet, blocking the way."
- A hazard kind that is not in the way: "Chair on your left, about six feet away."
- No measurable distance: the earlier distance-free sentence ("Sofa straight ahead.").
- The swipe answer and the on-screen "Camera sees" line now include "about N feet" for each object.

**Accuracy: read before relying on it.** Expect ±20–40% for people and worse for chairs, tables,
plants and other things whose size varies widely. A small armchair taken for an average "chair" will
read further away than it is. To lean the safe way, distances round **down** and sidesteps round
**up**, and distance is capped at 9 m (about 30 ft). The size table and the 0.45 m clearance are starting values. Check them
with a tape measure using the "Camera sees" line before any user relies on the numbers.

Unchanged: which objects are spoken (PS4), alert gating, and the 10 s no-repeat rule. As the user
walks closer, the same object in the same direction is not re-announced with updated feet within
those 10 s.

## PS6 — Low camera vision: warn, then emergency call with hold-to-cancel (2026-10-04)

**Product-owner direction:** when the light is dim and objects are not clear, when there is no light, or
when the camera's view is interrupted, warn the user that camera vision is low and object detection may
vary, then take them to the emergency call. Holding anywhere for 2 seconds cancels the call and returns
them to navigation.

**Detecting it** (`src/services/perception/visibility.ts`, pure, unit-tested). Every decoded frame's
brightness is sampled (~2,500 pixels): average ≤ 25 of 255 is **dark**, a near-uniform frame (spread ≤ 9)
is **blocked** (lens covered, pocket, surface against it), average ≤ 55 is **dim**. Phone cameras brighten
dim rooms automatically, so "dim" is not set very low. All three are starting values to tune in real
rooms (P9). A single bad frame only shows "Camera vision is low. Object detection may vary." on the
Guiding screen. **Four bad frames in a row** (a few seconds) trigger the handover, which rides out a blink, a turn or a shadow.
Camera *failures* (the photo or model erroring) keep the existing "The camera could not start. Use
your cane." and do not call anyone: a failed first-time model download must not dial the contact.

**The flow.**
1. Guiding stops and opens SOS (`/sos?reason=low-vision&placeId=…`).
2. SOS speaks: "Camera vision is low. Object detection may vary. Calling Priya for help." It waits for
   that sentence to finish (new `onDone` on `SpeechController.speak`; 12 s fallback), then starts the
   countdown and says "Calling Priya in 10 seconds. Hold anywhere for two seconds to cancel."
3. **The countdown is 10 seconds, not the usual 3.** The user did not ask for this call. A 2-second hold
   must begin within the first second of a 3-second countdown, which is not a fair chance.
4. A 2-second hold anywhere on the red panel (during the warning or the countdown) cancels: "Call cancelled. Back to navigation.",
   and Guiding reopens for the same place. A tap does nothing (the existing "taps happen in pockets" rule).
5. After a cancel, the low-vision handover is **snoozed for 2 minutes**. Otherwise a dark room would send
   the user straight back to SOS. The on-screen note still shows meanwhile.
6. No emergency contact set: Cue says vision is low, that it cannot call, and to use the cane, then
   returns to navigation (also snoozed).

The user-started SOS (hold on Guiding, or the Emergency screen) is unchanged: hold to arm, 3-2-1, hold to cancel.
Not verified on a device: the thresholds especially need checking in a dim room, a dark room and with a
hand over the lens.

## PS7 — Up to four emergency contacts, called in priority order (2026-10-04)

**Product-owner direction:** let the user add 4 emergency contacts and set their priority. SOS calls the
highest-priority contact. After that call, a double-tap on the screen calls the next. After the call, a
3-second hold goes back to Home if SOS was started from Home, or back to navigation if it was started
from navigation because of low camera vision.

**Data.**
- `emergency_contacts` gains `priority smallint` (1–4). The primary key becomes `(user_id, priority)`.
  Existing rows become priority 1. Migration `20260101000018_emergency_contacts_priority.sql`.
- The app saves the whole list through one RPC, `set_emergency_contacts(jsonb)`. It is security invoker,
  so the table's own-rows RLS and check constraints still apply. Array order is the priority. A
  reorder is one transaction; done row by row it would collide on the key partway through.
- pgTAP `012_emergency_contacts_priority.sql` covers: 4 saved in order, reorder plus removal in one
  call, a fifth rejected with the old list untouched, phone check still enforced, priority range,
  empty list, users isolated, and no anonymous execute. Full suite: 138 assertions, run on the native
  Postgres 16 fixture (`scripts/local_db_test.sh`), not yet on a real Supabase project.
- App contract: `listContacts()` / `saveContacts(list)` replace `getContact()` / `setContact()`.
  `MAX_EMERGENCY_CONTACTS` lives in `@cue/shared`, next to `emergencyContactsInputSchema`.

**Emergency contacts screen** (Settings → Emergency contacts). A list of up to four, each showing
"Priority n". Each row has Move up, Move down, Edit and Remove. A contact's place in the list *is* its
priority, so two contacts can never share one and there are no gaps. Each button names its contact
for TalkBack ("Move Ravi up"). Every change saves at once. The add form hides at four. Settings shows
"Priya · sister, then 2 more".

**SOS.**
- The countdown (or the low-vision auto-call) calls **priority 1**.
- While calling: **double-tap** (two taps within 0.4 s) calls the next contact by priority ("Calling
  Ravi, priority 2, now."). After the last one Cue says there are no more.
- While calling: **hold 3 seconds** to leave. This is longer than the 2-second arm/cancel hold, so a slip
  can't close the emergency screen. A hold that started during the countdown doesn't count. It goes to
  **navigation** when SOS was opened from Guiding (the low-vision auto-call, or Guiding's own hold
  gesture, which now also passes the place), otherwise to **Home**. The hardware Back button stays
  blocked while calling, as before.
- The phone's dialer covers Cue during a call, so when the user comes back, Cue says what they can do:
  "Double-tap to call Ravi next, or hold for three seconds to go back home."
- TalkBack: a double-tap is TalkBack's own "activate", so "Call Ravi" and "Go back to home" are also
  offered as accessibility actions.
- The held-button label while calling changes from the prototype's "Call connected" (Cue can't know
  that) to "Hold 3 seconds to go back".

**Before shipping:** apply the migration to the hosted Supabase project (`supabase db push`) *before*
installing an app build with this change. The new app reads `priority` and calls
`set_emergency_contacts`, and both fail against the old schema. Older app builds' single-contact
upsert (`onConflict: user_id`) stops working once the migration is applied.

## PS8 — Switch emergency contact before calling (2026-10-04)

**Product-owner direction:** on the emergency screen, even before any call, a double-tap moves from the
high-priority contact to the next one.

- Before the call (while it says "Hold to call …", or during the countdown, including the low-vision
  auto-call), a **double-tap switches who will be called** to the next priority. It says "Ravi, priority 2."
  The headline and countdown name that contact, and nothing is dialled. When the countdown ends, or
  the user holds to arm, that contact is the one called.
- It **wraps back to priority 1** after the last contact. Nothing has been dialled yet, so cycling round is
  harmless, and it lets someone who went one too far get back. During a call, a double-tap still calls the
  next contact and stops at the last (PS7).
- An on-screen line shows the position: "Priority 1 of 3. Double-tap to switch to Ravi." TalkBack users get
  a "Switch to Ravi" accessibility action, because TalkBack uses double-tap itself.
- Lifting the finger after a completed 2- or 3-second hold also produces a "press" event, which is not
  counted as a tap. Otherwise a hold followed quickly by a tap could switch contact by accident.
- With one contact, a double-tap says "You have one emergency contact."

## PS9 — Text recognition with Google ML Kit: English and Hindi (2026-10-06)

**Product-owner direction:** add text recognition using Google ML Kit, opened from a yellow "Text
recognition" button on Home under "Emergency call" (reference image supplied). It should read English,
Telugu and Hindi.

**Telugu is not possible with ML Kit.** Text Recognition v2 has models for Latin, Chinese, Devanagari,
Japanese and Korean only. English (Latin) and Hindi (Devanagari) work; Telugu does not
(perception-research §4.4). The product owner chose **ML Kit now for English and Hindi, Telugu later**,
with a second engine once one has been tested on the phone. Until then the screen says "Reads English
and Hindi. Telugu is not supported yet." On Telugu text Cue says it found no text; it never guesses.

**What was built.**
- **Home:** a yellow (accent) "Text recognition" button under Emergency call opens `/readText`.
- **Text recognition screen** (`src/app/readText.tsx`):
  - A camera preview and a "Read text" button. Tapping the preview also reads.
  - One silent photo at the camera's full resolution, read by ML Kit on the phone, then deleted.
  - The text is spoken ("It says: …"), shown in large type, and saved to the Log. It also offers
    "Repeat" and "Read again".
- **Both recognizers run on every photo** (`src/features/reading/recognizeText.ts`). ML Kit reads one
  script per pass, and the Devanagari model also reads Latin letters. If any Hindi is found, its
  result is used (Hindi plus the English beside it); otherwise the Latin model's, which reads English
  better.
- **Reading order:** top to bottom, left to right within a row. Stray marks are dropped. Lines are
  joined with pauses. (`src/services/perception/textReading.ts`, unit-tested.)
- **Voice:** Hindi text is spoken with a Hindi voice (`hi-IN`). `SpeechController.speak` gained a
  per-sentence `language`. With TalkBack on, TalkBack's own voice reads it.
- **Nothing found:** "I can't find any text. Move a little closer, hold still, and try again." If the
  photo is too dark (the same check as PS6): "It's too dark to read. Find more light and try again."
- **Where ML Kit isn't built in** (Expo Go, Jest), the screen says text recognition isn't available.
  It never shows made-up text. The setup Aim screen still uses the simulated reader.

**Dependency:** `@react-native-ml-kit/text-recognition` 2.0.0 (MIT; a community wrapper around Google's
ML Kit SDK, which is Google's own terms, free for on-device use). It bundles all five ML Kit script
models in the APK (roughly 4 MB each); Chinese, Japanese and Korean could be excluded later to save
space. It is an old-style native module, which React Native's New Architecture loads through its
compatibility layer — **not yet run on a device.** It needs a new EAS development build.

**Not verified on a device:** recognition quality on real signs, labels and pages; how the Hindi
voice sounds on the A35; and APK size.

## PS10 — Text recognition: same-language reading, Stop, and voice commands from anywhere (2026-10-07)

**Product-owner report and direction:** testing found inconsistencies. Improve accuracy, and read what is
seen in the same language instead of converting it into another. Add a Stop button under Read text. Make
text recognition available at all times, even without opening the feature:
- "Read text" uses the camera at once, recognizes the visible text and reads it aloud.
- "Stop" stops speaking at once.
- "Repeat" repeats the last recognized text.
- "Read text" again scans the current view and reads the new text.

**Why text came out "converted" (PS9's design), and the fix** (`src/services/perception/textReading.ts`):
- PS9 took the whole Devanagari-model result whenever it saw any Hindi. That model reads English worse.
  Without Hindi it took the Latin model's result, and the Latin model turns Hindi (and Telugu) into
  Latin-letter nonsense. The whole reading was then spoken with one voice, so English got a Hindi voice
  or Hindi an English voice.
- Now each recognizer is trusted only for its own script, **block by block**. Hindi blocks come from the
  Devanagari pass. English blocks come from the Latin pass, and any Latin block lying over a Hindi block
  is dropped as a misreading of it.
- **ML Kit's own per-line confidence** drops lines it is unsure of (below 0.5, a starting value). That is
  what a misread unsupported script, such as Telugu, usually produces. The community wrapper did not pass
  confidence through, so `patches/@react-native-ml-kit__text-recognition@2.0.0.patch` adds it (pnpm
  `patchedDependencies`). The patch reads `getConfidence()` by reflection: it compiles on any ML Kit, and
  where the method is missing the field is absent and no line is dropped. **Whether ML Kit 16.0.1
  reports confidence is unverified until the device build.**
- **Each line is spoken in its own language's voice:** English with the English voice, Hindi with `hi-IN`.
  Consecutive lines in the same language are spoken together, and mixed text alternates voices. Nothing
  is translated or transliterated. "It says:" is spoken in English first.

**Stop button.** "Stop reading" (red) sits under Read text on the Text recognition screen. Repeat stays
below it once something has been read.

**Text recognition from anywhere** (`src/features/reading/TextReadingProvider.tsx`, at the app root).
Read, Stop and Repeat live in one shared service, used by the screen's buttons and the voice commands.
- **The camera:** Android lets one screen use the camera at a time, so a photo comes from the camera
  already open:
  - on the Text recognition screen: its full-resolution camera;
  - during Guiding: the obstacle camera, at 640×480. Big signs are fine; fine print isn't. The two never
    take a photo at the same time.
  - anywhere else: a small camera card appears at the bottom of the screen for the moment it takes.
- **Stop** silences everything Cue is saying. A reading that finishes after Stop is shown, not spoken.
- **Read text** stops whatever Cue is saying first, then scans.
- **Repeat** with nothing read yet says so.

**Voice commands** (`src/features/voice/`, `src/services/voice/`). `expo-speech-recognition` 57.1.0 (MIT,
wraps Android's own speech recognizer). It listens continuously while Cue is open:
- **"Read text"** (also "read the text", "read this"), **"Stop"** ("stop reading"), **"Repeat"**
  ("repeat that", "say that again"). An optional "Cue"/"OK Cue" before and "please" after are fine.
- **Only a whole utterance counts.** "The bus stop is ahead" is never "stop", and "read text messages"
  is never "read text". "Stop" acts as soon as it is heard; the others wait for the finished phrase.
- **Cue ignores its own voice:** a command whose words are in what Cue is saying right now is ignored,
  so reading a STOP sign aloud doesn't stop itself. Earphones (Cue's assumed setup) avoid this anyway.
- **Privacy:** **on-device recognition only** (`requiresOnDeviceRecognition`), so no audio leaves the
  phone. On a phone without an on-device recognizer, voice commands stay off rather than stream the
  microphone to a server. It tries Indian English, falls back to US English, and asks Android once to
  download an on-device English model if none is installed.
- It listens only while Cue is in the foreground (pausing for the background and phone calls), and only
  if the microphone was allowed during setup. It never asks for permission itself.
- Android's recognizer stops on its own from time to time. It is restarted quickly after a normal end,
  with growing pauses after repeated errors (up to 30 s).
- **During Guiding**, an obstacle alert (danger priority) interrupts text being read, by design.

**Verified here:** 500 unit and screen tests, lint, typecheck and an Android Metro bundle. The lockfile
changes only the two packages' entries. A frozen install is checked with pnpm 12.4.2, the version used
locally and on EAS.

**Not verified on a device:** recognition quality, whether confidence arrives, the Hindi voice, voice
commands with and without earphones, battery use of continuous listening, and the Android microphone
indicator being on whenever Cue is open (expected). A new EAS development build is needed: two native
changes (the patched ML Kit wrapper and expo-speech-recognition).

## PS11 — Device-test fixes: voice "Stop", main text only, clear Hindi (2026-10-08)

**Product-owner report from testing the PS10 build:**
1. the "Stop reading" voice command doesn't work;
2. Cue reads unnecessary text — read only the highlighted text (the text nearest the screen);
3. the Hindi voice is unclear: words are read but can't be understood.

**1. Voice "Stop"** (`services/voice/voiceCommands.ts`, `listenLoop.ts`).
- Likely cause: without earphones the microphone hears Cue reading at the same time as the user says
  "stop". The recognizer returns one sentence ("…trains to central stop"), and PS10 only accepted a
  command that was the whole sentence.
- Now "stop" (also "ruko", "quiet") counts **anywhere in what was heard**; stopping speech is harmless.
  The exception is when Cue itself said that word in the last 15 seconds (reading a STOP sign aloud):
  then it counts only if heard more times than Cue said it.
- "Read text" and "Repeat" still need the whole phrase.
- Recognizer errors while Cue is speaking (likely the microphone losing out to Cue's voice) no longer
  count as failures, so it restarts in 0.25 s instead of backing off.
- The longest back-off is now 5 s (was 30 s), so it is never deaf for long.
- A developer log line `[cue] heard: …` (Metro/logcat, dev builds only) shows exactly what the
  recognizer heard, for tuning on the phone.

**2. Main text only** (`services/perception/textReading.ts` `focusOnMainText`). The text the user means
is the biggest text near the middle of the view, because it is the nearest.
- Text whose middle is outside the central 80% of the photo is dropped (unless everything is outside it).
- The main block is the biggest text, with text nearer the centre favoured.
- Only text at least 60% of the main text's size is kept. A sign's big words and its slightly smaller
  second line are read; fine print, a licence number and a poster at the edge are not. A page of evenly
  sized print is still read whole.
- The photo's size comes from its header (Skia, EXIF-rotated). If ML Kit's coordinates don't fit that
  orientation, the centre rule is skipped and size alone decides.
- The camera preview shows a white guide box over the central area. The intro says to keep the text in
  the middle.
- Thresholds (80%, 60%) are starting values to tune on the phone.

**3. Clear Hindi** (`speech/voices.ts`, `TextReadingProvider`).
- Likely cause: asking Android for "hi-IN" alone doesn't guarantee a Hindi voice. Without one installed,
  Android reads Devanagari with the default English voice, which is unintelligible.
- Cue now picks an **installed Hindi voice explicitly**: offline ("local") first, then "enhanced"
  quality, never a network-only voice by preference. It speaks Hindi at **0.85× speed**, **one line at a
  time**.
- If the phone has **no Hindi voice**, Cue says so and how to add one (Settings → Text-to-speech →
  Google → Install voice data → Hindi) instead of reading gibberish. The Hindi text is still shown.
- Hindi lines need ML Kit confidence **0.6** (English stays 0.5), because a misread vowel sign makes a
  spoken Hindi word unrecognisable.

All JavaScript: **no new EAS build** is needed if the PS10 build is installed; a Metro reload picks it up.
517 tests, lint, typecheck and an Android bundle pass. Not verified on a device.

## PS12 — Hindi still unclear after PS11: TalkBack bypass, cleaner Hindi text, a voice test (2026-10-08)

**Product-owner report:** the Hindi voice is not improved at all.

**Found: PS11's Hindi voice was never used with TalkBack on.**
- With TalkBack on and "Cue will pause while TalkBack speaks" enabled (the default), `SpeechController`
  sent every sentence to `announceForAccessibility`. TalkBack reads that in its own voice, usually
  English, and ignores the language and voice Cue chose.
- For blind testers using TalkBack, Hindi was therefore always read by an English voice, before and after
  PS11. Fix: a sentence that asks for a language or voice now always goes straight to TTS, TalkBack on or
  not. Everything else still goes through TalkBack as before.

**Cleaner Hindi text** (`cleanLine` in `textReading.ts`). Even a good voice is unintelligible on badly
recognized text:
- Unicode NFC, so each letter and its vowel sign reach the voice as one character.
- The danda "।" that OCR reads as `|`, `I` or `l` after Hindi words is restored. Voices otherwise say
  "vertical bar" or "I" mid-sentence.
- Lone vowel signs (OCR fragments) and stray single Latin letters inside Hindi are dropped.
- In every language, symbols a voice reads out by name (`| * # _ ~ < > [ ] { } =` and bullets/arrows) are
  removed.
- **Per-word confidence:** a word ML Kit scores below 0.4 is dropped from its line instead of the whole
  line being kept or lost. This uses the per-word confidence the PS10 patch exposes, if this ML Kit
  version reports it.

**"Test Hindi voice" button** on the Text recognition screen. It speaks a fixed, correctly written Hindi
sentence with the Hindi voice Cue chose, or says that none is installed.
- **If the test sentence is clear but readings aren't:** the problem is the recognized text, not the
  voice.
- **If the test sentence is unclear:** the phone's Hindi voice itself is the problem. Install or update it:
  Settings → Text-to-speech → Google → Install voice data → Hindi (India).

The dev log now prints each Hindi line spoken and the voice used (`[cue] Hindi: <voice> | <text>`). "No
Hindi voice" is no longer remembered, so a voice installed mid-session is found on the next reading.

JavaScript only: a Metro reload of the PS10 build picks it up. 525 tests pass. Not verified on a device.

## PS13 — Read only the text in the guide box, one piece of text, a second look for Hindi (2026-10-08)

**Product-owner report:** Cue still reads unnecessary text and should focus on the actual text; Hindi
accuracy should improve again.

**Why PS11's focus wasn't enough.** It filtered *after* recognition, using ML Kit coordinates matched
against the photo's size, which could be skipped when the orientation didn't match. It also kept every
large text anywhere in the view.

**1. Crop to the guide box before recognition** (`features/reading/cropToGuide.ts`,
`services/perception/guide.ts`).
- The photo is cut down to exactly the area inside the white guide box. Skia decodes it upright and
  writes the cut-out as a JPEG; ML Kit reads only that. Text outside the box can't be read at all.
- The preview shows the photo scaled to fill the view, so the box covers a different share of the photo
  than of the preview. `guideRegion` maps it using the preview's on-screen size, which the camera reports
  with each photo.
- The box and the crop use the same inset (10%).
- Cameras that don't report their size (Guiding's) use the box inset from the whole photo.
- If cropping fails, the whole photo is read, with a warning in the log.

**2. One piece of text** (`focusOnMainText`). After the main text is chosen (biggest, nearest the
centre), only text that touches it is kept: within 1.5 lines of the main text's size, growing outwards.
- The next lines of the same sign or paragraph are read.
- A second sign of similar size elsewhere in the box is not.

**3. A second look for Hindi** (`TextReadingProvider`).
- When the first photo has Hindi, or nothing was found, Cue takes a second photo 0.25 s later and keeps
  whichever reading has more confident text (`readingScore`: confidence × letters).
- One blurred or badly lit frame then can't spoil a Hindi reading.
- English readings found at once still take a single photo. Both photos come from the same camera
  session, so the camera card doesn't reopen.
- All photos and crops are deleted afterwards.

The dev log shows each attempt (`[cue] read: … | score …`). JavaScript only (Skia and expo-file-system are
already in the build): reload the PS10 build. 534 tests and an Android bundle pass. Not verified on a
device.

## PS14 — Reading distant signs, and only text that makes sense

**Request:** Cue asked users to hold the phone ~30 cm away, but with a camera on glasses signs are far away. Read distant text, and still read only the highlighted text, only things that make sense.

**Decisions:**
- **No distance instruction.** The intro now says "point at a sign, near or far, with the text in the white box".
- **Close-up of the middle of the box.** `cropToGuide` also cuts the middle half of the guide area (each way) and draws it 2× bigger. ML Kit reads both the box and the close-up (Latin + Devanagari each). `mergeCloseUp` moves close-up text back onto the box's coordinates, replaces the blurry full-view reading of the same sign (overlap ≥ 40%), and drops close-up text cut by its edge (the full view has it whole). The main-text focus (PS11/13) then picks the sign as before, so "highlighted text only" is unchanged.
- **Full resolution during Guiding.** Detection photos are 640×480: a distant sign is a few pixels there. For a reading, the Guiding camera switches to its largest 4:3 size, waits 1.2 s, takes one photo (one retry), and switches back. Detection pauses for about two seconds.
- **"Makes sense" filter** (`textSense.ts`). Distant text comes back with fragments ("lrnJ0", "qxz", a lone vowel sign). Each word is checked by shape, not a dictionary (works for names): English case pattern, vowels, no triple letters or five-consonant runs, with exceptions for numbers, prices, times, units (mg, km, hrs, Rs), abbreviations (ATM, Rd.); Hindi by Devanagari spelling rules (every vowel sign and virama follows a consonant, no two vowel signs in a row, no dangling virama). A line is spoken if ≥ 60% of its words pass; long digit strings (barcodes) are dropped.
- Lint fix: the `withCamera` parameter `use` was mistaken for React's `use()` hook; renamed `run`.

**Cost:** four ML Kit passes instead of two per photo (run in parallel), and ~2 s extra to take a reading during Guiding. JS-only: no new build needed.

## Navigation step A — Real walking directions (Google Routes API)

**Request:** real-time location for actual navigation; Google chosen as the map provider.

**Decisions:**
- **Routing on the server.** New Edge Function `walking-route` (deployed to cue-production, `verify_jwt` on) calls Google Routes API `computeRoutes` with `travelMode: WALK`, `languageCode: en-IN`, metric. The key is the Edge Function secret `GOOGLE_MAPS_API_KEY` (set by the product owner; never in the app or repo). The function also checks the caller is a signed-in user (`/auth/v1/user`), not just a holder of the public anon key, so the paid key can't be used by anyone with the app bundle. Errors map to `not_configured` (no key, or Google 401/403), `no_route`, `too_far` (> 25 km straight line), `unavailable`. Deno tests: `walking-route/index.test.ts`.
- **Tracking on the phone.** `expo-location` `watchPositionAsync` (BestForNavigation, 1 s / 1 m) and `watchHeadingAsync`. `RouteTracker` (pure) snaps each fix to the route, prefers forward progress where a route doubles back, ignores fixes worse than 50 m (says "GPS signal is weak" once), and calls off-route after 3 fixes more than 25 m (or the fix's accuracy, if worse) from the route.
- **What is said.** For each turn, once each: "Continue 200 metres, then turn left onto MG Road" (if more than 60 m away), "In 30 metres, …", "Now, …". Start: "Route to Office: 650 metres, about 9 minutes. Head north on …" plus, with a compass reading, "With the phone pointing ahead, the route starts at your 2 o'clock." Arrival within 12 m of the end: "You are near Office. GPS is only accurate to a few metres, so the entrance may be a few steps away." Street distances are in metres; obstacle alerts stay in feet.
- **Priority.** Hazards (danger) interrupt directions; a direction not spoken within 15 s is dropped rather than said late. Directions appear in the live alert list and activity log. Repeat (tap) says a hazard again if it was in the last 10 s, otherwise the route status ("200 metres to Office. Next, turn right onto MG Road in 100 metres.").
- **Re-routing.** Off route → "You seem to be off the route. Finding a new one." and a new route from the current fix; at most one every 20 s and 10 per walk (each is a paid request).
- **No silent failure.** No location permission, no fix in 20 s, not configured, no route: Cue says so and that obstacle alerts are still on. The scripted demo never plays alongside real directions.
- **Practice walk** (Settings, stored on the phone only): a pretend GPS that walks the real Google route from the current location at 1.4 m/s and wanders 40 m off once at 40% to show re-routing — for testing indoors.
- **Not yet (later steps):** background navigation with the screen locked (needs a foreground service and a new build; Guiding still stops when Cue leaves the screen), searching places by name (Places API), real walk times on the Places list (still the simulated ones), Hindi directions.
- **Fix after first device test:** a place saved with "Add place" is where you stood, so a practice walk from there arrived at once. A practice walk now starts 400 m south-west of the place when you are within 150 m of it. Directions now show in their own "Directions" card above the live alerts (tap it for the route status), so a run of obstacle alerts can't push them off screen; the live alert list is hazards only.
- **Street names said in full:** Google shortens names ("High Sch", "VV Nagar Rd/VV Nagar Bus Stand Rd"); Rd, St, Sch, Hosp, Opp, Nr and similar are expanded and "/" is read as "or" before Cue speaks or shows a direction.

## Navigation step C — Finding places by name or address

**Request:** search any place from Start guiding, not only saved places.

**Decisions:**
- **Server:** new Edge Function `place-search` (deployed, `verify_jwt` on, signed-in users only, same Google key secret) calls Places API (New) Text Search with `regionCode: IN`, `languageCode: en-IN`, and a 10 km location bias around the user when Cue knows where they are. Returns at most 5 places: id, name, short address, position. Deno tests: `place-search/index.test.ts`.
- **Screen:** Start guiding keeps the saved-place filter ("Recent"/"Matches") and adds **Find places** (or the keyboard's search key). Results are listed and read out with straight-line distance: "2 places found. 1. Apollo Pharmacy, Dilsukhnagar Main Road, about 400 metres. 2. … Say a number or tap one to go there." Tapping a result starts Guiding to it; each has a **Save** button (label includes the address, so two branches of the same shop are told apart) that adds it to Places with the map-pin icon.
- **Voice:** "Say a destination" now really listens (it was a placeholder that always filled "Office"). It borrows the always-on on-device command listener (`ListenLoop.listenForText`) for one phrase, then, after Cue has finished reading the results (so Cue's own "2." isn't taken as the answer), for a number ("two", "number 3", "second", "ek", or "yes" for a single result; "to"/"for"/"do" are ignored as numbers). Only "stop" on its own cancels — "bus stop" is a place. Without voice input (no microphone permission, no on-device recognizer) Cue says to type instead.
- **Guiding to a result:** a search result has no database row, so it is kept in memory under a `search:<id>` id that Guiding (and SOS returning to Guiding) look up; it is not saved unless the user taps Save.
- **Fixes after the first device test of step C:**
  - *Voice heard Cue's own prompt* ("say the place you want to go to bus stop"): the always-on recognizer is already listening while Cue speaks. `withoutEcho` takes the longest run of words Cue just said (two or more, or the whole phrase) off the front of what was heard; "stop" glued to the prompt now cancels as it should.
  - *Wrong current location / wrong route start:* `getCurrentPosition` used expo-location's default (a quick, rough network fix, often 100 m+ off or stale). It now watches GPS at full accuracy until a fix is within 20 m (Add place: 15 m, waits up to 15 s; search: 30 m, 6 s; practice-walk start: 30 m, 8 s) and otherwise uses the best fix seen. Guiding waits up to 8 s for a fix within 20 m before asking Google for the route, instead of routing from the first (rough) fix. Places saved earlier with Add place may be slightly off and can be re-saved.
  - *Results too long, "stop" didn't cut them short:* each result is now its own short sentence — name and distance only, plus the area when two results share a name — after "N places found. Say stop to skip the list." With TalkBack on, Cue's sentences are TalkBack announcements that can't be interrupted mid-sentence, so one long sentence couldn't be stopped; short ones can. "Stop" skips the rest and Cue listens for the number straight away.

## Final submission — real data only, speech priorities, saved places, navigation coordination

**Request:** final version: no simulated or demo functionality; saved places with real addresses and current location; reliable "Stop"; navigation and obstacle alerts that don't drown each other out; a full route summary at the start.

**Removed (simulated or made up):**
- The mock/simulated service layer in the app: `EXPO_PUBLIC_SERVICE_MODE=mock` (and `lib/env.ts`), `services/simulated/*` (detection script, glasses, voice input that always heard "Office", sample text reader, fake walk times), the mock walking router and place search. The app container now has real services only. In-memory fakes of the Supabase repositories moved to `src/test/fakes` and are swapped in by `jest.setup.ts` for tests only.
- Guiding's scripted demo alerts: without a camera, Cue says obstacle detection is off ("Use your cane. Directions still work.").
- The glasses-pairing setup step (fake search, "Cue Glasses found. Battery 82 percent"). Setup is 3 steps: permissions, a **real** reading with the camera (ML Kit), gesture practice.
- Home's fake "Glasses · Battery 82 percent" and "Earphones · Connected" rows and launch line; they now show the phone's real camera and location permissions (tap to allow; opens settings when Android won't ask again). The activity log's shared status uses the same real data.
- The "Spatial tone" setting (it only made Cue say the words "Tone, then") and the "Practice walk" pretend GPS. The "Say 'Cue, be brief'" hint (no such command existed).
- Fixed example strings in speech: "earphones connected", "Platform 3", fixed voice-search result. The settings verbosity example is now produced by the same formatter as real camera alerts. These prototype strings are asserted absent in `copy/completeness.test.ts`.

**Speech (one queue, four priorities — `SpeechController`):**
- emergency > danger (imminent hazard) > turn (navigation instruction) > routine (descriptions, status, screens).
- Bug fixed: a cut-off sentence's late "stopped" callback used to mark the speaker idle while the next sentence was playing, so a second sentence could start on top of it (two queues at once). Engine callbacks now only count for the sentence still current.
- "Stop" (voice) silences at once and keeps automatic routine speech (obstacle descriptions) quiet for 8 s (`QUIET_AFTER_STOP_MS`); hazards and turns still get through. With TalkBack on, automatic, urgent and guidance speech is always spoken by Cue itself — TalkBack announcements can't be stopped — and only screen speech the user asked for goes through TalkBack.
- A new user action (`interrupt: true`: search, repeat, describe, choose, save…) replaces routine speech playing or queued; it never cuts a turn or a hazard.

**Navigation and obstacles together:**
- Only an obstacle in the way within 10 feet (blocking or needing a sidestep), or straight ahead with no distance, is critical (`isCriticalHazard`) and may interrupt; side or distant obstacles are routine and never interrupt.
- From 50 m before a turn until it is passed (`turnImminent`), routine obstacle descriptions are shown but not spoken. A hazard that cuts off a turn instruction triggers a fresh reminder with the distance at that moment (`turnReminder`), queued right behind the hazard. Detection keeps running throughout.
- Turns are announced at 40 m ("In 40 metres, …", about 30 s of walking) and at 10 m ("Now, …"); stale turn lines (>8 s queued) are dropped in favour of a fresh reminder.
- Start announcement, all from the Routes API result: "You're navigating to {name}, {address}. It's about {minutes} away, about {distance} on foot. {first step} for {its distance}, then {second step}." (Address omitted when it is only coordinates.)
- Arrival only from a fix accurate to 25 m. "You may be walking the wrong way" when progress drops 30 m behind the furthest point reached (once per episode). Instructions with an actual crossing ("Cross the road", "crosswalk") add "Check for traffic before crossing"; streets named "5th Cross"/"30th Cross Road" don't. Cue never says a crossing is safe.

**Saved places:** Add place finds an address with Google Places (`place-search`) and saves the chosen result's real coordinates, or saves the current GPS position (waits up to 15 s for a 15 m fix) with the street address from the phone's own geocoder (`expo-location` `reverseGeocodeAsync`, no extra Google API); name editable (typed or dictated), icon chosen. With no street address known, the GPS position is stored and shown as "No street address known: saved by GPS position" (never read out as numbers). The list shows name, address and icon; no walk times. Places persist in Supabase `saved_places` as before.

**Not verified here (needs a phone, and outdoors for navigation):** timing of turn announcements against real GPS lag, the 10-foot critical threshold on real camera distances, TalkBack behaviour, reverse-geocoder address quality, and voice "Stop" recognition while Cue is speaking.

## Delete saved places; Cue's voice with TalkBack on

**Request:** delete a saved place by long press; with TalkBack on (as on most blind users' phones), Cue's voice alerts weren't heard during navigation.

**Decisions:**
- **Delete:** long press on a place (with TalkBack: double-tap and hold, or "Delete place" in TalkBack's actions menu) speaks "Delete X? Choose Delete or Cancel." and opens a system dialog (Delete / Cancel), which TalkBack reads. Delete removes the row from Supabase `saved_places` (`RealPlacesRepository.deletePlace`; RLS already allowed deleting only one's own rows, so no migration) and refreshes the list; Cue says "X deleted." or that it couldn't. Rows have the hint "Double tap to start guiding. Double tap and hold to delete."
- **TalkBack:** the cause found in code was the "Duck under TalkBack" mode — on by default — which handed Cue's sentences to TalkBack as accessibility announcements instead of Cue's own voice (all of them before the final-submission change; screen messages after it). Announcements can't be stopped or prioritised, and recent Android versions drop them silently. Cue now always speaks with its own TTS voice, TalkBack on or off, like assistive apps used with TalkBack (Lookout, Seeing AI). The "Duck under TalkBack" switch is removed (the `duck_under_talkback` column is left unused). Android doesn't tell apps when TalkBack is talking, so the two voices can overlap when TalkBack reads something; to keep that rare on Guiding, the gesture area's label no longer changes with every alert (TalkBack re-reads a focused element whose label changes) and the once-a-second "Camera sees" line is hidden from TalkBack (still on screen). A failed TTS utterance is now logged as `[cue] Speech failed: …`.
- **Not verified here:** needs testing on the phone with TalkBack on. If Cue is still silent, the `[cue] Speech failed` lines and the phone's media volume (Cue's voice uses media volume; TalkBack has its own accessibility volume) are the next things to check.
- **Guiding buttons stay put:** the directions card and live alerts now scroll inside their own area (`guiding-feed`, flex 1) between the camera and the buttons; Repeat and Stop sit in a fixed row below it (`guiding-controls`), so new obstacle alerts no longer push them down the screen.

## Terms and privacy; checking the sign-up email is real

**Request:** terms and conditions on Create account; check the email address actually exists before accepting it.

**Decisions:**
- **Terms and privacy** (`copy/terms.ts`, `app/terms.tsx`, v1.0): opened from Create account ("Read the terms and privacy notice"); headed sections TalkBack can jump between, and **Read aloud** (one sentence per paragraph, so "Stop" works). Written for Cue as built: an aid, not a replacement for a cane or guide dog; detection and GPS limits; Cue never says a crossing is safe; emergency calls are ordinary calls, not 112; exactly what is collected and where it goes (camera and voice stay on the phone; position, destination and search words go to Cue's server and Google; the email domain to Google public DNS); providers (Supabase, Google, the email service); choices; Indian law. **Needs a lawyer's review and a contact address before public release.** The existing checkbox still has to be ticked.
- **"Does the email exist?" — two layers:**
  1. Before sign-up (works now): the domain after the @ is looked up with Google's public DNS-over-HTTPS (domain only): no such domain, or a domain that accepts no mail (null MX, or no MX and no address), is refused with a plain message, and a likely typo of a common provider ("gmial.com") gets "Did you mean asha@gmail.com?" with a one-tap fix. If the lookup can't run (offline), sign-up isn't blocked — layer 2 is the real test.
  2. Proof the mailbox exists and is the user's: with Supabase **Confirm email** on, sign-up returns no session; Cue opens **Confirm your email** and the account is signed in only after the 6-digit code emailed to it is entered (`verifyOtp` type `signup`; resend available). The `send-email` hook (deployed, version 4) now sends this code ("Your Cue sign-up code"); before, it ignored sign-up emails. With Confirm email off, sign-up behaves as before (signed in at once). For an address that already has an account, Supabase sends no code and doesn't say so (it never reveals which addresses exist).
- **Needs the product owner:** turn on Authentication → Sign In / Providers → Email → **Confirm email** in the cue-production dashboard, after checking emails are actually delivered (a password-reset code arrives). Not verified here: real email delivery, the DNS lookup from a phone.
- **Update (after Confirm email was turned on):** Supabase's default email code length was 8; the product owner set **Email OTP Length** to 6 to match the app. An email that already has an account no longer waits on Confirm your email for a code that never comes: Supabase marks that answer with a user with no identities, and Cue says "This email already has a Cue account. Enter your password to sign in." and opens Sign in with the email filled in (product owner's choice; it reveals that the address has an account). Verified on the phone by the product owner.

## Glasses camera (USB, wired)

**Request:** for testing, a small camera clipped to ordinary glasses, wired to the phone; wired earphones. Phone: Samsung Galaxy A35 (one USB-C port, no headphone jack, USB OTG).

**Hardware (product owner's choice):** a UVC ("plug and play") USB camera module, wide angle, 720p/1080p, plugged into a USB-C hub that also has a 3.5 mm headphone jack (earphones; Android routes Cue's voice there as a USB audio device) and PD charging. Not endoscope cameras (they focus at a few centimetres).

**Decisions:**
- **How the camera is read:** Samsung phones don't offer USB cameras through Android's camera API, so Cue reads it directly over USB with libuvc, via the UVCAndroid library (`com.herohan:UVCAndroid:1.0.13`, Apache-2.0, prebuilt for arm64) in a local Expo module, `apps/mobile/modules/cue-usb-camera` (Kotlin). The camera streams MJPEG, at 1280×720 when offered, else 640×480, at 15 fps when offered (Cue only looks once a second), into an off-screen buffer. `takePhoto` turns the newest frame into a JPEG in the app's cache. **A new APK build is needed** (native code).
- **Same detection:** Guiding's capture loop takes its once-a-second photo from the glasses instead of the phone; decoding, RF-DETR detection, distances, alerts, the low-vision check and "Read text" are unchanged. Glasses frames are not rotated (they're already upright; only the phone's own photos arrive sideways). Distances use an assumed 18 mm-equivalent focal length (about 100° diagonal, typical for these modules) until the actual camera's figure is known (`GEOMETRY.glassesFocal35mm`).
- **Which camera:** automatic, no setting. When Guiding starts (camera allowed), a plugged-in glasses camera is opened. Android asks "Allow Cue to access …?" the first time, and Cue then says "Glasses camera connected…". Plugged in mid-walk → switch to it. Unplugged → "Glasses camera disconnected. Using the phone camera. Hold the phone upright." (danger priority). Not sending pictures (3 failed photos in a row) → "The glasses camera isn't working. Using the phone camera…", and it's tried again on the next plug-in. Leaving Guiding closes it (it drains the battery while streaming). The phone camera is closed while the glasses are used. On screen: a black "Glasses camera" box instead of the preview, and "Glasses camera on (name)".
- **Permissions:** USB access is Android's own per-device dialog (needs the camera permission Cue already asks for). The library's extra manifest permissions (all-files storage, foreground service) are removed via `blockedPermissions`; USB host is marked not required.

**Verified here:** unit tests for the switching logic (`glassesCamera.test.ts`) and the Guiding screen (`guidingGlasses.test.tsx`); the library's API was checked against its released classes. the Kotlin module compiled (`:cue-usb-camera:compileDebugKotlin`) against the real library in a generated Android project (a full APK was not built here). **Not verified (needs the hardware):** that the chosen camera streams on the A35, through the hub, alongside the earphones; frame orientation and focal length on the real camera; battery and heat.
- **Fix:** the module's Android sources (`modules/cue-usb-camera/android/`: `build.gradle`, manifest, `CueUsbCameraModule.kt`) were left out of the earlier commits by mistake: `apps/mobile/.gitignore` ignored every folder named `android/`, not just the generated one. It now ignores only `/android/` and `/ios/` at the app root (plus `.gradle/`), and the sources are committed. An APK built from GitHub before this fix would have had no glasses-camera code.

## Saved login that no longer works (found on the phone, 2026-11-22)

**Report:** a red "Uncaught (in promise) Error: No active session." box on the phone, from `currentUserId()` in `backendServices.ts`, right after opening a fresh development APK.

**Cause:** at launch the app read the saved login from the phone and tried to restore it. If the server refused it (a revoked or expired refresh token, or a deleted account), the error was swallowed and the app still opened Home as "signed in". Home's first request then threw "No active session" with nothing to catch it.

**Decision:**
- A saved login the server refuses is forgotten (`sessionStorage.clear()`) and the app opens the signed-out Welcome screen.
- The one exception is "no signal" (`AuthError` code `network`): the saved login is kept and Home opens as before, so nobody is signed out just for being offline. It is checked again once there is a connection.
- Covered by `src/app/index.test.tsx` (restored, rejected, offline). The rejected case fails on the old code.

**Not changed:** Home (and other screens) still have no catch of their own for a session that expires while the app is open. Not verified on a phone yet. JS-only: no new build needed.

**Update (same day, error came back):** restoring the saved login only loaded its tokens (`setSession`), which checks the token's own expiry time and does not ask the server. A deleted account, or a session the server cancelled (password reset, "sign out other devices"), therefore still passed for up to an hour, and Home failed on its first request exactly as before. Now:
- `RealAuthService.restoreSession` also asks the server (`getUser`) and fails if the server does not know the user. No signal still maps to the `network` error, so the saved login is kept when offline.
- Home loads settings and emergency contacts with a catch: if the server cannot answer, it opens with defaults ("normal" detail, "your contact") instead of throwing an unhandled error.
- Tests: `authService.restoreSession.test.ts` (5) and one in `home.test.tsx`; four of them fail on the old code. Full app suite: 678 tests pass.
- Other screens that call the server still have no catch of their own for a login that dies while the app is open. Not verified on a phone yet.

**Update 2 (same day, error still there; also "the glasses camera isn't used"):** only Read text worked; every screen that reads the account failed with "No active session".
- **Cause 1, refresh token never saved back.** Supabase issues a new refresh token on every refresh and the old one stops working, but the copy saved on the phone was never updated. The saved access token is more than an hour old on almost every launch, so every launch refreshed with the same, already-spent token.
- **Cause 2, a lost login was never re-loaded.** If that launch-time refresh got no answer, the app kept the saved login and opened Home (the "offline" rule above), but the client stayed empty and nothing loaded it again, so every request failed for the rest of the run.
- **Fix (`src/services/real/savedLogin.ts`):** each token refresh is written back to the saved login (same account, and only if "Keep me signed in" saved one). `currentUserId()` uses the client's own session (`getSession`, which refreshes an expired token itself) and, when the client has none, loads the saved login before giving up. No signal still keeps the saved login. If there is really no login left, `onSessionLost` tells the root layout, which opens Welcome once instead of each screen failing. The client now refreshes tokens in the background while Cue is in the foreground (`autoRefreshToken` + AppState, Supabase's React Native setup).
- The screens that load account data (Places, Search, Settings, Emergency contact, SOS, Profile) now catch a failed load; Guiding says "Cue couldn't load your places. Check the internet and try again." instead of stopping silently before its camera starts.
- **Glasses camera in Read text:** only Guiding used the USB camera; Read text (`TextCamera`, also the small camera card) always used the phone's. It now uses the glasses camera whenever it's plugged in and opens, with the same fallback to the phone camera. Guiding and Read text count their users of the camera, so leaving one screen doesn't close it for the other. Note: Guiding only reaches its camera after places and settings load, so the login error above also kept the glasses camera from ever starting there.
- Tests: `savedLogin.test.ts` (7), one in `glassesCamera.test.ts`. Full suite: 686 pass. JS-only, but the glasses camera needs an APK built from a commit with `modules/cue-usb-camera/android/` in it (582c499 or later). Not verified on a phone here.

## Phone test round 2 (2026-11-23)

**Report:** place search "isn't available right now", saved places, Profile blank, sign-in after sign-out "Something went wrong", no emergency calls, camera/location permissions "simulated", no glasses camera picture, terms.

**Cause found on the server:** the Supabase project had been paused (free tier). The last successful sign-in was 12 October; on 23 November every request from the phone got 521 (server down) until the restore finished at 07:03 UTC. That alone explains place search, saved places, the blank Profile, the sign-in error and SOS having no contacts to call. Place search and walking directions returned 200 in October, so the Google key is configured. All 18 migrations and both Edge Functions are deployed.

**Changes (user's choices in brackets):**
- **Server down is said as such.** `mapAuthError` maps `AuthRetryableFetchError` and any 5xx to the `network` error ("Cue can't reach the server"), not "Something went wrong". Sign out (Profile, Settings) completes on the phone even when the server can't be reached.
- **SOS [keep the dialer]:** if the contacts can't be loaded, SOS says so ("Cue couldn't load your emergency contacts…"), shows Try again, and retries when Cue comes back to the foreground. Before, a hold silently did nothing. With no contact saved, it says so and offers "Add an emergency contact".
- **Permissions:** they were always real Android requests. Fixed: (1) once Android stops showing its popup (denied twice / "Don't ask again"), Cue now says "Android won't ask again…" and opens its own Settings page (`features/permissions/askPermission.ts`, used by Setup, Home, Guiding, Read text); (2) Setup's main button said "Location granted" whatever Android answered; it is now "Allow permissions", asks for each missing one and says Android's real answer; (3) Home and Setup re-read the permissions when Cue returns to the foreground (back from Settings, or an expired "Only this time" grant).
- **Glasses camera live video [live video]:** new native view `CueUsbCameraPreviewView` (Kotlin, `modules/cue-usb-camera`). While it is on screen, every frame the camera already streams (15 fps) is drawn into it, centre-cropped to fill the box like the phone preview. Shown in Guiding and Read text with a "Glasses camera" label; Read text's guide box now maps onto the glasses picture exactly as on the phone's. A build without the view (no `hasPreview()`) keeps the plain label box. **Needs a new EAS build.** The Kotlin was not compiled here (no Android SDK in this environment).
- **Terms [agree or no account]:** the terms screen ends with "I agree" / "I don't agree". Create account and Sign in both have the terms link and the "I accept the terms and privacy notice" checkbox, and neither goes ahead without it. "I don't agree" says that Cue can't be used without agreeing. The agreement is held in memory (`state/termsAgreement.ts`) and cleared after a sign-in, so every sign-in asks again.
- Tests: `askPermission.test.ts` (4), SOS load failure (1), sign-in terms (2), sign-up "I don't agree" (1). Full suite: 694 pass.

## Phone test round 3 (2026-11-23)

**Place search / Start guiding:** the app and server work; Google refuses the key. Server log at 08:28 UTC: `Places API error 403 {"code": 403, "message": "The caller does not have permission", "status": "PERMISSION_DENIED"}` (the same key returned 200 in October). It must be fixed in Google Cloud Console (billing, the key's API restrictions, or the APIs being enabled); walking directions use the same key. No code change. [User's choice: no obstacle-only mode; meanwhile, save the current location as a place and guide there: the camera and obstacle alerts work, directions say they aren't available.]

**Login "try again later" for some emails:** the account was the admin-portal account (admin since 19 September). Admin accounts are created without an app profile, so the app's first profile read failed (406) and the error showed as "Something went wrong". [User's choice: let admins use the app.] New migration `20260101000019_admin_app_profile.sql`: `public.ensure_app_profile(p_terms_accepted)` creates the profile (named as on the admin team) and default settings, for admin accounts only, and only with the terms accepted. Sign-in calls it when an account has no profile; sign-in already requires the terms checkbox. Any other account without a profile gets "This account can't be used in the Cue app." Applied to the hosted project and checked inside a rolled-back transaction as the admin account (profile and settings created). pgTAP test `supabase/tests/013_admin_app_profile.sql` (not run here: no local Postgres). App test: `authService.signIn.test.ts` (3).

**Setup:** the gesture-practice step is removed (user's request). Setup is two steps (permissions, reading); "Continue" on the reading step finishes setup and opens Home. Step numbers are now "of 2". The practice strings moved to the completeness test's removed list; the gesture labels stay for Guiding's TalkBack actions.

JS and database only: no new build needed. Full suite: 693 pass.

## Obstacles vs. directions, missed obstacles, and "Detect obstacles" at home (2026-11-23)

**Report (phone, glasses camera):** navigation and obstacle voices clashed and many obstacles were missed; detection misses real objects and never recognises doors. Request: obstacle detection usable at home, not only while navigating.

**Why obstacles were missed during navigation:** (1) directions ("turn" priority) cut off any non-critical obstacle alert mid-sentence; (2) a queued alert was dropped after 4 s while directions talked; (3) within 50 m of a turn, non-critical alerts were deliberately not spoken. **Fix [user's choice: obstacles first, and fewer directions]:** every obstacle alert in Guiding is spoken at "danger" priority, before any direction (only an emergency outranks it). A direction an alert cuts off, or one that waits past its age limit, is said again fresh with the current distance (`SpeechController` now reports expired sentences through `onInterrupted`; `RouteGuidance.turnReminder` also covers a far turn: "Continue …, then …"). "Continue N metres, then …" is only said for turns more than 100 m away (was 60 m).

**Why real objects were missed:** the capture loop was a fixed 1 s timer that skipped any tick while detection (~1.1 s on the A35) was still running, so Cue actually looked about once every 2 s, and an object had to be in 2 of 3 of those looks. And only the single biggest hazard per frame counted towards that, so two objects in view could keep each other from ever being announced. **Fix:** each photo starts when the last one finishes (about 1 s apart, at least 150 ms); every hazard in a frame counts towards its own 2-of-3; an object in the walking path at ≥ 0.7 confidence is spoken from its first frame; the live-alert confidence floor is 0.45 (was 0.5); glasses photos for detection are JPEG quality 85 (was 60).

**Doors (not fixed):** RF-DETR Nano knows only the 80 COCO classes, which have no door, wall, pole, stairs or kerb. Recognising them needs a custom-trained model (see perception-research.md, "larger or custom vocabulary"). Not attempted; to be decided.

**Detect obstacles [user's request]:** a bright-green "Detect obstacles" button under Text recognition on Home (`#00E676` with navy text, about 9:1 contrast; not blue, red or yellow, as asked). It opens `app/detect.tsx`, which is the Guiding screen with no destination: the same camera and glasses camera, alerts, swipe for "what's in front of me", Repeat, Stop and the SOS hold, with no places, GPS or directions. Alert detail comes from Settings when the server answers. A dark view is said out loud ("It's too dark for the camera to see…") but, unlike Guiding, never starts the SOS countdown (my choice: a dark room at home is normal).

Tests: announcer (2 new), speech expiry (1), Guiding turn/obstacle order (updated), Detect obstacles (4). Full suite: 700 pass. JS only: no new build needed.

**Update (same day): Stop didn't stop.** Since obstacle alerts became "danger" priority, alerts already queued when Stop was pressed were still spoken afterwards ("stopped" waited behind them), and the camera kept running until the screen closed. Now Stop unmounts the camera at once (mode "pending", which also releases the glasses camera), drops every automatic sentence still queued or playing (`SpeechController.cancelAutomatic`), ignores any frame that finishes afterwards, then says "stopped". Leaving the screen any other way (back, a tab, SOS) also drops them. **Colour:** the Detect obstacles button is now Cue's own green, `safeRamp[700]` (#1F6952, the darker shade of brand green), with white text at about 6.6:1, instead of the neon green that didn't match the palette. Tests: 2 new (Stop, cancelAutomatic). Full suite: 701 pass. JS only.

## "Low light" said in well-lit rooms (2026-11-23)

**Report:** Guiding and Detect obstacles said the camera couldn't see well in normal light (glasses camera). **Cause:** a frame counted as unusable when its average brightness was under 55/255 ("dim") or its brightness spread under 9 ("blocked"); USB cameras expose darker than phones, and a plain wall or floor has little spread. The on-screen note also appeared after a single such frame. **Fix:** only "dark" (≤ 20, was 25) and "blocked" (spread ≤ 5, was 9) count; "dim" is diagnostic only (the detector still works there), so it neither shows the note nor starts the warning or SOS countdown. The note needs 2 bad frames in a row and shows the measured numbers ("light 8, detail 3") so the thresholds can be tuned from real readings on the phone. Tests updated (visibility, Guiding). JS only.

## Door detection (CLIP) and guiding in the background (2026-11-23)

**Requests:** detect doors; keep navigation going when Cue is in the background. **User's choices:** doors: a CLIP check now and a custom-trained detector later; background: keep directions **and** the glasses camera.

**Door detection — CLIP check (services/perception/doors.ts):** RF-DETR's 80 COCO classes have no door, and the library has no detector or segmenter with one. CLIP ViT-B/32 (image model from the library's catalogue, ~350 MB) scores the view against pre-computed text vectors for "door" and nine alternatives (wall, cupboard, window, room, corridor, outdoors, furniture, floor, people). Every 3rd detection frame: the whole view; if door's share ≥ 0.4, three overlapping slices (left/middle/right) give the side. Spoken as an obstacle alert ("Door", ahead/left/right, no distance) after 2 of the last 3 checks, same side not again within 15 s. **Off by default**, Settings → Door detection (stored on the phone), because of the one-time 350 MB download; the Guiding screen shows the download progress.
- The text vectors are pre-computed (`doorPrompts.json`, script and prompts in `scripts/clip-door-prompts/`) so the phone doesn't also download CLIP's 254 MB text model.
- **Library bug found and worked around:** the exported CLIP image `.pte` expects CLIP's mean/std normalisation, but the library's default config for it only scales to 0–1. Run in ExecuTorch's Python runtime here, the phone's file then disagreed with reference CLIP (cosine 0.81–0.96); with the normalisation passed explicitly (`CLIP_NORMALIZE`) it matched exactly (1.0).
- **Checked here:** on a handful of real photos, clear doors scored 0.42–0.97 and living rooms, streets and corridors under 0.05; a door seen small down a corridor scored 0.13–0.48 (often missed). The JS scoring matches Python on the phone model's real output (`doors.test.ts`, fixture from the `.pte`). **Not checked:** speed on the A35 (one to four CLIP runs per check), and real-world false alarms (cupboards are the likely confusion).
- **Later (custom model):** fine-tune RF-DETR (Apache-2.0) on doors, stairs, poles, walls/kerbs and export to ExecuTorch, for real boxes with distance. Not started.

**Guiding in the background (modules/cue-background, new native module):** expo-location stops position updates whenever the app leaves the screen, so directions went silent and Guiding stopped itself (M2). Now, when directions start, Cue starts a foreground service of type "location" with a "Cue is guiding — Guiding to X. Tap to open Cue." notification, and takes GPS fixes from the fused location provider there (`backgroundGuiding.ts`; `DeviceLocationProvider.watchPosition` uses them while the service runs). Because the service is started while Cue is on screen, the normal "while using the app" location permission is enough; no "all the time" permission. Android 13+ is asked for notification permission so the notification shows.
- In the background: directions continue; the **glasses camera** (USB, not Android's camera service) keeps detecting; the **phone camera** can't run for a background app, so its detection pauses and Cue says so; if the glasses are unplugged in the background, detection pauses and Cue says so. Back on screen, phone-camera detection resumes ("…obstacle detection is on again"). Stop, leaving Guiding, or arriving and leaving end the service. Detect obstacles (no route) still stops when backgrounded.
- Manifest: `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `POST_NOTIFICATIONS`; `FOREGROUND_SERVICE` removed from `blockedPermissions` (it was blocked).
- **Needs a new EAS build.** An older build has no module: Guiding then stops when backgrounded, as before.
- Tests: `guidingBackground.test.tsx` (3), `doors.test.ts` (8). Full suite passes.
- **Verified here (2026-11-23):** an Android project generated with `expo prebuild` and the Android SDK 36: `:cue-background:compileDebugKotlin` and `:cue-usb-camera:compileDebugKotlin` (with the live-preview view) both compile, and the merged app manifest has the `CueGuidingService` (type location), `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` and `POST_NOTIFICATIONS`, and no background-location or all-files permission. A full APK was not built here; not run on a phone.

## Phone test round 4 (2026-11-23): account switch, voice, background, doors

**Old account's log after switching account.** The activity log is an in-memory store for the whole app session and was never cleared. Now `resetAccountState()` (activity log, terms tick) runs on sign-out (Profile, Settings), on sign-in, after sign-up/email confirmation, and when a login is lost.

**Voice input heard nothing ("didn't hear").** Voice used on-device recognition only; when the phone has no on-device recognizer or English model (likely on the A35), the listener stopped for good after `language-not-supported`, and every "Say a destination" returned nothing at once. **[User's choice: use Google's online recognition when on-device can't work.]** The listen loop now starts on-device when the phone supports it and switches to online (Google's recognizer, `com.google.android.googlequicksearchbox`, when installed) on `language-not-supported` (after both English variants) or `service-not-allowed`; phones without on-device support start online. Terms and privacy notice updated to say so (version 1.1). If the microphone was never allowed, "Say a destination" / "Add place by voice" now asks for it, and screens say "Cue needs the microphone…" instead of "didn't hear". New voice command **"stop guiding"** (also "stop navigation", "stop detecting", …) ends Guiding / Detect obstacles from any screen; plain "stop" still only stops speech.

**Background guiding stopped guiding, and Cue never said it was in the background.** That means the service wasn't running or the app treated the change as leaving Cue. Fixed one certain cause: Android's permission windows (camera, location, and the new "allow notifications") make Cue look backgrounded, and the old "left Cue → stop guiding" rule fired; those moments are now ignored. The Guiding screen now says whether guiding keeps going in the background, and if not, why (e.g. "this build of Cue doesn't include it", or Android's own error), so the remaining cause can be read off the phone. No native change.

**Doors not detected (setting on, download finished).** Two changes: the check now always scores the whole view and its left/middle/right halves (four CLIP runs) and takes the best, because on the wide (~100°) glasses camera a door is a small part of the view and the old "whole view first" gate stopped it; and the check's state is shown on the Guiding screen: download progress, "Door check on (last door score 0.xx, needs 0.40)", or the real error (errors were silently dropped before). The score line lets the threshold be tuned from real views.

All JS: no new build needed. Tests: voice (listen loop 4, listener 3 updated/new), account reset (1), background (3), doors (updated). Full suite: 724 pass.

**Update (round 5, same day).** Doors work on the phone but slowly. Now: one CLIP run per check unless the whole view shows a hint of a door (score ≥ 0.08; rooms tested 0.00–0.03, a small door down a corridor 0.13), then the three halves; the check runs alongside obstacle detection instead of holding up the next photo (it had made obstacle alerts slower too); every 2nd photo instead of every 3rd; a check that is sure (≥ 0.6) is spoken at once instead of waiting for a second. Voice still heard nothing, and the terminal no longer showed what was heard. Fixed one real cause: while waiting for a spoken place, only a *final* recognizer result counted, but with continuous listening Android often sends only in-progress results and then ends the session, so the answer was dropped; now the latest in-progress text is used when the session ends or the wait runs out. Added a developer log of every listening step ("[cue] voice: …": recognizer available/on-device, microphone, listening language and mode, errors, end) to find the remaining cause from the Metro terminal. Background guiding: parked at the user's request. JS only.

**Update (round 6): "yes" to choose a found place was ignored.** The Metro log showed voice recognition working ("heard: yes | yas"), so the cause was Cue's echo filter: while waiting for an answer, any words Cue had said in the last 15 s are removed from the front of what is heard, and a whole answer made only of such words was dropped as Cue's own voice. The prompt "Say yes, or tap it, to go there." contains "yes" (and "Say a number…" makes "one" an echo too). Now a whole answer of one or two words counts as an echo only if Cue is saying it at that moment; a longer whole match (Cue's prompt picked up after it finished) is still removed. Endless reloading on the phone after the last pull was Metro's cache: `pnpm start --clear` fixed it. Tests: `withoutEcho` (3), listen loop (1). JS only.

**Update (round 7): Android's "Allow Cue to access Webcam?" sent Guiding back to Home.** That USB permission window, shown when the glasses camera is first opened (and after every re-plug), counts as Cue leaving the screen, and Guiding's "left Cue → stop" rule fired, so the user had to start guiding again. Now: (1) [user's request] Cue asks as soon as the webcam is plugged in, on any screen (`GlassesPermissionAsker` in the root layout: opens the camera, which asks, then closes it unless a screen is using it; also at app start if already plugged in); (2) Guiding ignores "backgrounded" while its glasses camera is being opened; (3) the glasses controller, if the camera is already being opened elsewhere (`BUSY`), waits and retries instead of failing, and adopts a camera opened elsewhere (`opened` event), saying "connected" once. Tests: asker (3), controller (2), Guiding (1). Full suite: 738 pass. JS only.
