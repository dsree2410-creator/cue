# Phase 3 Completion Report — Public Website + Super Admin Portal (Next.js)

Phase 3 builds the two web surfaces the Phase 1 Supabase/R2 backend (`docs/phase-1-report.md`)
and Phase 2 Android app (`docs/phase-2-report.md`) still needed: the public marketing website
(with the real Android APK download path) and the Super Admin portal (release management, app
user visibility, admin/team access). W1–W20 were presented and confirmed before any code was
written (`docs/decisions.md`); this report covers everything built after that confirmation.
Built on branch `phase-3/web-and-admin` — 30 commits, 206 files, ~11,800 lines.

## Completed

- **Decisions.** W1–W20 recorded in `docs/decisions.md`, plus a "Context verification" (Section 0)
  pass over the Phase 1 Edge Function source that resolved three things that would otherwise have
  been open questions before any W-item was even proposed.
- **Scaffold.** `apps/web` — Next.js 16 App Router, TypeScript strict, Turbopack, wired into the
  existing pnpm workspace alongside `packages/shared` (Zod schemas and formatting helpers reused,
  never re-implemented).
- **Design system port.** Every relevant `_ds` primitive (Button, Input, Checkbox, Switch, Badge,
  IconButton, Icon, Card) ported to TSX + CSS Modules, design tokens as CSS custom properties, no
  Tailwind/CSS-in-JS.
- **Typed mock backend (W1).** `src/lib/api/mock/backend.ts`'s `MockAdminBackend` implements
  `AdminApi`/`AuthApi`/`PublicApi` against in-memory state seeded from `mock/fixtures.ts`,
  replicating Phase 1's exact RPC/RLS authorization logic (role checks, suspended-account
  rejection, invite-token expiry, last-super-admin protection) — not stubbed to always-allow. One
  singleton (`src/lib/api/index.ts`) is the only place a real Supabase-backed class would ever
  need to replace it.
- **Public website.** Header/Hero/About/Features/HowItWorks/DownloadCta/Faq/ClosingCta/Footer
  sections built against `Cue Website.dc.html` verbatim; `/privacy` and `/terms` (W5, client-
  supplied Markdown, not yet real copy); `robots.ts`/`sitemap.ts`; the homepage is ISR
  (`revalidate = 60`) so a new release shows up without a redeploy.
- **Download path.** `/android/[file]` and `/android/latest.apk` route handlers (W18) validate
  the filename strictly, cross-check the parsed version against the resolved release, and 302 to
  the mock adapter's presigned-URL equivalent; `revalidateReleaseDownload()` re-validates the
  homepage's download section the moment a release is archived/published so the site never lags
  the portal.
- **Portal auth.** Login/forgot-password/reset-password/accept-invite screens and Server Actions
  (`signInAction`, `forgotPasswordAction`, `resetPasswordAction`, `acceptInviteAction`,
  `signOutAction`); an HMAC-signed session cookie stands in for a real `@supabase/ssr` session
  (W1/W14).
- **Two-layer portal authorization.** `middleware.ts` — a fast, cookie-presence-only bounce, never
  the real gate — plus `requirePortalSession()` in `(portal)/layout.tsx`, the authoritative,
  cookie-signature-verifying, role/status-checking gate every portal page and Server Action
  ultimately depends on (never middleware-only, per the master prompt).
- **Portal shell.** Sidebar (role-aware nav, real name/initials/role, sign-out) and PortalHeader,
  matching `Cue Admin Portal.dc.html`.
- **Dashboard, Recent releases, Release management, App users, Admins** — all five portal pages,
  each backed by the mock adapter, each role-aware per D4/W10 (actions a role cannot perform are
  never rendered, and independently rejected server-side if called anyway).
- **Add-release workflow (§7.4).** One Server Action running create-draft → simulated upload →
  publish in sequence, receiving the APK as `FormData` (documented deviation from real
  browser-to-R2 upload — see "Design Gaps and Adaptations").
- **CSV export (W16).** Server-side, Super-admin-only, OWASP formula-injection-safe
  (`src/lib/csv.ts`), audited.
- **Confirmation dialogs (W12/W13).** `ConfirmDialog` — focus-on-open, Escape-to-close,
  accessible — gates archiving the current Live release and suspending an admin.
- **Shared formatting helpers (W17).** `formatDate`/`formatTime`/`formatDateTime`/
  `formatRelativeDay`/`formatCount`/`formatMonthToDateRange` added to `packages/shared`,
  `Asia/Kolkata`, built from `Intl.DateTimeFormat`'s numeric parts (not its locale-dependent
  "short" month name).
- **Security headers, crafted-request tests, secret scan (Task 47).** See "Security Review" below.
- **Full E2E + accessibility + visual review (Task 48).** See "Tested" and "Accessibility
  Checklist Results" below.

## Tested (with commands and results)

All run from `apps/web` unless noted, on the final commit of this phase:

| Command | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | Clean — 0 errors. |
| `pnpm exec eslint .` | 0 errors. 1 pre-existing warning (`tests/e2e/website.spec.ts`, unused arg), unrelated to this phase's own logic. |
| `pnpm exec vitest run` | **57 test files, 282 tests, all passing.** Covers every design-system component, every site section, the mock backend's full authorization matrix (signed-out/wrong-role/suspended/self-action rejections), every Server Action (incl. crafted-request-style "propagates authorization failure for a non-super-admin" tests for all four mutating action groups), the CSV export route (401/403/200 + audit-row assertions), `format.ts`'s new helpers, and `middleware.ts`'s security-header behavior. |
| `pnpm build` (`next build`) | Succeeds. 19 routes: 6 static/ISR (`/`, `/privacy`, `/terms`, `/robots.txt`, `/super-admin`, `/super-admin/forgot-password`), 13 dynamic (auth screens, every portal page, both download routes, `/sitemap.xml`, the CSV export route). |
| `pnpm exec playwright test` (real Chromium, against the built app) | **21 E2E tests, all passing.** `website.spec.ts` (6): homepage axe scan, nav scrolling, FAQ single-open behavior, download CTA href, mobile menu focus trap, robots.txt content. `portal.spec.ts` (14, new this task): the authorization gate (signed-out bounce preserving `?next=`, bad-credentials error, sign-out revoking access), every portal page as a super admin with an axe scan on each (dashboard, recent releases, release management incl. row selection/Add-release modal/W12 archive confirmation, app users incl. search + real CSV download, admins incl. invite modal), and role-based UI hiding as a regular admin (D4/W10). |
| Manual Playwright bundle test (Task 47) | Live browser run against the built app confirmed the CSP fix produces zero `Refused to load/execute` console errors across the full authenticated portal flow — see "Security Review". |
| `node scripts/scan-client-bundle-secrets.mjs` (`pnpm scan:secrets`) | Scanned 33 built `.next/static` client files against 10 credential-shape patterns (Supabase service-role, JWT, AWS key, PEM key, Stripe/Resend key, the mock dev password). **Clean — nothing found.** |
| Manual visual review (Task 48) | Screenshots at 1440px and 390px across every page/modal (website home, login, dashboard, recent releases, release management + Add-release modal, app users, admins + invite modal). Confirmed the two contrast fixes render correctly, confirmed the CSP fix, confirmed W19 (portal degrades to horizontal table scroll below 1024px, not a redesign) matches its decision. |

## Not Tested (and why)

- **Anything requiring a real Supabase/R2 backend** — GoTrue session/cookie behavior, the Send
  Email Hook, presigned R2 upload/publish verification, R2 CORS, and the Supabase security/
  performance advisors. No credentials exist in this sandbox (W1); every one of these is
  exercised against the mock adapter's faithful reimplementation of the same authorization logic,
  not against the real thing.
- **A real Netlify deployment.** Built host-agnostic and Netlify-oriented (W2) but never deployed
  — no deploy without separate approval, per the master prompt.
- **Real `next/image` optimization of a real hero photo** — no photo exists yet (W4); the hero
  panel is a neutral decorative surface, never a broken-image placeholder.
- **Real legal copy for `/privacy`/`/terms`** (W5) — both pages render a "being prepared" state
  with a contact email; the Markdown-rendering path itself is built and tested against sample text.
- **A pixel-level, tool-based contrast audit** beyond axe-core's own contrast checks (which run as
  part of every axe scan in `portal.spec.ts`/`website.spec.ts` and did catch two real bugs — see
  "Issues Found").
- **The 200MB APK upload path at real scale** — `createAndPublishReleaseAction`'s test suite uses
  a 1KB fake `File`; the code path (chunked simulated upload, `next.config.ts`'s raised
  `bodySizeLimit`) is real, but a real 200MB transfer was never exercised end-to-end.

## Issues Found and Fixed

- **Two real WCAG AA contrast failures in Phase 1's ported design-system components**, first
  exercised by this phase's axe-core scans (not introduced by Phase 3): `Badge.module.css`'s
  `.tone-safe` (white on `--safe-500`, 4.16:1) and `.tone-danger` (white on `--danger-500`,
  4.38:1), both below the 4.5:1 AA minimum — caught on Recent Releases (Task 42) and via
  `ConfirmDialog`'s danger-toned button (Task 43). Fixed by switching both `Badge` and `Button`'s
  `.tone-danger`/`.tone-safe` to the darker `--danger-700`/`--safe-700` tokens.
- **CSP nonce-based `script-src` is fundamentally incompatible with statically-generated/ISR
  pages** (Task 47). A nonce-based CSP (`script-src 'self' 'nonce-X' 'strict-dynamic'`) is the
  documented, "more correct" approach, and was tried first. Live Playwright verification against
  the built app showed persistent `Refused to load/execute script` console errors. Root-caused by
  reading Next.js's own source: a static/ISR page's inline hydration scripts are generated once,
  at build/revalidation time, in a process separate from whatever the running middleware emits for
  a later request — the two nonces can never match. This is a known Next.js limitation, not a bug
  in this app's code; forcing full dynamic rendering everywhere to work around it would sacrifice
  the deliberate ISR on the marketing pages. Fixed by using `script-src 'self' 'unsafe-inline'`
  instead — see "Security Review" for the full justification.
- **Route Handlers never render through their segment's `layout.tsx`** (Task 45) — discovered
  building the CSV export route. `requirePortalSession()` (which uses `next/navigation`'s
  `redirect()`) is unusable there; the export route re-implements session verification inline
  instead, with its own crafted-request tests (401/403/200).
- **`_mock-asset` folder silently dropped from Next.js routing** (Task 38) — Next treats
  underscore-prefixed folders as private/unrouted; renamed to `mock-asset`.
- **Seed invite token shorter than the schema's own minimum** — `supabase/seed.sql` and
  `mock/fixtures.ts`'s sample invite token (28 chars) was shorter than
  `adminAcceptInviteInputSchema`'s `min(32)`, meaning the real `admin-accept-invite` Edge Function
  would have rejected this exact seed value too. Fixed both files.
- Assorted test-infrastructure issues (RTL multi-match on ambiguous text, ESLint's
  `no-reassign-after-render` on a `let` mutated in `.map()`, jsdom's getter-only
  `navigator.clipboard`, `userEvent`'s clipboard emulation shadowing a manual stub, Vitest fake
  timers hanging with `userEvent`, a CSV test's own quoting-escaped assertion, Playwright selector
  ambiguity between an `IconButton`'s `aria-label="Cancel"` and a visible "Cancel" button) — each
  fixed in place, none indicating an app bug.

## Remaining Issues / Known Limitations

- **The mock adapter's "current session" is a single module-level field**
  (`MockAdminBackend.currentAuthUserId`), not per-request state. This is safe for this phase's
  single-user local dev/test/E2E use (and mirrors how `requirePortalSession()` re-establishes it
  via `restoreSession()` on every portal page render, including the render Next.js performs when
  resolving a Server Action against that page), but it is not how a real multi-user production
  backend would ever be built — a real Supabase-backed replacement would derive identity from
  each request's own verified session token, never shared mutable state. Explicitly a mock-only
  simplification (W1), not a design carried forward.
- **CSP `script-src` accepts `'unsafe-inline'`** rather than a nonce — see "Security Review" for
  the full reasoning. Revisit if this app ever adds a `dangerouslySetInnerHTML` call or a
  third-party script tag; today it has neither.
- **W19 accepted default**: the portal does not reflow below 1024px, by design — see "Accessibility
  Checklist Results".
- **W4/W5 launch blockers** (no hero photo, no real legal copy) are unresolved by design — see
  "Launch Blockers".
- Everything under "Not Tested" above remains genuinely unverified against a real backend or
  device.

## Architecture Decisions

The full, per-decision rationale for every W1–W20 answer lives in `docs/decisions.md` — this
report indexes it, not repeats it. The recurring architectural choices worth calling out here:

- **One typed data layer** (`src/lib/api/`, `adminApi`/`authApi`/`publicApi`) is the only thing any
  screen or Server Action ever imports — swapping the mock adapter for a real Supabase-backed
  class touches `src/lib/api/index.ts` alone.
- **Two-layer authorization**, never middleware-only: `middleware.ts` is a fast, insecure,
  cookie-presence bounce that only ever improves UX (preserving `?next=` for a same-request
  redirect); `requirePortalSession()` in `(portal)/layout.tsx` is the one authoritative,
  signature-verifying, role/status-checking gate, and every mutating Server Action's own
  `adminApi` call re-enforces its role rule independent of what the client rendered.
- **Server Actions as the sole mutation mechanism**, each following validate (Zod, reused from
  `@cue/shared`) → call `adminApi`/`authApi` → catch `ApiError` → `revalidatePath` → return
  `{error?, success?}` for `useActionState`.
- **CSS Modules + CSS custom properties only** — no Tailwind, no CSS-in-JS, matching Phase 2's
  design-token approach for the mobile app.

## Design Gaps and Adaptations

Every string/behavior below is new — no counterpart in `Cue Website.dc.html`/
`Cue Admin Portal.dc.html` — called out here per the master prompt, in addition to being flagged
inline in `docs/decisions.md` at the relevant W-decision.

- **W6 — No-release download state.** When no release is published, the download button is
  replaced by a short status line (new copy) rather than a disabled/broken button.
- **W11 — Every state the design doesn't show.** Loading, empty (no releases/users/search-matches),
  error banners, session-expired, signed-in-not-admin, suspended-admin, invalid/expired invite,
  form validation, upload progress/cancel/failure, unfinished drafts, and the Mandatory flag in
  Release management's details panel — all built from existing design-system patterns, all new
  copy.
- **W20 — Forgot-password confirmation and reset-password form.** No prototype counterpart; built
  in the login card's own visual style.
- **§7.4's Add-release workflow runs entirely server-side**, receiving the APK via the Server
  Action's own `FormData` rather than uploading directly from the browser to a presigned R2 URL —
  a deliberate deviation from real production behavior, forced by `adminApi` being server-only by
  design (W1: no screen ever holds a real credential). A real implementation would upload directly
  from the browser, bypassing this server entirely.
- **`releaseStatus.ts`'s "draft" Badge tone (teal)** — the design's own `STATUS_TONE` map never
  shows a draft row (its sample data only has already-published builds), so this tone is this
  phase's own choice, not a ported value; the other three (Live/Superseded/Archived) match the
  design's colors as closely as the fixed Badge tone set allows.

## Backend Follow-ups

Recorded during Section 0's context-verification pass (`docs/decisions.md`) and confirmed still
open at the end of this phase — genuine gaps in the Phase 1 backend, not something Phase 3 could
resolve without touching Supabase:

- **No `admin_me()`-equivalent RPC exists.** `private.require_active_admin()`/
  `require_active_super_admin()` are `security definer` functions in the `private` schema,
  revoked from `anon`/`public`, granted only to `authenticated` for use *inside* other functions —
  they are not PostgREST-callable and return `void`, not an identity. The portal's `adminMe()`
  call (sidebar identity, role-aware rendering) has no real RPC to call yet; the mock adapter's own
  `adminMe()` stands in for it. A small new RPC is needed before this phase can run against a real
  backend.
- **No first-Super-Admin bootstrap script exists** — `docs/environment.md` explicitly deferred
  this in Phase 1. `.env.example`'s `ADMIN_BOOTSTRAP_EMAIL`/`ADMIN_BOOTSTRAP_NAME` anticipate one,
  but it was never built. Without it, there is no way to sign in to a real portal at all — this is
  the single hardest blocker to actually running Phase 3 against real Supabase.
- **`admin-invite`'s Edge Function needs `ADMIN_PORTAL_URL=<origin>/super-admin`** set in its
  environment for its `acceptUrlFor()` to land on this phase's actual accept-invite route
  (`/super-admin/accept-invite?token=...`) — no function code change needed, just deployment
  configuration.
- **W1's full list of "not verified against a real backend"** items (GoTrue session/cookie
  behavior, Send Email Hook, presigned R2 upload/publish, R2 CORS, Supabase advisors) all still
  apply and are unchanged from Phase 1/2's own sandbox-blocked posture.

## Phase 1 Items Now Verified

- **`release-download`'s Edge Function is already GET-only**, keyed by
  `?version=<code|latest>&source=...` — confirmed by reading the actual source in Section 0,
  before proposing W18's route-handler design. The master prompt's contingency ("if still
  POST-only, fix it") did not apply; no Phase 1 function change was needed.
- **`admin-invite`'s `acceptUrlFor()` contract** (`${ADMIN_PORTAL_URL}/accept-invite?token=...`)
  is confirmed compatible with this phase's actual route layout, given the right environment
  variable — see "Backend Follow-ups".
- **The Zod schemas in `@cue/shared`** (`releaseCreateInputSchema`, `adminInviteInputSchema`,
  `adminAcceptInviteInputSchema`, etc.) are genuinely reused, unmodified, by both this phase's
  Server Actions and (per the seed-token-length fix above) proven to reject the same malformed
  input the real Edge Functions would reject too.

## Security Review

- **Server-side authorization, never client- or middleware-only.** `requirePortalSession()` is
  the one authoritative gate; every mutating Server Action's own `adminApi`/`authApi` call
  independently re-enforces its role rule (Super-Admin-only for archive/restore, invite, resend,
  suspend/restore/change-role; active-admin-only for create/publish release), proven by crafted-
  request-style tests that call the action directly as a signed-in-but-wrong-role user, bypassing
  whatever the UI would have hidden (D4/W10).
- **CSP.** `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; object-src 'none';
  base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`, set on
  every response by `middleware.ts`. `script-src` uses `'unsafe-inline'` rather than a nonce — a
  nonce-based CSP was tried first and found fundamentally incompatible with this app's
  statically-generated/ISR pages (see "Issues Found"). `'self'` still blocks loading any
  externally-hosted script file (the main cross-origin script-injection vector); this codebase has
  zero `dangerouslySetInnerHTML` or other unsanitized-HTML sinks anywhere (React escapes all
  rendered text by default), so the realistic surface for injecting a raw inline `<script>` is
  negligible. `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and
  `frame-ancestors 'none'` remain fully strict. Verified via live Playwright runs against the
  built app: zero CSP console violations across the public website and the full authenticated
  portal flow.
- **Other hardening headers**, also set on every response: `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`,
  `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
- **No real credentials anywhere in this phase** (W1) — confirmed by
  `scripts/scan-client-bundle-secrets.mjs` (`pnpm scan:secrets`) against the built client bundle
  (33 files, 10 credential-shape patterns, clean) and by inspection of `.env.example` (names only,
  no real `.env` file committed anywhere in the repo).
- **CSV export (W16)** guards against spreadsheet formula injection (OWASP-documented technique):
  cells starting with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with a single quote.
- **Download route handlers (W18)** validate the requested filename strictly against
  `^cue-(\d+\.\d+\.\d+)-(\d+)\.apk$`/`latest.apk` and cross-check the parsed name/code pair
  against the resolved release, rejecting a URL that names one release but resolves another.
- **Cookie-based session** (`cue_admin_session`) is HMAC-signed; `middleware.ts`'s cookie-presence
  check is explicitly documented as insecure-by-design (never trusts the cookie's signature or
  looks up the account) — its only job is UX, never security, with `requirePortalSession()` doing
  the real verification.

## Accessibility Checklist Results

Every page and every open modal/dialog was scanned with `@axe-core/playwright`
(`tests/e2e/website.spec.ts`, `tests/e2e/portal.spec.ts`) asserting zero serious/critical
violations:

| Surface | Result |
| --- | --- |
| Public website home | Pass (0 serious/critical) |
| Portal login | Pass |
| Portal dashboard | Pass |
| Recent releases | Pass — caught and fixed 2 real contrast bugs during this phase (see "Issues Found") before reaching this state |
| Release management (incl. Add-release modal open, incl. W12 archive-confirmation dialog open) | Pass |
| App users | Pass |
| Admins (incl. invite modal open) | Pass |

Additional manual/behavioral checks (not axe-scanned, verified via Playwright interaction
assertions):
- Focus is trapped and returned correctly for the mobile nav menu (website) and for
  `ConfirmDialog`/modal Escape-to-close (portal).
- Keyboard-only flows exercised end-to-end: sign in, open/close every modal via Escape, FAQ
  accordion `aria-expanded` state.
- `aria-current`, `role="dialog"` with accessible names, and `scope="col"` table headers are
  present throughout the portal (verified via Playwright role-based selectors, which fail loudly
  on a missing accessible name).

**W19 accepted default (portal on small screens):** no reflow below 1024px; verified via manual
screenshot review at 390px — content remains reachable via each table's own `overflow-x: auto`
wrapper rather than being clipped or hidden. The design source
(`Cue Admin Portal.dc.html`) has no mobile frames at all — this is a desktop-oriented internal
tool by design, not a gap against anything the design specifies.

## Launch Blockers

Carried forward explicitly from `docs/decisions.md`, per the master prompt:

- **W4 — No real hero product photo.** The hero panel renders as a neutral decorative surface
  until a real photo is supplied via `next/image`.
- **W5 — No real Privacy Policy/Terms copy.** Both routes render a "being prepared" placeholder
  with a contact email until real legal text arrives.
- **Backend Follow-ups above** (no `admin_me()` RPC, no bootstrap script) block running this
  phase against a real Supabase project at all, though they don't block the website/portal code
  itself from being complete and correct against the mock adapter.

## Files/Areas Changed

```
apps/web/
  middleware.ts                    # security headers + fast auth bounce (Task 40, 47)
  next.config.ts                   # raised Server Action body size limit (200MB APK)
  scripts/scan-client-bundle-secrets.mjs   # Task 47
  src/app/(site)/                  # homepage, privacy, terms, robots.ts, sitemap.ts
  src/app/android/                 # [file] and mock-asset/[file] download routes
  src/app/super-admin/(auth)/      # login, forgot-password, reset-password, accept-invite
  src/app/super-admin/(portal)/    # dashboard, recent-releases, releases, users, admins
  src/components/ds/               # design-system port (incl. Badge/Button contrast fixes)
  src/components/portal/           # shell, dashboard, releases, users, admins, ConfirmDialog
  src/components/site/             # public website sections
  src/lib/api/                     # AdminApi/AuthApi/PublicApi contracts + mock/ adapter
  src/lib/{session,portalAuth,csv,revalidate}.ts
  tests/e2e/{website,portal}.spec.ts        # Playwright + axe-core, 21 tests
  tests/unit/middleware.test.ts
packages/shared/
  src/format.ts                    # date/count formatters extended for the portal (W17)
docs/
  decisions.md                     # W1–W20 + Section 0 context-verification findings
  phase-3-report.md                # this file
```

206 files changed across this phase (~11,800 lines); 57 Vitest files / 282 tests, 21 Playwright
E2E tests, all passing on the final commit.

## What Phase 4 Needs From This Phase

Purely informational — Phase 4 is not started here, per the master prompt's standing instruction
to stop after this report.

- **Every mock seam is isolated behind `src/lib/api/index.ts`.** Swapping in a real Supabase/R2
  backend means replacing the `MockAdminBackend` singleton there with a real
  `@supabase/ssr`-backed class implementing the same three interfaces; no screen or Server Action
  should need to change.
- **The two Backend Follow-ups above are hard prerequisites**: the `admin_me()`-equivalent RPC and
  the first-Super-Admin bootstrap script must exist before Phase 3's code can run against a real
  project at all.
- **The CSP's `'unsafe-inline'` script-src should be revisited** if a future phase ever adds a
  `dangerouslySetInnerHTML` call, a third-party script tag, or an analytics/tag-manager snippet —
  none of those exist today, which is exactly why the trade-off documented in "Security Review" is
  currently sound.
- **W4/W5's launch blockers** (hero photo, legal copy) are the only two purely content gaps
  standing between this phase's code and an actual public launch.
- **`tests/e2e/portal.spec.ts` and `website.spec.ts` are ready to run against a real deployment**
  the moment real credentials/hosting exist — they were written against real copy and real
  routes, not placeholders, the same posture Phase 2 left its Maestro flows in.
