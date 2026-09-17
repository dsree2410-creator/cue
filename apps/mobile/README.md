# Cue — Android app

The Phase 2 Android app: Expo Router (SDK 57) + TypeScript, matching the approved design bundle
(`design/design_handoff_cue_final/`) pixel- and copy-faithfully. Real device capabilities
(permissions, secure storage, app lifecycle, connectivity, APK download/install, dialer, share
sheet, location, keep-awake) are genuine Android implementations; Cue's own hardware/AI (glasses,
obstacle detection, currency recognition, text reading, voice input, route guidance) are
simulated behind interfaces a later phase can swap for the real thing; every backend call is a
mock mirroring Phase 1's Supabase/R2 contract exactly — this app never calls a real backend.

See `docs/decisions.md` for the full M1–M19 decision record and `docs/phase-2-report.md` for what
was built, tested, and left for a future phase.

## Getting started

```bash
pnpm install                 # from the repo root
pnpm --filter @cue/mobile start   # expo start --dev-client
```

There is no Android SDK, emulator, or physical device in this development sandbox (see
`docs/decisions.md` → "Sandbox limitation carried into Phase 2"), so the commands below were
verified this way but never run against a live app:

```bash
pnpm --filter @cue/mobile typecheck   # tsc --noEmit
pnpm --filter @cue/mobile lint        # eslint src
pnpm --filter @cue/mobile test        # jest (jest-expo, Android platform)
pnpm --filter @cue/mobile prebuild    # expo prebuild --platform android
```

`/dev/components` (a route reachable in development builds) renders every design-system primitive
at every tone/size for visual review.

## Technical spike: Android foreground service for screen-off guiding (M2)

**The question.** The design's own Guiding screen assumes the phone is out and visible, but a
visually impaired user in the field very plausibly has the phone in a pocket with the screen off.
M2 asks whether guiding (the alert loop that speaks obstacles/directions while walking) can
survive the screen turning off or the app losing foreground focus, the way a real navigation app's
turn-by-turn audio does.

**What Phase 2 actually ships.** Guiding only runs in the foreground (Task 30): `expo-keep-awake`
is engaged while the Guiding screen is mounted, and an `AppLifecycle` listener stops guiding and
speaks a clear line the moment the app backgrounds. This is a deliberate, documented restriction,
not an oversight — screen-off guiding needs a genuine Android foreground service, which the
options below show is real work, not something addressable inside Phase 2's scope or verifiable
in this sandbox regardless.

**What a real foreground service would need**, evaluated for an Expo dev-client build (SDK 57,
config-plugin based, not a hand-authored native project):

1. **`expo-task-manager` + `expo-location`'s background updates.** The first thing to reach for,
   and the wrong one: `TaskManager` is designed for periodic, OS-scheduled background *work*
   (location pings, background fetch), not a continuously-running foreground process that must
   keep speaking through `expo-speech`/TTS in near-real-time. Android treats anything like that as
   requiring an actual foreground service with its own persistent notification, not a
   `TaskManager` task.
2. **A custom Android foreground service via a config plugin.** Technically the right answer:
   Expo's config-plugin system (`withAndroidManifest`, `withMainApplication` or a small native
   module) can add a `<service android:foregroundServiceType="...">` declaration, the
   `FOREGROUND_SERVICE` permission (plus, on Android 14+/API 34, a specific
   `foregroundServiceType` such as `location` or `mediaPlayback` — "generic" foreground services
   are increasingly restricted release over release), and a persistent notification channel. This
   does **not** require ejecting from the managed workflow — `expo prebuild` already generates a
   real native Android project this phase used for the build attempt (see `docs/phase-2-report.md`
   → "Tested") — but it does require writing and testing actual Kotlin/Java service code, which in
   turn requires a real Android build (compiling, installing, and observing OS behavior like
   Doze-mode throttling and the exact notification requirements for the chosen
   `foregroundServiceType`) that this sandbox cannot perform (no SDK, no emulator, no device).
3. **A maintained community module** (e.g. a Notifee-backed or dedicated foreground-service
   package) instead of hand-rolling the native service. Lower engineering cost than option 2, but
   still needs the same real-device verification this sandbox lacks, plus a license/maintenance
   review before depending on it.

**Recommendation for whichever phase picks this up:** option 2 or 3, prototyped first against a
real device or emulator (this is not something to attempt blind), with the persistent
notification's copy treated as real product surface (Android requires a visible, ongoing
notification for any foreground service, so "Cue is guiding you" becomes permanent UI the moment
this ships) — a design decision this phase intentionally didn't make on the product owner's behalf.
