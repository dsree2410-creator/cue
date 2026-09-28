# Perception spike (throwaway — nothing here is merged into Cue)

This proves Stage R3 of `docs/perception-research.md`: real camera frames, through a real
on-device detector, producing real labels/boxes/confidences on a real phone, with real
FPS/latency/battery numbers. **Nothing in this directory is imported by `apps/mobile`, and it is
not part of the pnpm workspace** (`pnpm-workspace.yaml` only includes `packages/*`, `apps/*`,
`supabase` — this directory is deliberately outside all three). Delete this whole directory once
the spike's findings are folded into `docs/perception-research.md`; it was never meant to survive
past Stage R.

**Not run.** Written from each library's documented API, checked against official docs and
package listings this session, but never executed — there is no camera, device, emulator, or
Android SDK in the sandbox this was written in. See the file-header comments in
`src/FastTFLiteScreen.tsx` in particular — its JPEG-to-tensor decode step is genuinely unverified
glue code, not a confirmed-working example copied from somewhere.

## What it measures

Two screens, switchable at the top of the app:

1. **ExecuTorch** (`src/ExecuTorchScreen.tsx`) — `react-native-executorch`'s `useObjectDetection`
   hook with the bundled SSDLite-MobileNetV3-Large model. Primary per P2. Its `forward(uri)` API is
   documented to accept a local file URI directly, which is exactly what still-capture gives you —
   this is the simpler, higher-confidence integration of the two.
2. **fast-tflite** (`src/FastTFLiteScreen.tsx`) — `react-native-fast-tflite` with a COCO
   SSD-MobileNet `.tflite` file you provide (see "Before you build" below). Alternate per P2, and
   the riskier one: this library's documented usage is built around Vision Camera frame processors,
   not still JPEGs, so the decode step here is my own construction from Skia's API, not a proven
   pattern. If it doesn't work, that is itself the finding — it would mean this alternate isn't
   really compatible with the still-capture route without pulling in Vision Camera after all.

Both screens capture on a 1-second timer via `expo-camera`'s `takePictureAsync({ shutterSound:
false, skipProcessing: true })` (P3), run inference, and log per-capture timing. Each has two
buttons to record whether the shutter was actually silent on your phone — check this first, before
trusting any of the timing numbers, per P3's own instruction.

Stop & summarize prints a block matching `docs/perception-research.md`'s §3 measurement checklist —
copy it straight back into that document (or paste it back to me) once you've run a session.

## Before you build

1. **Get a COCO SSD-MobileNet `.tflite` file** for the fast-tflite screen — e.g. `ssd_mobilenet_v1
   1.0 quant` from the TensorFlow model zoo / Kaggle Models' TensorFlow Lite section (search
   "ssd_mobilenet_v1 coco tflite"). Place it at `assets/ssd_mobilenet_v1.tflite`. This file is not
   included in this repo — the spike will fail to load the fast-tflite screen without it, but the
   ExecuTorch screen doesn't need it and can be tested on its own first.
2. `cd spike/perception-spike && npm install` (deliberately a plain `npm install`, not `pnpm`,
   since this directory sits outside the monorepo's workspace on purpose).
3. Run `npx expo install --check` once dependencies are in and fix any version mismatches it
   reports against your resolved Expo SDK — the versions pinned in `package.json` were chosen by
   reading each package's current npm listing during Stage R research, not verified by an actual
   install in this sandbox, so treat them as a starting point Expo's own tooling should correct.

## Building and running (P1 — EAS cloud dev build, approved)

No local Android Studio/SDK needed — this uses EAS's cloud build service:

```
npm install -g eas-cli   # one-time, if you don't have it
eas login                # needs a free Expo account
cd spike/perception-spike
eas build --profile development --platform android
```

That queues a cloud build and gives you a link; once it finishes (the build page shows progress),
download and install the resulting APK on your phone directly from that page. Then:

```
npx expo start --dev-client
```

and open the dev server from the installed app (same flow as loading `apps/mobile` through Expo
Go, except this is a custom native binary rather than the Expo Go app).

**EAS Free tier budget (checked 2026-09-28): 15 Android builds per month, resetting monthly.** A
build is only consumed when a *native* dependency changes (a new package, a version bump, an
`app.json`/plugin change) — plain JS/TS edits to the two screens don't need a new build, just a
Metro reload. Keep native-dependency changes batched to avoid burning through this quickly; I'll
flag it if a change I'm suggesting would cost a build.

## What to report back

1. Shutter-silence pass/fail for each screen (checked first).
2. The "Stop & summarize" text block for each screen, after a few minutes of pointing the phone at
   a mix of things Cue actually needs to detect (people, chairs, doorways, obstacles at various
   distances) — not just one static scene.
3. Whether the phone got noticeably warm, and roughly how much the battery dropped.
4. Whether the fast-tflite screen's decode step worked at all, crashed, or silently produced
   garbage (e.g. every score near 0 or 1, which usually means the input normalization is wrong for
   that specific model file).
