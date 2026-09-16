# Cue — Claude Code handoff (FINAL design)

This bundle is the **single source of truth for the final design**, exported after every change made
during the design process. Where an earlier version of a screen differs from what is here, **this
bundle wins**. The last section lists every change made after the first implementation so nothing is
accidentally rolled back.

---

## 1. What is in this bundle

```
design_handoff_cue_final/
├── CLAUDE_CODE_HANDOFF.md            ← this file
├── Cue Prototype.dc.html             ← mobile app + web companion prototype (20 screens)
├── support.js                        ← runtime that renders the .dc.html prototypes
├── cue-web-admin/
│   ├── Cue Website.dc.html           ← public marketing website (desktop + mobile)
│   ├── Cue Admin Portal.dc.html      ← super-admin web portal (7 screens + 2 modals)
│   ├── support.js                    ← same runtime (kept beside the files that load it)
│   └── image-slot.js                 ← drag-and-drop image placeholder used in the website hero
├── assets/
│   ├── cue-mark.png                  ← FINAL logo (768×768, circular, transparent outside disc)
│   ├── cue-lockup-inverse.png        ← older inverse lockup (no longer referenced — see §8)
│   └── source/cue-logo-source.jpeg   ← the original logo artwork supplied by the client
└── _ds/cue-design-system-7dbac324-5f4e-4fcc-9793-8fc5e5f717c9/
    ├── styles.css                    ← single entry point (@import of the token files)
    ├── tokens/{fonts,colors,typography,spacing,elevation,motion,base}.css
    ├── _ds_bundle.js                 ← all design-system React components (see §5)
    ├── _ds_manifest.json, _adherence.oxlintrc.json, readme.md
    └── assets/fonts/*.ttf            ← Bitter, Albert Sans (variable, upright + italic), Caacupe One
```

### How to open the files as they are
Each `.dc.html` is a complete document: open it in a browser (it loads its sibling `support.js`,
which renders the template and the logic class). No build step, no server required beyond a static
file server. `Cue Prototype.dc.html` must stay at the bundle root, and the two web files must stay in
`cue-web-admin/`, because both reference `../_ds/…` and `../assets/…` relatively.

### These are design references, not production code
The files are HTML prototypes describing intended look and behaviour. **Recreate them in the target
codebase's own environment** (React Native / Flutter / Kotlin for the app, React or Next.js for the
website and portal) using its established patterns — do not ship the prototype HTML. If no codebase
exists yet, pick the framework and port the designs faithfully.

### Fidelity
**High fidelity.** Every colour, type size, radius, spacing value, copy string and interaction in
this bundle is final and intentional. Match them exactly; the numbers below are the spec.

---

## 2. The three products

| File | Product | Canvas |
| --- | --- | --- |
| `Cue Prototype.dc.html` | Cue mobile app (primary) + a desktop "web companion" mirror of the same screens | phone shell **390 × 844**; companion **max 1120 × 720** |
| `cue-web-admin/Cue Website.dc.html` | Public marketing site | desktop frame **max-width 1180**, mobile frame **max-width 420** |
| `cue-web-admin/Cue Admin Portal.dc.html` | Internal super-admin portal (Android release management) | **max-width 1440**, min-height 900 |

All three sit inside a light `#EBEFF5` presentation backdrop with a small label row; that backdrop and
the Desktop/Mobile or Mobile-app/Web-companion switcher are **prototype chrome, not product UI** — do
not build them.

---

## 3. Screen sizes, breakpoints and responsive behaviour

The designs do **not** use CSS media queries. Layout variants are **explicit, intentional layouts**
selected by a flag, so each variant must be preserved separately.

### 3.1 Mobile app (`Cue Prototype.dc.html`)
- **Phone**: fixed shell **390 × 844 px** (iPhone-14-class), 28px shell radius. Internal chrome:
  status bar 30px, top app bar ~52px, spoken-line strip (navy, bottom) ~44px, tab bar 76px when
  shown. Content area scrolls; 16px padding; 16px gap between blocks.
- **Web companion**: same screens at **max-width 1120 × 720**, left sidebar **248px** fixed, content
  column capped at **760px**, padding 28/32px. Selected with the "Web companion" tab
  (`state.platform = 'web'`).
- Differences between the two: the companion replaces the bottom tab bar with the sidebar (Home,
  Places, Log, Settings + "Start guiding" accent button + helper paragraph), shows a macOS-style
  window header instead of the phone status bar, and hides the phone app bar's back/profile chrome
  logic only where the sidebar already provides navigation.
- Touch targets are **56px minimum** throughout (deliberately above the 44px floor); IconButtons 44px.

### 3.2 Marketing website (`Cue Website.dc.html`)
Driven by the `view` prop (`Desktop` | `Mobile`) and the in-preview toggle.

| Element | Desktop (frame ≤1180) | Mobile (frame ≤420) |
| --- | --- | --- |
| Frame | max-width 1180, radius 20 | max-width 420 |
| Header nav | horizontal row of links + amber "Download Cue on Android" pill | hamburger **"Menu"** button (icon `menu` / `x`, `aria-expanded`); nav collapses to a full-width stacked column with a top hairline and closes on link tap |
| Hero visual grid | `minmax(0,1.4fr) minmax(0,1fr)` (image slot + phone mock side by side) | single column `minmax(0,1fr)` |
| Key features grid | `repeat(2, minmax(0,1fr))` — fixed 2 × 2 | single column |
| Hero text/section grids | `repeat(auto-fit, minmax(min(320px,100%),1fr))` | same rule, stacks naturally |
| How it works / footer | `repeat(auto-fit, minmax(240px,1fr))` | same rule, stacks |
| Type | `clamp()` headings: h1 `clamp(40px,6vw,64px)`, h2 `clamp(28px,3.6vw,38px)`, CTA h2 `clamp(30px,4.4vw,46px)` | same clamps, resolve smaller |

Sections in order: sticky navy header → hero (brand gradient) → About → Key features (4 cards) →
How it works (4 numbered steps, white band) → Download CTA (brand gradient) → FAQ (5 rows, accordion)
→ closing CTA (navy) → footer (3 columns + legal line).

### 3.3 Admin portal (`Cue Admin Portal.dc.html`)
Single desktop layout, **max-width 1440**, CSS grid `minmax(0,248px) minmax(0,1fr)` — navy sidebar +
content. Internal responsive rules:
- Stat card grids: `repeat(auto-fit, minmax(220px,1fr))` (dashboard) and `minmax(min(220px,100%),1fr)` (admins).
- Chart row: `repeat(auto-fit, minmax(320px,1fr))`.
- Data tables: `min-width 800px` (team access, app users) / `900px` (release history) inside
  `overflow-x:auto` wrappers — they scroll horizontally rather than reflow.
- Auth screens: brand-gradient panel, centred white card **max-width 460**, padding 32.
- Modals: absolute overlay `rgba(15,31,61,.55)`, card max-width **520** (invite admin) / **560** (add release).
- Release-details field grid: `repeat(auto-fit, minmax(200px,1fr))`.
- No mobile layout is designed for the portal; it is a desktop tool. If a small-screen version is
  needed, that is new design work, not a port.

---

## 4. Screens, states and interactions

### 4.1 Mobile app — 20 screens
Titles come from `SCREEN_TITLES`; the app bar shows the title centred.

**Account / auth (5 + 2)**
1. **welcome** — navy full-bleed. "Welcome to Cue", Caacupe One tagline "Guiding your every step.", body line. Buttons: accent **Start setup** → signup; outline **Hear how Cue works** (speaks a line); ghost **I already have an account** → signin. Both non-solid buttons are white-on-navy and switch to **navy text on white on hover** (see §8).
2. **signup** (`Create account`) — Inputs: Your name (`user`), Email (`mail`), Password (`lock`); ghost Show/Hide password (`eye` / `eye-off`); requirements card (8+ characters, contains a number) with green ✓ / grey · markers; Checkbox "I accept the terms and privacy notice"; primary **Create account and continue** → permissions; ghost "I already have an account". Validation errors render as a danger StatusAlert and are spoken.
3. **signin** (`Sign in`) — Email, Password, show/hide, danger StatusAlert on error, Checkbox "Keep me signed in" (default on), primary **Sign in** → home, ghost **Forgot password?**.
4. **forgot** (`Reset password`) — Email + primary **Send the code** → sent; ghost **Back to sign in** (`arrow-left`).
5. **sent** (`Check your email`) — info StatusAlert ("Code Sent" / "Code Resent"), 6-digit code Input (`key-round`, digits only, max 6) with hint "The code expires in 30 minutes.", primary **Verify the code**, ghost **Resend the code** → label flips to "Code resent" for 2.4s.
6. **reset** (`New password`) — heading "Choose a new password" (from forgot flow) or "Change your password" (from profile/settings). In the change flow a **Current password** Input appears first (min 8 chars, validated). Then New password + Confirm, show/hide, requirements card (8+, number, both match), primary **Save password**. From the forgot flow → **done**; from profile/settings → back to that screen with a spoken confirmation.
7. **done** (`Password updated`) — safe StatusAlert "Password Changed / Sign in with your new password. Other devices were signed out.", support line, primary **Sign in**.

**Setup (4)**
8. **permissions** — three ListRows (Camera, Microphone, Location) with Granted/Needed badges; tapping toggles. CTA is "Allow location" until all three are granted, then "Continue to pairing"; ghost "Skip for now".
9. **pairing** — VoiceStatus (listening → speaking), "Found nearby" list (Cue Glasses, Earphones) after a 1.8s search; secondary **Search again** (`refresh-cw`).
10. **aim** — navy reading card (`scan-line`), first tap reads sample text and shows a safe StatusAlert "Aim Looks Right"; ghost "Ask a sighted helper".
11. **practice** — three gesture ListRows (Tap once, Swipe forward, Hold two seconds) with Try it/Done badges; CTA "Skip the rest" → "Finish setup" once all three are done → home.

**Core app (9)**
12. **home** — brand Card with the spoken-on-launch line; secondary **Start guiding** (`navigation`); 2-up grid: **Read a note** (accent/amber, `banknote`) and **Emergency call** (danger, `phone`); Status list: Glasses (tap toggles connected/off and stops guiding), Earphones, Alert detail → settings.
13. **search** — Destination Input (`search`), secondary **Say a destination** (fills "Office"), Recent/Matches list, empty state copy.
14. **places** — five saved places, one tap starts guiding; primary **Add a place** (`plus`).
15. **guiding** — VoiceStatus (listening / speaking / muted / arrived); alert feed of up to 4 StatusAlerts pushed every **2600ms** from a 6-step script (Path Clear → Obstacle Ahead → Crowded Area → Step Down → Turn Right → Arriving); ETA line; primary **Repeat** (`rotate-ccw`), danger **Stop** (`square`).
16. **currency** — navy amount panel (56px Bitter), **Read the note / Read again** picks a random note (₹500/₹200/₹100/₹50) and shows a Confidence High / Low Confidence StatusAlert; ghost "Back to home".
17. **log** — newest-first alert cards with a tone dot (green/red/amber), time, "Replay this alert"; empty state; ghost **Send status summary** (`share-2`).
18. **settings** — Alert detail segmented control (Brief / Normal / Detailed — changes the wording of every alert), hint line, Switches: "Spatial tone before speech", "Duck under TalkBack"; **Emergency** ListRow (Emergency contact · Priya · sister); **Account** card with a single **Sign out** row.
19. **profile** — navy header card with 72px initials avatar, name and email; **Password** card: "Change password" (`lock`, teal) and "Reset password by email" (`mail`, amber); **Account** card: "Settings" and "Sign out". Reached from the profile icon in the top app bar.
20. **sos** — full red panel, pulsing ring (`cue-ping`, 1600ms), press-and-hold 800ms to arm, 3-2-1 countdown, hold again to cancel, then "Calling Priya"; copy: "A tap cannot cancel — taps happen in pockets."

**Global app chrome**
- Top app bar: **no settings icon** (removed). Left slot shows the logo **only when there is no back button**; on setup and auth screens the logo is replaced by the back IconButton (`arrow-left`). Right slot shows the **profile IconButton** (`circle-user-round`) on all non-setup, non-auth screens.
- Bottom tab bar (Home / Places / Log / Settings) is hidden on setup and auth screens. Profile maps to the Settings tab.
- The navy strip above the tab bar always shows the **last spoken sentence** — every action in the prototype writes to it. Treat it as the TTS transcript surface.

### 4.2 Admin portal — 7 screens + 2 modals
Sidebar: Dashboard (`layout-dashboard`), Recent releases (`clock`), Release management (`package`),
**App users** (`contact`), Admins (`users`); footer user chip (AD · Amara Dias · Super admin) with a
Sign out IconButton (`log-out`). Header shows page title + subtitle, a "Sample data" chip, and one
primary action that changes per page: *Add new release* (`upload`) / *Invite admin* (`user-plus`) /
*Export user list* (`download`, flips to "List exported" for 1.8s).
1. **Login** — brand-gradient panel, white card: Work email, Password, "Keep me signed in" Checkbox, **Forgot password?** link, primary **Sign in** → dashboard, invite-only note.
2. **Forgot password** — email, safe confirmation block after **Send reset link**, ghost **Back to sign in**.
3. **Dashboard** — six stat cards (Current version 2.4.0 on navy, Version code 240, Active users with D/W/M toggle, Total downloads 18,406, Downloads today 186, Downloads this month 3,204); **Version distribution** as a conic-gradient donut (62% centre label) or stacked bars (`chartType` prop); **Users by version** table.
4. **Recent releases** — last 6 builds: version, code, date, APK size, downloads, status chip (Live / Superseded / Archived).
5. **Release management** — release history table with row selection (teal 3px inset marker + `#F1F6FA` fill), **Copy link** button (flips to "Copied" for 1.4s), **Archive / Restore** action, plus a **Release details** panel (version, code, date, size, notes, download link `https://releases.cue.app/android/cue-<name>-<code>.apk`).
6. **App users** — registered users table: avatar initials, **name**, **email**, app-version chip, joined, last active; live search over name + email with a "n of N users match" line and a no-match message; 8 sample users.
7. **Admins** — role counts (Super admins 2, Admins 3, Pending invites 1); Team access table (avatar, name, email, role chip, last active, status chip Active/Invited/Suspended, action). Active → **Suspend**, Suspended → **Restore access**, Invited → **Resend invite** (flips to "Invite resent" for 1.6s; invited users cannot be suspended).
8. **Invite admin modal** — Full name, Work email, two selectable role cards (Admin / Super admin), "Send invite email now" Switch, Cancel / Send invite.
9. **Add new release modal** — Version name + code, dashed APK drop zone (`upload-cloud`, "Choose file", ".apk · up to 200 MB"), Release notes textarea, "Mandatory update" Switch, Cancel / Publish release.

### 4.3 Website interactions
Hamburger open/close and close-on-tap (mobile only); FAQ accordion (one row open at a time by
default — `faqSingleOpen` prop; +/− pill flips navy/grey); every CTA anchors to `#download`; skip link;
sticky header; hover states on nav pills (white 12% wash) and amber buttons (`#E0A100`).

### 4.4 Prototype props (tweakable)
- Website: `view` (Desktop | Mobile), `faqSingleOpen` (bool).
- Portal: `screen` (Login | Forgot password | Dashboard | Recent releases | Release management | App users | Admins), `chartType` (Donut | Bar).
- Prototype: `$preview` 1180 × 1000 only; platform and screen are internal state.

---

## 5. Design system

Load order (all three files do this in `<helmet>`): `tokens/fonts.css`, `colors.css`,
`typography.css`, `spacing.css`, `elevation.css`, `motion.css`, `base.css`, then `styles.css`, then
`_ds_bundle.js` (exposes `window.CueDesignSystem_7dbac3`).

**Components in `_ds_bundle.js`** — Icon, Button, IconButton, Card, Badge, Input, Switch, Checkbox,
StatusAlert, VoiceStatus, AppBar, TabBar, ListRow (plus a demo UI-kit app used only inside the design
system's own preview).
- `Button` tones: primary (navy), secondary (teal), accent (amber, navy text), danger (red), outline, ghost. Sizes sm 44 / md 52 / lg 60. Props: `icon`, `iconAfter`, `fullWidth`, `disabled`. Hover = one shade darker; active = shade + `scale(.985)`. A passed `style` object overrides tone colours (the welcome screen relies on this).
- `Input`: label, hint, error, leading `icon`, 2px border (`--border-strong` → teal on focus + 3px amber ring), 12px radius.
- `StatusAlert` tones: danger `triangle-alert`, warning `circle-alert`, safe `check`, info `info` — solid icon disc with a 6px soft ring.
- `VoiceStatus` states: listening / speaking / muted, with the 1600ms expanding ring.
- `ListRow`: icon disc tones default / teal / amber, title + detail, optional `trailing` node, `chevron` (`chevron-right`), 76px min height.

**Colour tokens** live in `tokens/colors.css` (brand base, navy/teal/amber ramps, semantic
status ramps, neutrals, surface/text/border/action aliases, three optional gradients). Key literals
used directly in the designs: navy `#0F1F3D`, navy-800 `#0B172E`, navy-600 `#1B3159`, navy-050
`#EBEFF5`, teal `#1A7F8F`, teal-800 `#0F5B67`, amber `#FFB703`, amber hover `#E0A100`, red `#D64545`,
green `#2E8B70`, page `#F6F8FB`, border `#DFE4EC`, body `#1B2536` / `#111827`, muted `#5A6B85` /
`#6B7484`, table header text `#5A6B85`, chip fills `#E4F2EC` / `#F2E9D8` / `#FBECEC` / `#EBEFF5`.

**Type** — Bitter (slab serif) for headings, Albert Sans for body/UI, Caacupe One for the tagline
only. Body 17px / 1.55; headings tracked `-0.01em`; overlines 12–13px, `letter-spacing .12–.16em`,
uppercase, teal-800 or muted. Nothing below 13px; nothing interactive below 15px.

**Fonts shipped** — `assets/fonts/`: `Bitter-VariableFont_wght.ttf`,
`Bitter-Italic-VariableFont_wght.ttf`, `AlbertSans-VariableFont_wght.ttf`,
`AlbertSans-Italic-VariableFont_wght.ttf`, `CaacupeOne-Regular.ttf`. The two variable families cover
the full 100–900 weight axis (the designs use 400 / 600 / 700); Caacupe One is single-weight 400.
`tokens/fonts.css` holds the `@font-face` rules — keep the relative paths or repoint them.

**Radii** cards 16, fields 12, chips 8, phone/sheet 28, buttons/badges 999.
**Elevation** card `0 2px 6px rgba(15,31,61,.08)`; raised `0 12px 32px rgba(15,31,61,.14)`;
modal `0 24px 60px rgba(6,14,30,.35–.4)`; phone `0 10px 30px rgba(15,31,61,.18)`.
**Motion** 120ms controls, 200ms surfaces, 320ms screens, `cubic-bezier(.2,.8,.2,1)`; the only loop
is the voice ring / SOS ping (1600ms). All motion stops under `prefers-reduced-motion`.
**Focus** 3px amber (`#FFB703`) outline at 2px offset on every interactive element — never removed.

---

## 6. Icons — complete list

Source: **Lucide outline set, pinned to `lucide-static@0.428.0`**, loaded by the `Icon` component as a
CSS mask from `https://unpkg.com/lucide-static@0.428.0/icons/<name>.svg` so any glyph can be tinted
with a token colour. 24px box, 2px stroke, round caps (20px in dense chips, 28px in the voice banner).

**Mobile app:** arrow-left, banknote, briefcase, camera, check, chevron-right, circle-alert,
circle-user-round, coffee, construction, corner-up-right, eye, eye-off, flag, glasses, hand,
headphones, house, info, key-round, list, lock, log-out, mail, map-pin, menu, mic, move-horizontal,
navigation, phone, plus, refresh-cw, rotate-ccw, scan-line, search, settings, share-2, square,
stethoscope, timer, train-front, triangle-alert, user, users, volume-2.

**Website:** banknote, download, map-pin, menu, navigation, scan-eye, volume-2, x.

**Admin portal:** archive, arrow-left, clock, contact, copy, download, key-round (unused fallback),
layout-dashboard, log-out, package, search, upload, upload-cloud, user-plus, users, x, plus the
component-internal check / chevron-right / circle-alert / info / triangle-alert.

⚠️ **Not bundled:** the icon SVG files themselves are fetched from the pinned CDN at runtime and could
not be downloaded into this export from the design environment. To make the build fully offline,
install the same pinned version (`npm i lucide-static@0.428.0` or `lucide-react`) and point the
`Icon` component's `CDN` constant at the local path — the names above are exhaustive and stable.

---

## 7. Assets and where they are used

| Asset | Used in |
| --- | --- |
| `assets/cue-mark.png` (final logo, 768 × 768, circular, transparent corners) | app bar left slot, welcome screen (52px), web-companion sidebar (34px, beside a Bitter "Cue" wordmark), website header (36px) and footer (32px), admin portal sidebar (32px) and auth card (36px) |
| `assets/source/cue-logo-source.jpeg` | the client's original artwork the final mark was cropped and cleaned from — use this if a vector redraw is commissioned |
| `assets/cue-lockup-inverse.png` | legacy inverse lockup; **no longer referenced** by any screen (the sidebar now uses mark + text). Kept for reference only |
| `cue-web-admin/image-slot.js` + `<image-slot id="cue-hero-glasses">` | website hero — a placeholder awaiting a real product photo of the Cue glasses |
| Fonts in `_ds/.../assets/fonts/` | all three products via `tokens/fonts.css` |

**Still needed from the client:** a vector (SVG) version of the logo, and real product photography for
the website hero slot. There are no illustrations in the final design — all graphics are CSS shapes
(donut chart, waveform bars, status discs, device mock) or Lucide icons.

---

## 8. Changes made after the first implementation (all reflected here)

Mobile app:
1. **Account system added** — sign in, create account, forgot password, check-your-email code entry, new password, password updated (7 screens with validation, spoken errors, show/hide password).
2. **Start setup now opens Create account**, which continues into the permissions step on success.
3. **Profile screen + profile icon** added to the top-right of the app bar; shows name, email, change password, reset password by email, settings, sign out.
4. **Settings icon removed from the top app bar entirely** (settings is reached from the tab bar, the home status list and the profile screen).
5. **Change-password row removed from Settings**; the Account section there is now just Sign out.
6. **Bone-conduction toggle removed** from Settings.
7. **"Read a note" button changed to amber/accent** (the colour of the "Spoken on launch" overline).
8. **Logo hidden in the app bar on any screen that has a back button** (setup + auth screens).
9. **Current password field added** to the change-password flow, so the copy "You will need your current password" is true.
10. **Welcome-screen hover fix** — the outline and ghost buttons are white on navy and now switch to navy text on a white fill on hover (previously white-on-pale, unreadable).
11. **Logo replaced with the client's own artwork** (cropped to the disc, circular mask, background whitened, contrast lifted, 768px) and the web-companion sidebar now composes mark + "Cue" wordmark instead of the old lockup image.

Website:
12. Hamburger menu for the mobile view (opens a stacked nav, closes on link tap).
13. Key features grid changed from `auto-fit` to an **explicit 2 × 2 desktop / single-column mobile** rule; hero visual grid likewise explicit (1.4fr/1fr → single column).
14. Heading colours made explicitly white on navy and gradient sections for contrast.

Admin portal:
15. Sign-in and reset-password screens added (reachable from "Forgot password?" and Sign out).
16. **Admins page** added (role counts, team table, Invite admin modal with Admin / Super admin cards, resend-invite confirmation, invited users cannot be suspended).
17. **App users page** added (name + email list with search, version chip, joined, last active, export action) and added to the sidebar and the `screen` prop.
18. Grids switched from `auto-fit` to explicit layouts where consistency mattered; bar-chart placeholder warnings silenced.

---

## 9. Data, and what is mocked

Every number, name, email, version and date in all three products is **sample data** (the portal
labels it with a "Sample data" chip). Nothing is wired to a backend: auth accepts any input that
passes client-side validation, the 6-digit code accepts any 6 digits, guiding alerts come from a
fixed 6-step script on a 2600ms timer, currency recognition picks a random note, and the portal's
tables are in-file constants (`VERSIONS`, `RELEASES`, `ACTIVE`, `ADMINS`, `USERS`).

Backend work implied by the design: account auth + session, password reset by emailed code,
admin invitations and role/suspension management, APK upload and release publishing, user and
adoption analytics, and the on-device detection pipeline that produces the spoken alerts.

## 10. Accessibility rules that are part of the design

- Every colour signal is duplicated in words; status titles are Title Case labels, details are one
  short sentence under twelve words.
- Every icon-only control has a label; the spoken line at the bottom of the phone mirrors what the
  user would hear, and every interaction writes to it.
- 56px minimum touch targets, 4.5:1 minimum text contrast, amber focus ring always visible,
  no emoji and no decorative unicode anywhere.
- Copy never promises safety: Cue "helps you decide where to move".
