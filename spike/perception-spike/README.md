# Perception spike (throwaway — nothing here is merged into Cue)

Proves Stage R3 of `docs/perception-research.md`: real camera captures, through a real on-device
detector, producing real labels/confidences on a real phone, with real timing and battery numbers.
It is **not** part of the pnpm workspace and nothing in `apps/mobile` imports it. Delete the whole
directory once its findings are folded into the research doc.

**Status: typechecked against the real packages, never run on a device.** Whatever it measures on
your phone is the finding.

## What it does

One screen: live camera preview + a 1-second timer that calls `expo-camera`'s
`takePictureAsync({ shutterSound: false, skipProcessing: true })`, decodes the JPEG to pixels with
Skia, runs `react-native-executorch`'s SSDLite-MobileNetV3 (COCO) detector, and shows capture time,
decode+inference time, and the top detection. "Stop & summarize" prints a block you can paste
straight back (device, captures/sec, timings, battery drop, shutter result).

## Findings that changed the plan (found while preparing this build)

- ExecuTorch's current API (0.10.x) takes **raw pixel buffers**, not file URIs; the URI-taking hook
  only exists in a deprecated `/legacy` entrypoint. So the still-capture route needs a JPEG→pixels
  decode step (`src/decodeImage.ts`, Skia). That extra step is part of what this spike measures.
- ExecuTorch's *supported* path is camera **frames** (`detectObjectsWorklet`, Vision Camera). If
  the decode step is too slow, or the shutter can't be silenced, that route is the fallback — and it
  removes both problems at once.
- Requires **Android 13+**, New Architecture (default here), a development build (not Expo Go).
- The model downloads from Hugging Face on first launch → first run needs internet.
- `react-native-fast-tflite` was removed from this build: it has no documented still-image path, so
  it can't be compared fairly without Vision Camera. Re-add it after this path is proven.

## Build and run (EAS cloud build — P1)

```
cd spike/perception-spike
npm install
npx expo install --fix        # aligns Expo-managed package versions to the installed SDK
npm install -g eas-cli        # once
eas login                     # free Expo account
eas build --profile development --platform android
```

When the build finishes, open the link on your phone, install the APK, then:

```
npx expo start --dev-client
```

and open the project from the installed "Perception Spike" app.

**EAS Free tier: 15 Android builds/month.** Only native-dependency or config changes need a new
build; editing the screens' TS code only needs a Metro reload. Tell me if the first build fails
rather than retrying blindly — each retry costs one.

## What to do on the phone

1. Wait for "Model ready." (first launch downloads the model.)
2. Tap **Start**. Listen: is there any click/shutter sound on each capture? Tap **Silent** or
   **Heard a click**. This is the first go/no-go gate (P3).
3. Slowly sweep the phone over a chair, a person, a door, a table, a bottle — indoors, standing
   still, ideally with a sighted person. Watch the "top:" label and confidence.
4. After 3–5 minutes tap **Stop & summarize**, and send me: the summary block, whether the phone
   got warm, and roughly how much battery dropped.
5. Also tell me your phone model and Android version (Settings → About phone).
