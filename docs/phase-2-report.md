# Phase 2 Completion Report — Cue Android App (React Native + Expo)

Phase 2 builds the assistive Android app the Phase 1 Supabase/R2 backend (see
`docs/phase-1-report.md`) supports: an Expo Router app matching the approved design bundle pixel-
and copy-faithfully, real device capabilities where Android actually offers them, simulated Cue
hardware/AI behind interfaces, and mock backend calls mirroring Phase 1's contract exactly (never
a real Supabase/R2 call in this phase). M1–M19 were presented and confirmed before any code was
written (`docs/decisions.md`); this report covers everything built after that confirmation.

## Completed

- **Decisions.** M1–M19 recorded in `docs/decisions.md`, plus two "new ground" sections for
  product surface the web prototype had no way to specify: the hardware-back table (navigation
  skeleton) and the Guiding screen's gesture layer/backgrounding behavior.
- **Scaffold.** `apps/mobile` — Expo SDK 57, TypeScript strict, Expo Router with `src/app` as the
  router root, wired into the existing pnpm workspace alongside `packages/shared`.
- **Design system.** Theme tokens, fonts, and icons ported from the design bundle; every DS
  primitive (`Button`, `Input`, `Card`, `ListRow`, `StatusAlert`, `VoiceStatus`, `Checkbox`,
  `Switch`, `Badge`, `IconButton`, `TabBar`) ported at the design's own sizes, viewable at
  `/dev/components`.
- **Copy and speech.** A copy catalogue matching every `speak()`/`go(screen, line)` string in
  `Cue Prototype.dc.html` verbatim (enforced by `src/copy/completeness.test.ts`), a
  `SpeechController` implementing the priority queue (emergency > danger > routine, stale-drop for
  guiding alerts) and the TalkBack-duck approximation (M4), and `formatAlert` turning structured
  detection data into the design's exact sentences.
- **Service contracts.** `contracts/{auth,backend,device,simulated}.ts` define every seam; three
  implementation families sit behind them — `mock/*` (backend, never real Supabase/R2),
  `simulated/*` (Cue hardware/AI — glasses, detection, currency, text reading, voice, routing),
  `device/*` (real Android capabilities — permissions, secure storage, app lifecycle,
  connectivity, APK download, package install, dialer, share sheet, location, keep-awake). All
  wired through one composition root, `services/container.ts`.
- **Navigation.** `routeMeta.ts`/`backBehavior.ts` are pure, unit-tested state machines;
  `useAppChrome.ts` is the single hook every screen uses for its AppBar/TabBar/hardware-back
  wiring; `launchRoute.ts` resolves session + update status into the one correct first screen.
- **24 screens**, each with its own `.test.tsx`: the 7 auth screens (welcome, signup, signin,
  forgot, sent, reset, done), the 4 setup screens (permissions, pairing, aim, practice), the 8
  main screens (home, search, places, guiding, currency, log, settings, profile), SOS, and the 4
  design-gap screens (addPlace, emergencyContact, updateOptional, updateMandatory).
- **SOS.** A pure state machine (`state/sosMachine.ts`) driving the 2000ms hold-to-arm,
  3-2-1 countdown, hold-to-cancel screen (M6), opening the real Android dialer (M7).
- **Update flow.** `useApkUpdateFlow.ts` drives free-space check → download with progress →
  install-permission check → installer handoff (Section 9), with the M9/M10 mandatory-update
  rules and the next-launch success/failure check closing Android's "no install callback" gap.
- **Android platform behavior pass (Task 30).** `expo-keep-awake` engaged for the lifetime of
  Guiding, an `AppLifecycle` listener stopping it the moment the app backgrounds (M2); a
  `PanResponder` gesture layer on Guiding's VoiceStatus row implementing M3's tap/swipe/hold, with
  the same three actions mirrored as named `accessibilityActions` for TalkBack.
- **Integration tests, Maestro flows, a real build attempt, accessibility checklist (Task 31).**
  See "Tested" and "Not Tested" below.

## Tested (with commands and results)

All run from `apps/mobile` unless noted, on the final commit of this phase:

| Command | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | Clean — 0 errors. |
| `pnpm lint` (ESLint, `expo` config) | 0 errors. 2 pre-existing warnings, both in `Button.tsx`/`Button.test.tsx`, unrelated to Phase 2's own screens/services. |
| `pnpm test` (jest-expo, Android platform) | **56 test suites, 347 tests, all passing.** Covers: every screen (24 `.test.tsx` files), every service contract's mock/simulated/device implementation, the copy-completeness golden test, `formatAlert`, `SpeechController` (priority queue, TalkBack duck, `en-IN` voice/currency normalization), `sosMachine`, `backBehavior`/`routeMeta`/`launchRoute`, `activityLog`, `useReducedMotion`, and 3 design-system accessibility tests plus 2 full multi-screen integration tests (`src/test/integration/`). |
| `npx expo prebuild --platform android --no-install` | **Succeeds** — generates a real Gradle project at `android/` with no SDK required for this step. |
| `cd android && ./gradlew assembleDebug` | **Fails**, but further than expected: the Gradle wrapper itself downloads (`services.gradle.org` isn't blocked); it fails resolving the Kotlin plugin's own JDK 17 toolchain — `Cannot find a Java installation ... matching {languageVersion=17 ...}` with the auto-provisioner's foojay API returning a 403 through this sandbox's egress proxy. See "Not Tested" and `docs/decisions.md`'s sandbox-limitation section for the exact transcript. |

## Not Tested (and why)

Everything below requires a real Android SDK, emulator, or physical device, none of which exist
in this sandbox (`docs/decisions.md` → "Sandbox limitation carried into Phase 2" has the full
diagnostic transcript: no `dl.google.com` access for `sdkmanager`, no `/dev/kvm`, and — new this
phase — the Android Gradle plugin's JDK 17 auto-provisioning is also proxy-blocked). Concretely:

- **Any real `.apk`/`.aab` build, install, or launch.** `expo prebuild` and the first stage of
  `gradlew assembleDebug` are as far as this sandbox can go (see "Tested" above).
- **Maestro E2E execution.** Three flows are written (`apps/mobile/maestro/`) mirroring the two
  Jest integration tests plus the update flow's absence of a UI trigger; none have been run
  against a device.
- **Real TalkBack behavior** — focus order, announcement timing/cadence, and whether the
  `AccessibilityInfo.announceForAccessibility` "duck" approximation (M4) actually reads well
  against real TalkBack speech. `docs/accessibility-checklist.md` marks each such item explicitly.
- **Spatial (stereo-panned) audio** before alerts (M4) — no native module in Phase 2; a
  non-panned earcon-style prefix substitutes, stated plainly rather than presented as done.
- **`en-IN` TTS voice selection and currency-amount pronunciation** (M13) on a real Android TTS
  engine — the code requests the voice and normalizes "₹500" → "500 rupees" before speaking, but
  no device exists here to listen to the result.
- **Real permission dialogs, real glasses/Bluetooth hardware** (there is none — M1 explicitly
  scopes Phase 2 to simulated glasses, no Bluetooth/USB permissions requested).
- **A pixel-level contrast audit** of the rendered app — no way to render real pixels in this
  sandbox; all colors come from the ported design-system tokens, which the design bundle states
  were built to WCAG AA, but Phase 2 didn't independently re-verify that with a contrast tool.

## Design Gaps and Adaptations

Every string below is new — it has no counterpart in `Cue Prototype.dc.html` — and is called out
here for approval per the master prompt, in addition to being flagged inline in
`docs/decisions.md` at the relevant M-decision.

- **M8 — Update screens** (`src/copy/update.ts`): the optional-update screen's title/body/
  Update-now/Later copy, the mandatory-update screen's title/body/Emergency-call copy, and the
  shared download/install progress copy (starting/progress-percent/done, download-failed,
  not-enough-space, "allow unknown apps," and the two next-launch install-outcome lines).
- **M11 — Add a place / Emergency contact** (`src/copy/designGaps.ts`): the full add-a-place flow
  (voice-listen/typed-fallback/recording-location/saved/failed/place-limit copy) and the
  emergency-contact form (labels, saved confirmation, three validation errors).
- **M14 — Setup-incomplete routing.** The prototype has no concept of "signed in but setup
  incomplete"; Home's status rows routing back into permissions/pairing/aim/practice is new
  behavior, gated by a persisted `setup.complete` flag with no prototype analog.
- **M16 — Password requirements card's third row** ("Contains a letter"), added on top of the
  prototype's two rows so the checklist matches what Phase 1's password policy (D13) actually
  enforces — approved explicitly by the product owner, not a default.
- **Navigation skeleton and hardware-back table** (`docs/decisions.md`, "new ground" section) —
  the entire Android hardware-back behavior per screen, since a mouse-driven web prototype never
  had to define it.
- **Guiding screen gesture layer and backgrounding** (`docs/decisions.md`, "new ground" section,
  Task 30) — M3's tap/swipe/hold wired to the real Guiding screen (only ever shown as button taps
  on the Practice screen in the design), plus the backgrounding-stops-guiding behavior M2 called
  for but the web prototype had no way to demonstrate. One new spoken line: "Cue moved to the
  background. Guiding has stopped."

## Issues Found and Fixed

- **jest-expo defaults to iOS.** A `Platform.OS === "android"` branch in
  `DevicePermissionsService.openAppSettings()` silently took the wrong path under tests until
  `jest.config.js` was given `haste.defaultPlatform: "android"` — this also surfaced missing
  jest mocks for `expo-intent-launcher`/`expo-location`'s Android-specific native paths and
  `PermissionsAndroid`, all fixed in `jest.setup.ts`.
- **`expo-router`'s `renderRouter` is incompatible with RNTL v14's async `render()`.** Built a
  from-scratch harness (`src/test/helpers/renderRoute.tsx`) reusing expo-router's own internal
  mock-context/`ExpoRoot` wiring but properly awaiting render — the single shared entry point for
  all 56 test files in this phase.
- **`src/test/helpers/a11y.ts`'s accessibility helper was scaffolded in Task 21 but never used
  until Task 31**, at which point its `ReactTestInstance` (from the deprecated
  `react-test-renderer`) turned out to be the wrong type for what RNTL v14's `getByRole`/
  `getByLabelText` actually return — its own internal `test-renderer` package's `TestInstance`.
  Fixed by importing the right type and declaring `test-renderer` as an explicit devDependency.
- **Mock state bleeding across tests in the same file** (`jest.spyOn` without `jest.restoreAllMocks`)
  caused a flaky extra `download()` call in `updateOptional.test.tsx`'s retry test — fixed with an
  `afterEach(() => jest.restoreAllMocks())`.
- **M6's SOS hold duration mismatch** — the prototype's code arms on 800ms but its own on-screen
  copy says two seconds; resolved in favor of the copy (2000ms) since that's what a screen-reader
  user is actually told to do, and the same "copy wins" reasoning was applied a second time for
  the Guiding gesture layer's hold duration (Task 30).
- **A new `react-hooks/refs`/`react-hooks/immutability` ESLint rule** (React Compiler lint rules
  now shipped in the `expo` config) initially rejected the standard `PanResponder.create()`
  pattern (RN's own documented usage) for closing over refs. Resolved with a single, explicitly
  justified `eslint-disable-next-line` rather than restructuring around a false positive.

## Remaining Issues / Known Limitations

- **M2's foreground-service question is the single biggest product risk carried forward
  explicitly**, per the master prompt: guiding only runs in the foreground in this phase (a real
  foreground service for screen-off guiding was investigated and written up as a spike in
  `apps/mobile/README.md`, not implemented).
- **M4's spatial audio and TalkBack ducking are approximations**, not the literal features named —
  see "Not Tested" above and `docs/decisions.md`'s M4 entry for exactly what was and wasn't
  achievable with Android's public APIs.
- **"Ask a sighted helper"** (SOS/Aim screens) is wired to the same status-line speech as the
  prototype's `shareStatus()` and does not invent a new destination for it — left as an explicit
  open product question per M17, not silently dropped.
- **No real device has ever run this app.** Every "Implemented, not device-verified" item in
  `docs/accessibility-checklist.md` is real, Android-API-targeting code that this sandbox
  structurally cannot exercise (see "Not Tested").

## Architecture Decisions

The full, per-decision rationale for every M1–M19 answer, the navigation skeleton, and the Task 30
Guiding gesture/backgrounding work lives in `docs/decisions.md` — this report doesn't repeat it,
only indexes it. The recurring architectural choices worth calling out here:

- **One composition root** (`services/container.ts`) is the only place that knows which concrete
  implementation backs each contract — screens only ever import `services`, so swapping a mock
  backend for real Supabase/R2, or a simulated capability for real hardware, touches this file
  alone in a future phase.
- **Pure state machines** (`sosMachine.ts`, `backBehavior.ts`) separate side-effect-free
  transition logic from the React components that drive them, so the logic is unit-tested
  independent of any renderer.
- **A single spoken-line pipeline** (`SpeechController`) is the only thing that ever calls
  `expo-speech`/`AccessibilityInfo.announceForAccessibility`, so priority ordering, staleness
  dropping, and the TalkBack-duck decision are made in exactly one place regardless of which
  screen is speaking.

## Files/Areas Changed

```
apps/mobile/
  app.config.ts                    # M18/M19/D14, Android manifest hygiene
  src/app/                         # 24 routes + _layout.tsx + index.tsx (launch routing)
  src/components/{ds,chrome,auth,update}/
  src/copy/                        # catalogue, incl. designGaps.ts, update.ts (Design Gaps section)
  src/navigation/                  # routeMeta, backBehavior, useAppChrome, launch/setup/update gates
  src/services/{contracts,mock,simulated,device}/  + container.ts
  src/speech/                      # SpeechController, SpeechProvider, formatAlert
  src/state/                       # sosMachine, activityLog
  src/theme/                       # tokens ported from the design bundle
  src/test/{helpers,integration}/  # renderRoute harness, a11y helpers, 2 integration tests
  maestro/                         # 3 E2E flows + README
docs/
  decisions.md                     # M1–M19 + two "new ground" sections
  accessibility-checklist.md       # Task 31
  phase-2-report.md                # this file
```

56 test files ship alongside their implementation, one per screen/module plus the design-system
accessibility suite and the two integration tests.

## What a Future Phase Needs From This Phase

Purely informational — Phase 3 is not started here, per the master prompt.

- **Every mock/simulated seam is isolated behind `services/container.ts`.** Swapping in a real
  Supabase/R2 backend means replacing the `mock/*` instances there; swapping in real Cue
  hardware/AI means replacing the `simulated/*` instances. No screen code should need to change.
- **A real Android SDK + emulator or device (or a CI runner that has both) is a hard prerequisite**
  for closing every "Not Tested" item above — none of it is a code gap, all of it is this
  sandbox's environment.
- **The Maestro flows in `apps/mobile/maestro/` are ready to run** the moment a build exists;
  they were written against the app's real copy and `com.cue.app`, not placeholders.
- **M2's foreground-service spike** (`apps/mobile/README.md`) is the one open technical question
  worth resolving before this app is used for real, since it's the single feature (screen-off
  guiding) most core to the product's premise that Phase 2 could not implement in this sandbox.
