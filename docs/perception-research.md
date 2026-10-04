# Cue — Real Camera Perception: Research (Stage R)

Status: **research only, nothing merged**. No perception code has been written into the app.
This document is R1/R2/R4/R5 of the perception-MVP brief. R3 (the on-device spike) is scoped
and its code is ready, but **not run** — this sandbox has no Android device, camera, emulator,
or SDK (the same hard constraint recorded in `docs/decisions.md` → "Sandbox limitation carried
into Phase 2"). Every number in this document that would require a device is marked
**NOT MEASURED** rather than guessed. Stage R ends with the P-decision list in §5 — I stop
there and wait for answers, per the brief.

Research dated **2026-09-28** (web searches run this session; package versions/maintenance
status current as of that date, cited inline).

---

## 0. What was read before writing this

- `docs/phase-2-report.md` — full read. Key carry-forwards: M2 (screen-off guiding) was
  explicitly deferred as "the single biggest product risk," with a written spike
  (`apps/mobile/README.md`) on what a real Android foreground service would need. M4's TTS/duck
  approximations and M13's `en-IN` voice were never device-verified. **No real device has ever
  run this app** — everything Phase 2 shipped is code-complete but device-unverified.
- `docs/decisions.md` — M1–M19 in full, plus the Phase 1 D-decisions referenced by them.
- `apps/mobile/src/services/contracts/simulated.ts` — the exact `DetectionEngine`,
  `CurrencyRecognizer`, `TextReader`, `GlassesDevice`, `RouteGuide` interfaces.
- `apps/mobile/src/services/simulated/*.ts` — every current implementation (`SimulatedDetectionEngine`,
  `SimulatedCurrencyRecognizer`, `SimulatedTextReader`, `SimulatedGlassesDevice`).
- `apps/mobile/src/services/container.ts` — the one composition root.
- `apps/mobile/src/speech/formatAlert.ts` (+ its golden test file, not read line-by-line but its
  existence and role confirmed) — the exact `DetectedAlert` → `FormattedAlert` shape and sentences.
- `apps/mobile/src/speech/SpeechController.ts` — the priority queue (emergency > danger > routine,
  `maxAgeMs` stale-drop, TalkBack-duck approximation).
- `apps/mobile/src/app/guiding.tsx` and `currency.tsx` — how detections/currency reads actually
  reach the screen and speech today.
- `apps/mobile/README.md`'s M2 foreground-service spike — reused rather than re-derived for §4.7.
- `apps/mobile/package.json` and `app.config.ts` — confirmed **`expo-dev-client` is already a
  dependency** (57.0.19) and the Expo plugin list (`expo-router`, `expo-font`, `expo-secure-store`,
  `expo-location`, `expo-splash-screen` — no camera/ML plugin yet). New Architecture is on by
  default at this SDK version (no toggle exists in the config type), matching the app.config.ts
  comment already in the file.
- Design bundle: not re-read in full for this document (Phase 2 already read `Cue Prototype.dc.html`
  end-to-end); the specific strings this document depends on (Guiding/Currency screen copy) came
  from the live screen source above, which was built copy-faithful to that bundle.

> *§0 records what was read when this document was written. `currency.tsx`,
> `SimulatedCurrencyRecognizer` and the `CurrencyRecognizer` contract listed above were removed
> afterwards by PS1 (see §4.5) and no longer exist.*

---

## 1. R1 — The actual budget, derived from the existing code

**Current simulated cadence.** `SimulatedDetectionEngine` emits one alert every
`GUIDING_ALERT_INTERVAL_MS = 2600ms` (`apps/mobile/src/copy/script.ts`) — six alerts over ~15.6
seconds, matching the design's own demo script exactly. This is a **design-set cadence**, not an
arbitrary engineering choice — it's the rate a screen-reader user was designed to receive spoken
guidance at. Real perception does not need to match this number, but it's the only existing
reference point for "how often does Cue currently speak."

**What latency would feel wrong.** No number for this exists anywhere in the design or Phase 2
work — it was never asked. Reasoning from the product's own stated purpose (a walking aid,
not a navigation app): a pedestrian at a normal walking pace (~1.2–1.4 m/s) covers about 1.2–1.4
meters per second. Cue's own obstacle alerts are speced at short distances (`DEMO_ALERTS`'
`obstacle` entry: 2 meters; `step-down`: 1 meter). At 1.3 m/s, 2 meters closes in **~1.5 seconds**.
An alert that takes longer than roughly half that budget to go from "camera sees it" to "user
hears the first word" is arriving too late to be actionable for a close obstacle, and an alert
that takes the full ~1.5s leaves no reaction time at all. **Working target: under 500ms
frame-capture-to-speech-start for anything inside ~3 meters, under 1s acceptable for anything
farther.** This is a reasoned target, not a measured requirement from a real usability study of
Cue's actual users — stated as such, not disguised as a spec.

**What `formatAlert` requires per detection.** Reading `formatAlert.ts` directly, `DetectedAlert`
needs, depending on `kind`:

| Field | Required for | Notes |
|---|---|---|
| `kind` | every alert | one of `path-clear \| obstacle \| crowded \| step-down \| turn-right \| arriving` — a closed, six-value enum |
| `distanceMeters` | `obstacle`, `step-down`, `turn-right` | an **integer meter count**, spoken as-is ("2 meters ahead") |
| `direction` | `obstacle`, `arriving` | `"left" \| "right"` only — no "ahead"/center value exists in the type today |
| `label` | `obstacle` | free text, spoken directly ("Chair detected 2 meters ahead") — **this is model output reaching the user's ear literally**, which the architecture rules (§2 of the brief) say must never happen; see §5, P8 |
| `landmark` | `crowded`, `turn-right` | free text ("bus stop", "bakery") — real perception has no way to name a landmark; see §4.3 |
| `heightCm` | `step-down` | a curb height in centimetres — no depth sensor gives this from a phone camera; see §4.1 |
| `approxDistanceMeters` | `path-clear` | how far the clear path extends — same distance problem as above |
| `steps` | `arriving` | a small integer, spoken as a word ("five steps ahead") |

Two structural findings follow directly from this table, both raised as decisions in §5 rather
than assumed:

1. **`label` is currently allowed to be arbitrary text that gets spoken verbatim.** The brief's
   own architecture rule ("Model class names never leak into the app or into spoken text") means
   real perception cannot pass a raw model label (`"person"`, `"chair"`, `"fire hydrant"`) into
   this field unchanged — a normalization/mapping table has to sit between the model's class name
   and whatever word Cue actually speaks, even though today's simulated data already puts a
   human-readable word there directly (since it was hand-authored to match the design's demo
   script, not produced by a classifier).
2. **`landmark` and `heightCm` have no real perception source at all.** No monocular camera model
   tells you "this crowd is near a bus stop" or "this step is 15cm tall." These two fields are
   answered honestly in §4 as things the MVP genuinely cannot produce — not approximated, not
   guessed at.

**Minimum useful class set for "obstacle ahead" to mean anything.** From the interface and the
existing alert vocabulary, an obstacle alert only needs to answer: *is something in my path, how
far, which side.* It does not need to know *what* the object is for the core safety function —
the "Chair" label in `DEMO_ALERTS` is flavor text from a scripted demo, not a functional
requirement. A generic detector's full COCO-90-style class list is far more than Cue needs; the
useful subset is "things a pedestrian walks into or trips on" — see the class-mapping table in
§4.3/§5 (P6).

**Accuracy/confidence bar.** No existing number to anchor to (Phase 1/2 never specified one —
there was no real model to threshold). Derived from the brief's own safety framing (§5 of the
brief: "a missed obstacle is a safety failure," but "constant false alarms make the user ignore
Cue, which is also a safety failure"): the threshold has to be picked empirically against real
footage, not asserted here. §5 (P9) proposes a starting point and an explicit tuning process
rather than a single number presented as final.

---

## 2. R2 — Survey of practical options

> **Status: P1–P10 approved 2026-09-28, with corrections on P2 and P3 — folded into this
> document below. See the "Decisions" changelog at the end of §5.**

Two independent axes need deciding: **how frames get from the camera into JS/native code**
(capture route), and **what runs inference on those frames** (model runtime). A third,
cross-cutting fact affects every option below and is stated once here rather than repeated:

> **Every native camera/ML library surveyed below requires a custom development build
> (`expo-dev-client`, or a full EAS/bare build) — none of them can run inside plain Expo Go.**
> This project already depends on `expo-dev-client` (`57.0.19`, confirmed in `package.json`),
> so the dependency is already present, but it has not yet been *used* — every screen this
> session tested ran in plain Expo Go. Building and installing a custom development build is a
> new, non-trivial step for whoever runs Stage S1 (needs either a local Android SDK + Android
> Studio, or an EAS account for a cloud build) and is called out explicitly as a prerequisite in
> §5 (P1) rather than assumed away.
>
> This is true independent of which route below is chosen, including the "still capture" route —
> `expo-camera`'s own photo capture works fine in Expo Go, but privacy (§4.8) and the brief's own
> "never send frames anywhere" rule mean inference has to run on-device, and every on-device
> inference library is a native module.

### 2.1 Capture route

| Route | What it gives you | Native complexity | Config plugin? | Works in current Expo Go? |
|---|---|---|---|---|
| **Frame processors** (`react-native-vision-camera`) | Every camera frame, on a native worklet thread, passed to a plugin via JSI with no bridge serialization per frame. Built for continuous, high-rate processing (QR scanning, live pose/object tracking). | High — native camera pipeline, frame-processor plugin authoring or an existing plugin, worklet runtime. | Yes (`react-native-vision-camera`'s own plugin) | No — needs a dev client |
| **Still capture** (`expo-camera`'s `takePictureAsync`, on a timer) | A JPEG/frame at whatever interval you poll — e.g. every 500ms–1s. Far simpler: no worklets, no frame-processor plugin API, just "take a photo, run inference on it, repeat." | Low — `expo-camera` is already an Expo SDK core module (config-plugin-free, works today) | No (already built-in to Expo SDK) | Camera capture: **yes**. Inference on the captured image: no (needs the same native ML module either route uses) |

**Recommendation direction (confirmed in §5, P1): still capture.** The brief explicitly asks to
take this seriously and says plainly it may be the simplest thing that works. Reasoning specific
to Cue, not generic: 
- Cue's own existing cadence (§1) is one alert every 2.6 seconds — nowhere near needing 15–30
  frames per second of continuous processing.
- The debouncing/cooldown logic the brief requires in Cue's own layer (§2 of the brief) means even
  a 30fps frame processor would immediately be throttled back down to a much lower alert rate — so
  most of Vision Camera's throughput would be thrown away downstream regardless.
- Still capture keeps the *camera* half of the pipeline inside code that already works (this
  session proved `expo-camera`-class Expo core modules run fine once the app itself boots, which
  took considerable effort this session — see the whole preceding conversation). Only the
  *inference* half needs the new native dependency and the new dev-client build, which is the
  smaller, more isolable risk.
- If the spike (§3) shows still-capture's effective rate (bounded by camera shutter lag + JPEg
  encode + inference time, likely 1–3 captures/second on a mid-range phone) is too slow for a
  specific alert class, Vision Camera's frame-processor route stays available as a documented
  fallback — nothing here forecloses it later.

### 2.2 Model runtime / detector

Researched 2026-09-28 (all searches this session; see inline citations):

| Option | What it gives you | Native complexity | Model | Size impact | License | Maintenance risk |
|---|---|---|---|---|---|---|
| ~~Google ML Kit Object Detection & Tracking~~ — **ruled out for detection** | **Correction from the user, confirmed against Google's own docs this session:[⁶] ML Kit's on-device Object Detection & Tracking API has no general-purpose class output of its own.** Without a bundled custom model, its only classification output is five coarse shopping/photo categories — Home Goods, Fashion Goods, Food, Plants, Places[⁶] — not "person," "chair," "pole," or anything the class-mapping table in §4.3/§5 (P6) needs. It can still *locate and track* a bounding box class-agnostically, but cannot tell Cue what's in it. This makes it unusable as the detector, full stop — kept in this table only to record why it was rejected after initially being proposed. **ML Kit Text Recognition v2 is unaffected by this correction** — it's a separate API and remains the OCR recommendation (row below). | — | — | — | — | — |
| **`react-native-executorch`'s `useObjectDetection` hook (SSDLite-MobileNetV3-Large, COCO-trained) — primary** | A real, ~80-class COCO label set (person, chair, bicycle, dog, etc.) — the general-purpose detection ML Kit cannot provide. Ready-made hook, pretrained model already wired in, no model sourcing needed.[³] | Medium — Expo config-plugin-based integration; needs a dev client regardless. | Bundled/pre-configured SSDLite-MobileNetV3-Large | Not yet measured — part of the spike. | **MIT**, confirmed via the package's own npm listing and a recent GitHub PR that specifically restored/credited the MIT license text and third-party component credits in the shipped package[⁷] — a good reminder to check the LICENSE file *inside the installed package*, not just the repo's stated license, at install time, exactly as the brief asks. | Actively developed by Software Mansion (reanimated/gesture-handler's maintainers) — well-resourced, shorter track record specifically for object detection than Vision Camera/fast-tflite. |
| **`react-native-fast-tflite` + a COCO SSD-MobileNet `.tflite` — alternate** | Same COCO-class coverage, bring-your-own model file, GPU delegate support, synchronous inference.[²] | Medium-high — model sourcing/conversion is on us, but well-trodden (TensorFlow's own model zoo ships ready COCO SSD-MobileNet-V2 `.tflite` files). | Bring-your-own `.tflite` (~4–7MB quantized) | Model ships in the app bundle — exact size reported by the spike. | MIT (mrousavy's repositories are consistently MIT-licensed — confirm the LICENSE file at install time per the brief's own instruction). | Actively maintained (v3.0.1 within the month of this search[²]). |
| **Google ML Kit Text Recognition v2 — OCR, unaffected by the correction above** | Pretrained, Google-maintained on-device OCR — no model sourcing/training needed. Supports Latin, Chinese, **Devanagari**, Japanese, Korean scripts.[¹] | Medium — Expo Modules API wrapper exists (e.g. `@react-native-ml-kit/text-recognition`), lower native-authoring burden than a raw frame-processor plugin, still needs a dev client. | Google's own bundled models (not something you train or quantize yourself) | ML Kit's on-device OCR model is downloaded/bundled via Google Play Services in most integration paths — adds to APK/app size less predictably than a bundled `.tflite` file; verify against the specific wrapper chosen. | Google's ML Kit terms (free, no attribution required for on-device use) — **not copyleft**, but it is Google's proprietary SDK, not open source. Confirm current Terms of Service before shipping. | Actively maintained by Google; the RN *wrapper* package is a third-party community project — checked by name above, current npm listing as of this session. |
| **`react-native-fast-tflite`** (mrousavy — same author as Vision Camera) + a chosen `.tflite` detector, e.g. an SSD-MobileNet or EfficientDet-Lite class model | Full control over the model (any `.tflite` file), GPU-accelerated inference (GPU delegate support), synchronous inference call returning boxes/classes/scores.[²] | Medium-high — you source or convert the `.tflite` model yourself (COCO-pretrained SSD-MobileNet models are freely available, e.g. from TensorFlow's own model zoo), wire up label→class mapping yourself. | Bring-your-own `.tflite` (a COCO SSD-MobileNet-V2 quantized model is roughly 4-7MB) | Model file ships inside the app bundle — a few MB, directly measurable before/after (§5, R3 spike will report exact numbers). | MIT (mrousavy's repositories are consistently MIT-licensed; confirm the LICENSE file at install time per the brief's own instruction not to assume). | Actively maintained (latest version 3.0.1 published within the last month of this search[²]); has a track record (Vision Camera itself is widely used) but is a smaller team than Google. |
| **`react-native-executorch`** (Software Mansion — the team behind `react-native-reanimated`/`gesture-handler`) | A ready-made `useObjectDetection` hook with a **pre-configured SSDLite-MobileNetV3-Large model constant already wired in** — meaningfully less DIY model-sourcing work than fast-tflite's bring-your-own-model approach.[³] Runs on Meta's ExecuTorch runtime (the modern successor to plain TFLite for PyTorch-origin models). | Medium — a config-plugin-based Expo integration exists per Software Mansion's own on-device-AI writeups; less native-authoring than a raw frame-processor plugin, more setup than a pure Expo Module. | Bundled/pre-configured model constant (SSDLite MobileNetV3-Large) | Not yet measured against this project — part of the spike. | Software Mansion's OSS projects are consistently MIT-licensed; ExecuTorch itself (the underlying Meta runtime) is BSD-style. Confirm both LICENSE files at install time. | Actively developed by a well-known, well-resourced RN tooling shop; younger project than fast-tflite/Vision Camera specifically for object detection, so has a shorter track record for this exact use case. |
| **TensorFlow.js (`@tensorflow/tfjs-react-native`)** | Pure-JS/WebGL inference via `expo-gl`, in principle avoiding a native module entirely. | Would have been the one option that *might* run inside plain Expo Go, which is why it was checked seriously. | Any TF.js-convertible model | Unclear/unverified for a modern SDK | Apache-2.0 | **Not recommended** — search results this session show a persistent, multi-year pattern of the package falling out of sync with current Expo SDKs, `bundleResourceIO` (local model loading) explicitly requiring the bare workflow rather than managed Expo, and continuing open compatibility issues as recently as this session's search.[⁴] Ruled out on maintenance-risk grounds, not performance. |

[¹] Google for Developers, "Text recognition v2: supported languages," ML Kit docs
(https://developers.google.com/ml-kit/vision/text-recognition/v2/languages), and "Text recognition
v2" overview (https://developers.google.com/ml-kit/vision/text-recognition/v2) — both accessed via
web search 2026-09-28.
[²] `react-native-fast-tflite` on npm (https://www.npmjs.com/package/react-native-fast-tflite) and
GitHub (https://github.com/mrousavy/react-native-fast-tflite) — accessed via web search 2026-09-28;
version 3.0.1 reported as the latest, published within the prior month at search time.
[³] React Native ExecuTorch docs, `useObjectDetection`
(https://docs.swmansion.com/react-native-executorch/docs/0.3.x/computer-vision/useObjectDetection) —
accessed via web search 2026-09-28.
[⁴] TensorFlow GitHub issues #6345, #7726, #8292 on `tfjs-react-native` (tensorflow/tfjs repository)
— accessed via web search 2026-09-28.
[⁶] Google for Developers, "Object detection and tracking" — ML Kit docs
(https://developers.google.com/ml-kit/vision/object-detection) — accessed via web search
2026-09-28, confirming the default (no-custom-model) classification categories are exactly Home
Goods, Fashion Goods, Food, Plants, Places.
[⁷] `software-mansion/react-native-executorch` PR #1437, "fix(license): restore the MIT
disclaimer, credit third-party components, ship the file"
(https://github.com/software-mansion/react-native-executorch/pull/1437) — accessed via web search
2026-09-28.

**What was checked and when:** all four rows above researched via live web search on 2026-09-28
(this session), not from training-data recall, per the brief's own instruction that this ecosystem
moves fast. Exact query strings and raw result summaries are preserved in this session's
transcript; the citations above link to the primary sources returned.

**Anything newer:** `expo-ai-kit` (npm) surfaced in this session's search as a newer (Expo SDK
54+-targeted) package bundling on-device AI capabilities (text generation, speech, image) behind
Expo config plugins — worth a closer look in a future phase for on-device LLM-adjacent features,
but its current feature set (as described in search results) centers on generative/speech tasks,
not object detection or OCR, so it doesn't directly compete with the rows above for this MVP.
Noted for completeness, not selected.

**Route recommendation, corrected per the user's 2026-09-28 review (confirmed in §5, P2): split
the two capabilities across different libraries rather than one vendor for both.** ML Kit Text
Recognition v2 for OCR (unaffected by the detection correction below). For detection,
**`react-native-executorch`'s `useObjectDetection` as primary, `react-native-fast-tflite` + a COCO
SSD-MobileNet as the alternate — the spike decides between them on measured latency and bundle
size, not on a preference stated here.** Google ML Kit's own Object Detection & Tracking API was
the original recommendation in this document; it is **withdrawn** after the user correctly pointed
out that its no-custom-model output is five coarse shopping categories (Home Goods, Fashion Goods,
Food, Plants, Places — confirmed against Google's own docs, [⁶] above), not the person/vehicle/
furniture-class labels the class-mapping table in §4.3/P6 depends on. Both COCO-class alternatives
require model-sourcing or a pre-wired model (respectively) that ML Kit's detection API cannot
offer at all, so this is a hard requirement, not a preference among comparable options.

---

## 3. R3 — Spike (code ready, execution pending your device)

**Honest status: not run.** This sandbox has no camera, no Android SDK, no emulator, no physical
device — the identical constraint recorded in `docs/decisions.md` for Phase 2's own build attempt.
I will not report a frame rate, latency, or battery number I did not measure, per the brief's own
explicit instruction (§7 of the brief). What follows is the exact, minimal spike ready to run,
and the exact numbers it will print — waiting on your Samsung phone to actually execute it, the
same collaborative pattern the rest of this session has used for anything requiring a real device.

**What the spike proves, nothing more:** a still-capture photo from `expo-camera`, run through
ML Kit's on-device Object Detection, with the result (label, confidence, box) and measured timing
printed on screen. It intentionally does not touch `formatAlert`, `SpeechController`, or any real
screen — it is throwaway code on its own branch, per the brief.

**What I need from you to run it, once you approve the P-decisions in §5:**
1. A custom development build (this is the one truly new piece of tooling this spike needs beyond
   everything already set up) — either `npx expo run:android` locally (needs Android Studio + the
   Android SDK on your machine, which is more setup than anything so far this session) or an EAS
   cloud development build (needs a free Expo account, no local Android SDK required). I'd
   recommend the EAS route given how much friction local Android tooling has already caused this
   session on Windows — worth discussing before starting Stage S regardless of the spike.
2. Ten minutes of holding the phone up (indoors is fine for the spike) while it prints numbers to
   the screen/logs.
3. You report back: device model + Android version (both already known — Samsung, and whatever
   `adb shell getprop ro.build.version.release` or Settings → About phone reports), the printed
   FPS/inference-time numbers, whether the phone got warm, and a rough sense of battery drop over
   the ten minutes.

**Spike measurement checklist** (what the throwaway branch will print, per the brief's §1 R3):
- Device model and Android version
- Capture resolution used
- Effective captures-per-second (bounded by shutter + encode + inference, not a fixed camera FPS)
- Per-capture inference time (ms), reported separately for the executorch and fast-tflite paths
- CPU vs. GPU delegate, if the runtime surfaces which one it picked
- Battery percentage before/after a 10-minute run
- Whether the device reports thermal throttling (Android's `PowerManager.getCurrentThermalStatus()`
  where available) or simply "did it feel hot to hold"
- **Shutter silence — pass/fail, checked first, before any timing numbers are collected.**
  `takePictureAsync` called with `{ shutterSound: false, skipProcessing: true }` (confirmed
  available in the `expo-camera` version already bundled with this project's Expo SDK — the
  underlying Expo PR that added `shutterSound` merged August 2024, well before this SDK's release).
  If the device still makes an audible click on every capture despite this option — some OEM
  camera HALs, Samsung's included, are known to enforce a shutter sound at the hardware/firmware
  level regardless of what the app requests — a capture every ~500ms–1s would be a constant
  audible click competing with Cue's own spoken output, which the user has flagged as something
  that would wreck the product's audio experience on its own. **If software can't silence it on the
  actual device, that finding alone overrides P3 and forces the Vision Camera frame-processor
  route** (which reads frames without ever triggering a physical/logical "picture taken" shutter
  event) — this is checked *first* in the spike, before spending time on any other measurement,
  since it can invalidate the whole still-capture branch of this research.

The throwaway spike app is scaffolded below (§3.1) — still capture, `useObjectDetection` as the
primary detector to measure first, with `react-native-fast-tflite` wired as a second screen for
the comparison, since both P1/P2/P3 are now confirmed.

### 3.1 Spike app — scaffolded, not run

Lives at `spike/perception-spike/` — a standalone Expo app, outside `apps/mobile`, not part of the
pnpm workspace's app graph, not imported by anything in `apps/mobile`. Nothing in `apps/mobile` is
touched by this. See that directory's own README for exact build/run steps (EAS dev build, per
P1) and what each screen measures.

**Correction found while preparing the first build (2026-10-01).** The spike was first written
against an outdated ExecuTorch API. Checked against the real `react-native-executorch@0.10.4`
package, three things changed the plan:

1. The current API takes **raw pixel buffers**, not file URIs (`useObjectDetector` /
   `detectObjects`); the URI-taking `useObjectDetection(...).forward(uri)` exists only in a
   deprecated `/legacy` entrypoint. The still-capture route therefore needs a JPEG→pixels decode
   step (done in the spike with Skia), and that cost is now part of what the spike measures.
2. ExecuTorch's *supported* path is camera **frames** (`detectObjectsWorklet` with Vision Camera).
   That route needs no decode and takes no "picture", so it also sidesteps the shutter-sound risk.
   It remains the fallback if the decode is too slow or the shutter cannot be silenced — P3 should
   be revisited with the measured numbers.
3. `react-native-fast-tflite` was dropped from the first build: it has no documented still-image
   path, so it cannot be compared fairly without Vision Camera. Re-add it after this path is proven.

Also confirmed: licence is MIT in the shipped package (LICENSE file read, 0.10.4); requires the New
Architecture, Android 13+ at runtime, a development build, and downloads the model on first launch.

### 3.2 First on-device results (2026-10-02) — Samsung Galaxy A35, Android 16

Still-capture route (`expo-camera` + Skia decode + ExecuTorch SSDLite-MobileNetV3), development
build, screen on. **Preliminary: 6 hand-picked objects, one frame each, top-1 label only — no
rates can be derived from this.**

| Check | Result |
|---|---|
| Shutter silent (`shutterSound:false`, `skipProcessing:true`) | **Pass** — silent on the A35 (P3's gate) |
| Capture time | ~310–320 ms |
| JPEG decode (Skia) | ~420–445 ms |
| Decode + detection | ~610–620 ms → detection itself ≈ 190 ms |
| Cycle | ~0.9 s → about 1 detection/second |
| Battery | 47% → 42% over ~3–5 min (≈1–1.7 %/min, screen on, dev build) |
| Thermal | not reported |

| Shown | Top-1 label | Conf. | Correct? |
|---|---|---|---|
| Bottle | dining table | 86% | no* |
| Person | person | 100% | yes |
| Chair | chair | 65% | yes |
| Bowl | bowl | 65% | yes |
| Chair | wine glass | 86% | no* |
| Door | refrigerator | 76% | no (COCO has no "door") |

\* The spike printed only the single highest-confidence label, so the correct class may have been
detected at a lower confidence, and the scene may genuinely have contained a table/glass. The spike
now prints the top 3.

**What this establishes, and what it does not**

1. **[Superseded by §3.6 — timings were wrong.]** Latency misses the §1 budget. ~0.9 s per cycle against a <500 ms target for objects inside
   ~3 m, before any speech time. Decode (~440 ms) costs more than detection (~190 ms), and capture
   adds ~310 ms. The live-frame route removes both; still-capture cannot reach the target as built.
2. **Confidence cannot be used to filter wrong labels.** Three wrong labels scored 76–86% while two
   correct ones scored 65%. This undermines P9's plan to tune a confidence threshold: any threshold
   high enough to drop "refrigerator" would also drop the correct chair and bowl.
3. **Out-of-vocabulary objects are forced into the nearest class.** The model only knows 80 COCO
   classes (no door, pole, wall, kerb, stairs), so a door becomes "refrigerator". This is expected,
   not a defect, but it means speaking the model's label verbatim would regularly tell the user
   something false.
4. **Only "person" was reliable** in this sample (100%).
5. **Battery:** about 1–1.7 % per minute extrapolates to roughly 1–1.5 hours of continuous use. The
   reading is coarse (1% steps, unmeasured duration) and inflated by screen-on and a dev build, so
   treat it as an order of magnitude, not a figure.

### 3.3 Round 2 (2026-10-02) — same device, spike now shows the top 3 detections

| Shown | Result | Note |
|---|---|---|
| Laptop | laptop 90% | correct |
| Washing machine | refrigerator 96% | not a COCO class → forced into the nearest one, at the highest confidence seen so far |
| Bed | bed 54% | correct, low confidence |
| Water bottle | dining table 80%, **bottle 69%** | the correct class *was* detected, ranked second (a table was likely also in view) |
| Person | person 100% | correct |
| Door | nothing detected | not a COCO class; silence |

Battery 41% → 35% over ~6–10 min (≈0.6–1 %/min). Combined with round 1 the range is ≈0.6–1.7 %/min,
i.e. roughly 1–2.5 hours of continuous screen-on use on a dev build; still a coarse figure.

**Reading across both rounds (9 in-vocabulary trials, 3 out-of-vocabulary):**
- The model names in-vocabulary objects correctly at top-1 in 6 of 9 trials; in the bottle case the
  right label was present but ranked below a plausible scene object. Too few trials for rates.
- All 3 out-of-vocabulary trials (door ×2, washing machine) were wrong: two confident wrong labels
  ("refrigerator" at 76% and 96%) and one silence. COCO's 80 classes exclude doors, walls, poles,
  kerbs and stairs, so **a class-based detector cannot be Cue's obstacle detector on its own** — it
  recognises some things, it does not sense obstacles. A generic "object ahead" line can only be
  produced for things the detector already sees. Covering walls/doors/poles needs a different kind
  of model (e.g. monocular depth / free-space estimation), which has not been researched.
- Silence must never be read as "clear" (P5): the door produced silence.

**Correction to §3.2 point 1.** I attributed the slow cycle to the still-capture route in general and
concluded the live-frame route was needed. That was premature: the spike never set a photo size, so
it captured and decoded the phone's **full-resolution** JPEG (decode ~440 ms) only to shrink it to
480 px. A small `pictureSize` should cut decode (and likely capture) time sharply, at no build cost.
The spike now captures at the smallest size ≥ 480 px and has a switch to compare against full size.
The live-frame (Vision Camera) route should be decided only after that measurement.

### 3.4 Round 3 (2026-10-02) — 16 more trials; cumulative picture

Round 3 (small photo size, top-3 readout). Timings were **not reported**, so the decode/capture
question from §3.3 is still open. Battery 34% → 31% (duration not stated).

| Shown | Top-1 | Verdict |
|---|---|---|
| Bottle | chair 95% (vase 72%; bottle not in top 3) | wrong, in-vocabulary |
| Bottle near the screen | bottle 95% | correct |
| Laptop / sink / chair / oven / refrigerator / suitcase / books | laptop 97, sink 97, chair 88, oven 54, refrigerator 98, suitcase 81, books 76 | correct |
| Bed | bed 60% / dining table 51% (second try) | 1 correct, 1 wrong |
| TV | microwave | wrong, in-vocabulary |
| Washing machine | refrigerator 68% | wrong, out-of-vocabulary |
| Door | nothing / suitcase 74% | out-of-vocabulary |
| Fan | clock 51% | wrong, out-of-vocabulary |

**Cumulative over rounds 1–3 (28 hand-picked trials, one phone, one tester, top-1 only):**

| | Trials | Top-1 correct | Notes |
|---|---|---|---|
| In COCO's 80 classes | 21 | 15 | wrong ones were a bottle→chair at 95%, TV→microwave, bed→dining table, chair→wine glass, bottle→dining table ×2 |
| Not in COCO (door ×4, washing machine ×2, fan) | 7 | 0 | 5 confident wrong labels (up to 96%), 2 silences |

**All results in §3.2–§3.4 were measured on sideways images (see §3.6) — the accuracy findings below must be re-measured.**

Small, non-random sample — these are counts, not accuracy rates. What the pattern does support:

1. **Out-of-vocabulary objects are always wrong or silent**, and the wrong labels are confident.
2. **Confidence is not a usable filter.** Wrong labels scored up to 96%; correct ones as low as 54%.
   No threshold separates them.
3. **Position/background changes the answer** for the same object (bottle: bottle 95% in one spot,
   chair 95% in another).
4. **Only "person" has been reliable** (every trial correct at ~100%).
5. **Object detection is not obstacle detection.** Doors, walls, poles, kerbs and stairs are not in
   the model's vocabulary. ExecuTorch 0.10.4's catalogue has no depth-estimation or scene-
   segmentation model (its only segmentation model is for selfies), so seeing unclassified
   obstacles would need a custom exported model — an unresearched, separate workstream.

### 3.5 Product-owner direction (2026-10-02) and the model options it opens

**Decisions recorded.**
- Spoken names should be the real object names ("chair", "bottle"), not a generic "object ahead".
  This **supersedes** the earlier recommendation (name only "person") — but it is only acceptable if
  accuracy improves, which is why the model is being re-examined. A wrong confident name ("chair"
  for a bottle) is worse than a generic line, so the naming policy must be revisited with the
  measured accuracy of whichever model is chosen.
- Reported timing for the still-capture route: **1–2 s per shutter** (this build, small photo size).
  That misses the §1 budget regardless of model; the live-frame route is now the likely direction,
  pending the diagnostic readout (capture / decode / detect shown separately).

**Can the existing detector be improved, or should another model be used?** Both, in this order:

| Lever | Expected effect | Cost / risk |
|---|---|---|
| Stronger COCO model, same library | SSDLite320-MobileNetV3 scores **21.3** COCO mAP; **RF-DETR Nano 48.4** (Apache-2.0); YOLO26n 40.9 / YOLO26s 48.6 (**AGPL-3.0**). Roughly 2× the benchmark accuracy for RF-DETR Nano. | Already in ExecuTorch 0.10.4's catalogue — a one-line change, no new build. Benchmark ≠ phone: on-device latency and real accuracy must be measured (a DINOv2 transformer may be slow on a mid-range CPU). |
| Multi-frame voting | Suppresses one-off wrong labels (bottle→chair 95% in a single frame) | Adds latency; needs a faster capture path first |
| Check orientation / input | Sideways or mis-scaled input silently hurts any model | Spike now shows the exact pixels the model receives, plus photo size and EXIF orientation |
| A model with a larger or custom vocabulary | The only way to name door, washing machine, fan, stairs, pole, kerb | Real workstream: fine-tune on labelled images of Cue's target classes (RF-DETR is fine-tunable under Apache-2.0) and export to ExecuTorch; or evaluate a larger-vocabulary pretrained detector. Not researched in depth yet. |

**Licence flag (brief §R2).** Ultralytics YOLO26 is **AGPL-3.0**: shipping it in a closed-source
commercial app requires open-sourcing the whole app or buying an Ultralytics enterprise licence.
It is included in the spike **for comparison only**. RF-DETR Nano–Large are Apache-2.0.
Sources: Ultralytics licence page and Roboflow RF-DETR announcement (searched 2026-10-02);
torchvision model docs for the SSDLite figure.

**Spike now supports:** switching between SSDLite / RF-DETR Nano / YOLO26 nano / YOLO26 small on the
same live scene, a uniform 0.25 confidence threshold across models (their defaults differ), a
thumbnail of the decoded image, photo size and EXIF orientation, and capture / decode / detect times
reported separately.

### 3.6 Corrections from the model-input thumbnail (2026-10-02)

Two phone screenshots of the new readout (SSDLite, small photo size) exposed two errors in my
earlier analysis.

**1. The model was receiving sideways images.** The thumbnail of the exact pixels given to the model
shows the keyboard rotated 90° counter-clockwise relative to the live preview. The photo is 320×240
(landscape), `EXIF orientation 1` (= "no rotation needed"), because `skipProcessing: true` returns the
sensor's native frame and nothing turns it upright. **Every accuracy result in §3.2–§3.4 was therefore
measured on sideways input**, which plausibly explains some of the odd wrong labels and makes
the model comparison in §3.5 premature. Fix added to the spike (rotate 90° clockwise before
inference, switchable on/off for an A/B comparison). Accuracy must be re-measured upright.

**2. The "1–2 s per shutter" was the spike's own 1-second timer, not the work.** Measured per
capture with the small photo size (two readouts):

| | Capture | Decode | Detect (SSDLite) | Total |
|---|---|---|---|---|
| Readout 1 | 297 ms | 8 ms | 106 ms | ~411 ms |
| Readout 2 | 287 ms | 16 ms | 184 ms | ~487 ms |

- Decode fell from ~440 ms to 8–16 ms once the photo was requested at 320×240 — confirming the
  full-resolution-JPEG explanation in §3.3.
- A still-capture cycle is therefore ~0.4–0.5 s for the SSDLite model, i.e. about at the §1 budget
  (<0.5 s to speech start excluding speech time), not 0.9–2 s. The spike's `setInterval(1000)` caps it
  at one detection per second; running back-to-back would allow ~2 per second.
- This **reverses the §3.2/§3.3 conclusion** that the live-frame (Vision Camera) route was needed on
  latency grounds. It may still be worth it (capture is ~290 ms of the ~410), but it is no longer
  forced by latency. Heavier models (RF-DETR, YOLO26) will add to the detect time — to be measured.

**Also fixed:** the spike's panels were drawn under the Android status and navigation bars (React
Native's `SafeAreaView` is iOS-only and Android 16 draws edge-to-edge); Start/Stop are now pinned.

### 3.7 Why accuracy felt low — causes found in the spike itself (2026-10-02)

The product owner tested three models and judged the accuracy too low. Before blaming the models,
three defects in the spike's own input were found:

1. **Sideways input** (§3.6) — fixed with a switchable rotation.
2. **A 320×240 photo.** The model-input thumbnail and readout showed `photo 320x240`. expo-camera's
   Android source (`buildResolutionSelector`) applies the requested size with
   `FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER`; the spike's picker chose a 16:9 size, which a 4:3
   camera list then rounded *down* to 320×240. (Inference from the source, not yet confirmed on the
   device.) COCO images average ~640×480, so this halves the detail the models were trained on, and
   it upscales for the 384/512 px models. The spike now picks the camera's own 4:3 size nearest a
   target, offers 320×240 / 640×480 / 1280×960 / full, defaults to 640×480, and prints what the
   camera actually returned.
3. **Mixed settings in one session.** Models, rotation and photo size changed between readings, so
   results could not be compared. Each recorded trial now stores the model, rotation, requested and
   actual size, and the per-model summary groups by those settings.

Also noted from expo-camera's source: with `exif: true` the bitmap is *not* rotated even when
`skipProcessing` is false, so rotating in the spike (rather than relying on the camera) is correct.

**Report button.** The spike now has a "Record" step (type or tap what is being pointed at; the last
5 frames' top-3 labels, confidences, shutter/decode/detect times are stored) and a "Share report"
button that produces one plain-text report across all models and settings, with frame-level
top-1/top-3 match rates and timings per setup. The text-matching logic was unit-tested off-device.

### 3.8 First report from the Record/Share feature (2026-10-02) — and a regression it exposed

SSDLite only, "rotate ON", requested 640×480, 8 objects × 5 frames:

- **Frame-level top-1 2/40 (5%)** — far worse than the sideways 320×240 runs (laptop 97%, sink 97%,
  refrigerator 98%). Half the objects (door ×3, fan) are outside COCO and can never match; of the
  in-vocabulary ones, person 2/5, chair 0/5, sink 0/5, laptop 0/5 (laptop → "tv").
- **Timing at 640×480:** shutter ~350 ms, decode ~35 ms, detect ~136 ms → **~0.52 s per capture**.
- **Photo size confirmed:** the phone's own list includes 640×480 and the camera returned exactly
  640×480 — which also confirms the §3.7 explanation for the earlier 320×240 (the old picker chose
  640×360, a 16:9 size, which CameraX rounded down in a 4:3 list).

**Regression, caused by the spike, not the model:** with rotation on, a landscape 640×480 photo
should reach the model as 360×480, but the report says **480×360**. That is only possible if the
decoded pixels were *already portrait* (upright) and the spike then rotated them sideways — because
it decided to rotate from the size the camera *reported* (EXIF tags, 640×480), not from the pixels
Skia actually decoded. On this phone the two disagree. Fix: the rotation decision now uses the
decoded size ("auto": landscape → 90° clockwise, portrait → none), with manual 0/90/180/270 so the
tester can make the thumbnail upright by eye. The report now records camera-reported size, EXIF
orientation, decoded size, applied rotation and model input size per trial. The 90/180/270
transforms were checked numerically off-device. **This 5% result should be discarded.**

### 3.9 First valid run: SSDLite, upright, 640×480 (2026-10-02)

Geometry is now right: the camera reports 640×480 with **EXIF orientation 6**, Skia applies the EXIF
tag when decoding (decoded 480×640, portrait), "auto" rotation correctly adds nothing, and the model
receives an upright 360×480 image. (At the old 320×240 size the camera reported EXIF 1 with landscape
pixels, which is why those runs were sideways — the camera's behaviour differs by photo size; "auto"
now handles both cases because it decides from the decoded pixels.)

SSDLite, 10 objects × 5 frames (door excluded below as out-of-vocabulary):

| | In-vocabulary frames | Top-1 right | Right label in top 3 |
|---|---|---|---|
| SSDLite, upright, 640×480 | 45 | 14 (31%) | 25 (56%) |

Per object: laptop 5/5 (97%); person top-1 2/5, top-3 4/5 (97% when found); sink 2/5, top-3 3/5;
chair ×3 runs 2/5, 0/5 (top-3 5/5), 2/5; bed 1/5; bottle ×2 0/5 (top-3 2/5 and 0/5).
Timing: shutter ~305 ms, decode ~29 ms, detect ~110 ms → **~0.45 s per capture**.

**The misses are mostly other real objects in the same picture, not hallucinations:** bottle →
"dining table 95%" (bottle 63% third), bottle → "refrigerator 100%", chair → "vase 63%" (chair 41%
second). The report's top-1 metric asks "is the most confident label what I was pointing at?", which
is the wrong question in a cluttered scene — and the wrong rule for Cue, which should announce what
is in the middle of the frame (the walking path). The spike now computes a **centre object** (the
smallest detected box covering the frame centre, else the nearest box within ~20% of the frame, with
left/ahead/right from its horizontal third), draws all boxes on the thumbnail (red/yellow/blue for
ranks 1–3, thick green for the centre object), and reports a centre-object match rate. Logic
unit-tested off-device. RF-DETR Nano has not been run yet on upright input.

### 3.10 SSDLite ruled out (2026-10-02)

Second clean SSDLite run (upright, 640×480, centre-object metric on). In-vocabulary objects only
(door and fan excluded): top-1 right 4/32 frames, right label in top 3 8/32, centre object right
4/32; misses such as chair → vase/bench/bottle, table → sink/bed, sink → tv. Timing ~0.43 s.

Combined with §3.9: **top-1 right 18/77 frames (23%), right label in top 3 33/77 (43%)**. That is
consistent with SSDLite's low benchmark score (21.3 COCO mAP) and is not good enough to speak object
names. **SSDLite is ruled out as Cue's detector.** RF-DETR Nano (48.4 mAP, Apache-2.0) is now the
spike's default and the next measurement; YOLO26 remains comparison-only (AGPL-3.0).

Third clean SSDLite run (all objects COCO classes; 11 objects, 52 frames): top-1 19/52 (37%), right
label in top 3 25/52 (48%), centre object 20/52 (38%); strong on laptop (100%), cell phone (98%),
sink (76%); confusions within similar categories (oven → microwave 91%, refrigerator → suitcase).
**SSDLite across three clean runs: top-1 37/129 frames (29%), top 3 58/129 (45%).** Verdict unchanged.
The tester's spike was still running a pre-`d9158c2` `App.tsx` (old model label), which remounts the
camera on model switch — the likely cause of the black preview seen on RF-DETR.

### 3.11 RF-DETR Nano measured (2026-10-02) — and an open-vocabulary option

First valid RF-DETR Nano run (upright, 640×480; 13 objects, 62 frames; report truncated after #9):

| | SSDLite (3 runs, 129 frames) | RF-DETR Nano (62 frames) |
|---|---|---|
| Top-1 right | 29% | 27% |
| Right label in top 3 | 45% | 48% |
| Detect time | ~110 ms | **~760 ms** |
| Total per capture | ~0.44 s | **~1.08 s** |

Per object, RF-DETR was clearly better on some things (bottle 87% top-1, where SSDLite rarely found
bottles; laptop 5/5; person 4/5; suitcase 94% when found), and it tends to find *more* objects in
the scene (refrigerator 91% *and* microwave 90%), which the top-1 metric then counts as a miss. On
this informal, non-identical object mix it is **not clearly more accurate overall and is ~7× slower**.
The roughly 2× benchmark gain (21.3 → 48.4 COCO mAP) did not show up as a 2× gain here.

Also learned: the centre-object rule ("smallest box covering the centre") was worse than top-1 for
RF-DETR (16%) because large targets (refrigerator, microwave) lose to small objects in front of
them. The rule needs revising (e.g. highest confidence among boxes covering the centre).

**Conclusion so far:** generic 80-class COCO detectors on a phone camera give roughly one-in-two
"right object somewhere in the top 3" and cannot name doors, fans or washing machines at all. That
does not meet the product owner's goal of reliably naming objects.

**Open-vocabulary option found in the same library:** ExecuTorch 0.10.4 ships Liquid AI's
**LFM2.5-VL** vision-language models (450M and 1.6B parameters, 8-bit/4-bit quantised for XNNPACK).
A VLM answers "what is the main object in the centre?" in free text, so it is not limited to 80
classes, and the photo still never leaves the phone. Expected cost: seconds per answer (one-shot,
not continuous), large download, high memory. Licence: LFM Open License — free commercial use below
US$10M annual revenue, paid licence above. The spike now has a one-shot VLM screen; whether the
already-installed development build includes the native LLM runner is unverified (errors will show
on screen). Not researched: accuracy, latency and memory on the A35 — the next measurement.


### 3.12 Product-owner decision (2026-10-02): RF-DETR Nano goes into the app

Having seen the numbers above, the product owner chose RF-DETR Nano and asked for it to be
integrated into the main app. It is now used on the Guiding screen. Decision **PS2** in
`docs/decisions.md` records what is real and what is not, the class table, the alert rules and the
build changes. The VLM screen remains in the spike, unmeasured, as a possible later step for
objects COCO cannot name (door, fan, washing machine).

---

## 4. R4 — The hard questions

### 4.1 Distance

A single phone camera cannot measure distance — no stereo pair, no lidar on a typical mid-range
Android device (Cue's actual target hardware profile is unknown, but "the only hardware available
is the Android phone" in the brief implies no assumption of a depth-capable flagship).

Two real options, both researched, neither invented here:
- **Bounding-box-size estimation**, using an assumed real-world height for the detected class
  (a "person" class assumed ~1.7m tall, etc.) and the camera's field of view, gives a rough
  distance via similar-triangles geometry. This is a genuinely standard monocular-distance
  technique, but its error is large and grows with the *variance* of the assumed real-world size
  — a "chair" can be 0.4m or 1.2m tall depending on type, so "chair" as a distance-estimation class
  is far less reliable than "person" or "door," which have much tighter real-world size ranges.
- **Platform depth APIs** (e.g. Android's Camera2 depth APIs, ARCore's depth API on supported
  devices) exist but are hardware- and device-dependent, not guaranteed present on Cue's actual
  target phones, and were not evaluated further this session since the brief's own framing ("the
  only hardware available is the Android phone," no assumption of a specific flagship model) makes
  a depth-API dependency risky to build the MVP around.

**Recommendation (§5, P7):** bounding-box-size estimation for classes with a tight real-world size
range, qualitative proximity language ("very close" / "close" / "ahead") for everything else,
**and change the spoken copy** for real-perception mode rather than force a number the estimate
can't support. This is flagged as a design-copy change requiring approval (§5, P7), not something
silently substituted — the design's "2.0 m ahead" phrasing was written for a hand-scripted demo,
not a real estimate, and presenting a fabricated-looking precise number ("2 meters") when the
underlying estimate might be off by ±50% or more would misrepresent the system's actual
capability to a user who cannot independently verify it — the exact failure mode §5 of the brief
warns against ("never invent a distance the estimate cannot support").

**How wrong can it be:** without the spike's real numbers against real Cue-relevant objects, an
honest estimate is not yet possible to give — the standard literature range for single-frame
bounding-box distance estimation against assumed object sizes is commonly cited as ±20–40% for
well-behaved classes (people, vehicles) and considerably worse for classes with high real-world
size variance. This will be measured, not asserted, once the spike runs against real objects.

### 4.2 Direction

Left/ahead/right from the horizontal position of the bounding box center relative to frame width
is straightforward and reliable — a simple thresholding of the box's center-x against the frame's
width (e.g. left third / center third / right third). **Confirmed it maps directly onto the
existing `DetectedAlert.direction` field** — except that field is currently typed `"left" |
"right"` only, with no center/ahead value. An obstacle detected dead-center in frame has nowhere
to go in the current type. This is a real interface gap, raised as a decision (§5, P4) rather than
silently worked around (e.g. by defaulting center-frame objects to an arbitrary side, which would
misinform the user about which way to step).

### 4.3 Which classes matter, and which tone

A generic detector (COCO-trained models, and ML Kit's own Object Detection categories) knows
dozens to hundreds of classes, most irrelevant to "is something in my walking path." Proposed
mapping (§5, P6), reasoned from what a pedestrian actually needs warned about, not from what the
model happens to offer:

| Model category (illustrative — exact label set depends on P2's final model) | Cue alert kind | Tone |
|---|---|---|
| person, group-of-people (if the model distinguishes) | `crowded` if multiple/dense, otherwise treated as a normal `obstacle` | warning (crowded) / danger (single close obstacle) |
| vehicle (car, bicycle, motorcycle) | `obstacle` | danger |
| furniture-class objects the model can name (chair, bench) if confidence and size are consistent enough to be useful | `obstacle` | danger |
| static structural obstacles (pole, fire hydrant, similar fixed-position classes) | `obstacle` | danger |
| everything else the model detects but that isn't a walking hazard (this is most of a generic detector's class list — food, kitchenware, animals unless deliberately included, electronics, etc.) | **no Cue alert at all** | — |

`crowded`, `step-down`, `turn-right`, `path-clear`, and `arriving` **cannot be produced by a
generic object detector at all** — `crowded` needs a density/count judgment the model doesn't make
for you, `step-down` needs a curb/elevation-change signal no 2D object detector provides, `turn-right`
is a routing instruction with no vision basis whatsoever (it belongs to `RouteGuide`, a separate,
already-simulated-only concern), and `path-clear`/`arriving` are compound state, not a single
detection. **This is not a gap to silently paper over**: Stage S2's honest scope is "produces
`obstacle` alerts from real detections," full stop. `crowded` is reachable only as a coarse proxy
(multiple `person` detections above a density threshold in one frame — an approximation, stated as
one) and `step-down`/`turn-right`/`path-clear`/`arriving` stay simulated-only until a future phase
adds whatever actually produces them (a depth signal for `step-down`, real routing data for
`turn-right`/`arriving`). Recorded as a decision (§5, P5) since it directly shapes what "real
perception" can honestly claim to do at MVP.

### 4.4 Text reading — scripts and framing

ML Kit's Text Recognition v2 (the OCR component of the recommended route, §2.2) supports five
scripts: Latin, Chinese, Devanagari, Japanese, Korean.[¹] For Cue's stated India-based user base
(`Asia/Kolkata` metrics timezone, per D12), this means **Hindi, Marathi, and Sanskrit (Devanagari
script) and English (Latin script) are covered; Tamil, Telugu, Kannada, Malayalam, Bengali,
Gujarati, Punjabi, Odia, and other major Indian-language scripts are not.** This is a real,
product-relevant limitation that changes who the MVP actually serves in a multilingual country,
and is stated here plainly rather than glossed over — a Tamil sign photographed by the app will
either return nothing or garbled Latin-model output, not a graceful "I can read Tamil" experience.

**Does Telugu specifically appear anywhere in Cue's actual, decided use case?** Checked directly
against the product's own written decisions rather than assumed: no document in `docs/` names
Telugu, Tamil, or Kannada as a requirement — there is no per-language or per-script requirement
anywhere in the project. What *is* decided (D12, `docs/decisions.md`) is a general **India-based
user base**, evidenced by `Asia/Kolkata` as the fixed metrics timezone and `en-IN` as the
preferred TTS voice (M13, `SpeechController.ts`) — a geography, not a language list. Telugu,
Tamil, and Kannada speakers are part of "India-based" under that decided scope exactly as much as
Hindi/Marathi speakers are; Text Recognition v2 serves the latter group and not the former three.
**This is a real, honest gap between the product's own stated target and this OCR engine's actual
coverage — not a Cue-specific requirement being missed, but a general India-wide product decision
running into a genuine capability boundary.** Recorded as a known limitation to carry into the
report/README (Stage S's documentation obligation), not something to solve by picking a different
OCR engine — no on-device (no-network) engine researched this session covers the Dravidian
scripts (Tamil/Telugu/Kannada/Malayalam) at all; this would need to be revisited as a distinct,
later scope decision if it turns out to matter to actual users, not folded into this MVP.

**Framing question** ("how is a photo of text framed by someone who cannot see"): the existing
simulated `TextReader.readAimedText()` and the design's "aim" setup screen imply the *existing*
product answer is already "point the phone, the app tells you what it found" rather than
requiring precise visual framing by the user — real OCR doesn't change that expectation, but it
does mean the failure mode of "pointed at nothing useful" becomes real and frequent (a blind user
aiming a phone at a sign has no way to confirm framing before capture, unlike a sighted user
reviewing a preview). **What the app must say when it finds nothing:** a plain, honest line
distinct from a real result — never silence, never a fabricated guess. This is new copy requiring
approval (§5, design gap, tracked alongside P3).

### 4.5 Currency

No general object detector recognizes Indian banknotes as a category — this needs a
purpose-built classifier. Research this session found multiple academic/hobbyist projects
building exactly this (custom CNNs trained on hand-collected datasets of 3,720–10,000 images
across denominations, plus a separate published dataset specifically covering **damaged/worn
banknotes** — 5,125 images across the ₹10/₹20/₹50/₹100 denominations[⁵]) — confirming this is a
real, well-trodden but non-trivial data-collection-and-training effort, not something achievable
by wiring up an existing library. No production-grade, freely licensable, pretrained Indian-
currency classifier was found in this session's research that could simply be dropped in.

**Honest estimate of what it takes:** a labelled dataset covering all denominations in circulation,
in worn/folded/poor-light conditions (not just crisp studio photos — the exact condition generic
training data would never include and that real Indian banknotes very often are in), model
training/validation, and a confidence-threshold tuning pass against real misclassification cases —
realistically its own multi-week workstream with its own data-collection phase, not a task that
fits inside a perception MVP built on one Android phone.

**Recommendation (§5, P10, approved): remove currency recognition from the product entirely.**
Not defer it, not keep the simulated reader, not hide it behind a flag. The reasoning, which is now
also recorded as decision **PS1** in `docs/decisions.md`:

1. No general detector recognises Indian banknotes (above), so there is nothing to wire up.
2. A real classifier is a separate dataset-and-training workstream, not an MVP task.
3. **A confidently wrong denomination costs the user money**, and a blind or low-vision user cannot
   cross-check a note by sight. The existing simulated recogniser returns a *random* note; leaving
   it in the product beside real perception would put a fake, confidently spoken answer next to real
   ones, and labelling it "simulated" in a developer view does nothing for the person holding the
   phone. Removing it is safer than labelling it.

The feature surface was deleted in one commit (*"Remove currency recognition from the MVP (PS1)"*)
so it can be reverted whole if a real classifier is ever built. This supersedes this document's
earlier recommendation that the simulated `CurrencyRecognizer` "stays exactly as-is".

[⁵] "A comprehensive dataset of damaged banknotes in Indian currency (Rupees) for analysis and
classification," NCBI/PMC (https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10618687/) — accessed via
web search 2026-09-28.

### 4.6 Where is the phone

With no Cue glasses, the camera is the phone's own, and it only sees what it's pointed at — in a
pocket, it sees fabric or nothing. The brief asks what the product should expect of the user and
what the app should do when the view is obstructed.

**What to expect of the user:** the app cannot assume the phone is worn in any particular way —
Cue has no lanyard or chest-mount hardware of its own (that's exactly what "the Cue glasses" would
eventually be, per M1's framing). The honest MVP expectation is: **the phone is held, roughly
chest-height, facing forward** — the same posture a sighted person uses when using a phone
camera for a task, which is the only posture this MVP can assume without inventing hardware. This
is a real, material usability constraint worth stating plainly to the product owner: a held phone
occupies a hand a cane user may need, which is a genuine tension with the product's own premise —
not something this research document can resolve, only surface.

**What the app should do when the view is clearly obstructed or pointed at the ground:** a
generic detector or OCR call against a mostly-uniform, close-up, out-of-focus frame (fabric, palm,
ground) will either return nothing or noisy garbage. The system must recognize "I'm not seeing
anything useful" as its own explicit state and say so, distinct from "the path is clear" — an
important safety distinction the brief itself calls out ("silence must never look like 'no
obstacles'"). A concrete, checkable signal for this state: **sustained low detection confidence
across all classes for several consecutive captures, or extreme close-focus/blur metrics EXIF-
adjacent to the capture** — the exact thresholds are a Stage S2 tuning question, not something to
invent a number for here.

### 4.7 Screen off

M2 (Phase 2, deferred) already investigated this for the *simulated* guiding loop and concluded a
real Android foreground service is required and is real native-code work needing a real device to
verify (`apps/mobile/README.md`, reused rather than re-derived here). Real perception makes this
strictly harder, not just "still needed": a foreground service running camera capture + ML
inference continuously is a materially heavier, more battery/thermal-sensitive workload than the
simulated loop's pure timer-and-canned-data approach M2 was written against, and Android's own
platform restrictions on background camera access are stricter than its restrictions on background
timers — a backgrounded app cannot access the camera at all without a properly-declared foreground
service of the right `foregroundServiceType` (Android 14+/API 34 requires this explicitly per M2's
own research). **What running perception with the screen off actually requires, concretely:** the
same three options M2 already evaluated (a hand-authored native foreground-service config plugin;
a maintained community foreground-service module; ruling out `expo-task-manager` as the wrong tool
for continuous work) — now specifically needing a `camera`-compatible `foregroundServiceType`
declaration and the associated persistent notification Android mandates for any foreground service.
**What the app must tell the user until that exists:** the same honest boundary Phase 2 already
ships — guiding (real or simulated) stops the moment the app leaves the foreground, with a clear
spoken line saying so (`mainCopy.guidingBackgrounded`, already implemented) — real perception does
not change this boundary or make it less true; if anything it makes the "screen-off guiding" gap
more consequential to eventually close, since it's now blocking a real capability rather than a
simulated one.

### 4.8 Privacy

Confirmed for the recommended route (§2, ML Kit via a community Expo-Modules wrapper, still-
capture via `expo-camera`): ML Kit's on-device Object Detection and Text Recognition APIs run
entirely on-device with no network call, per Google's own documentation found in this session's
research (§2.2, OCR row). `expo-camera`'s `takePictureAsync` writes to a temporary/cache location
the app controls, not shared storage, unless code explicitly saves it elsewhere. **Two concrete
implementation obligations follow, to be honored in Stage S1/S2, not just stated here:** (1) never
call `MediaLibrary.saveToLibraryAsync` or any equivalent "save to gallery/shared storage" API on a
captured frame, and (2) never construct a network request carrying frame bytes or OCR text output
— both are things the architecture must actively avoid doing, not things that happen to not exist
in the libraries chosen. This should be a concrete, testable assertion in Stage S1's own test
suite (§6 of the brief: "Do not send frames, images, or OCR text to any server" — verifiable by
asserting no network-request-issuing code path exists in the capture/inference modules).

---

## 5. R5 — Decisions (P1–P10) — **approved 2026-09-28, two corrected**

*(Update 2026-10-02: RF-DETR Nano is now integrated into the Guiding screen — decision **PS2** in `docs/decisions.md`. The note below was true when this section was written.)* **Nothing perception-related is implemented in `apps/mobile` yet.** P2 and P3 carry corrections
from the user's review, folded into §2/§3 above; every other decision is approved as originally
proposed. Recorded here as the final, current state of each decision — not the original proposal.

**P1 — Approved: EAS cloud dev build, not local Android SDK.** Confirmed via research: the EAS
Free tier allows **15 Android builds per month** (resets monthly), separate from a 15/month iOS
allotment Cue doesn't need.[⁸] Each spike iteration (a code change that needs a new native module
compiled in) consumes one build; pure JS/TS changes to already-built spike code do not. **I will
track builds against this budget and flag it to you before it's at risk of running out**, but
since I have no direct visibility into your EAS dashboard's actual usage count, I'll need you to
periodically confirm what the dashboard shows (Expo account → Builds) so the count I'm tracking
stays accurate — I can't observe your account state directly.

**P2 — Approved with correction: split OCR and detection across two different libraries.**
Google ML Kit Text Recognition v2 for OCR (unchanged from the original proposal). For detection —
**not** ML Kit Object Detection, which the user correctly identified as unusable: its no-custom-
model output is five coarse shopping categories (Home Goods, Fashion Goods, Food, Plants, Places),
confirmed against Google's own docs,[⁶] not the COCO-style classes P6's mapping table needs.
`react-native-executorch`'s `useObjectDetection` (SSDLite-MobileNetV3-Large, COCO-trained) is now
primary; `react-native-fast-tflite` + a COCO SSD-MobileNet `.tflite` is the alternate. **The spike
decides between the two on measured latency and bundle size** — not decided here. Licenses:
confirmed MIT for both at the package level this session,[⁷] re-verify the actual shipped LICENSE
file at install time regardless, per the brief's own standing instruction.

**P3 — Approved with additions: silent-shutter requirement, checked first.** Still capture via
`expo-camera`'s `takePictureAsync`, called with `{ shutterSound: false, skipProcessing: true }`
(confirmed present in the `expo-camera` version bundled with this project's Expo SDK — the
underlying Expo PR merged August 2024). **The spike's very first measurement, before any timing
numbers, is whether the device stays silent on every capture** — some OEM camera stacks enforce an
audible shutter regardless of what software requests. If it can't be silenced on the actual device,
that finding overrides this decision and forces the Vision Camera frame-processor route instead
(no discrete "picture taken" event to make a sound about) — recorded in §3 as the first go/no-go
gate, ahead of FPS/latency/battery.

**P4 — Approved.** Add `"ahead"` to the `Direction` union. Proposed replacement/additional
sentences for `formatAlert.ts` are in §6 below, for your approval — not yet written into the code.

**P5 — Approved, with an explicit safety rule added: `path-clear` is never derived from an
absence of detections.** A missed object and an genuinely clear path look identical to a detector
that simply didn't fire — speaking `path-clear`'s reassuring copy on that silence would be
confidently telling a user it's safe to keep walking based on nothing. This rule is now load-
bearing for Stage S2, not a nuance: **`path-clear` has no real implementation at all in this MVP,
under any condition** — it is not "derived cautiously," it stays entirely simulated, full stop,
alongside `arriving`, `turn-right`, and `step-down` (§4.3's reasoning for why none of the four have
a real vision-based source stands unchanged). A real detector's only two honest states are "here is
what I found" (`obstacle`, confidently) or "I don't know" (silence, or an explicit low-confidence/
obstructed-view signal per §4.6) — never "I checked and there's nothing there."

**P6 — Approved, to be rebuilt in Stage S1 against the real class list.** The illustrative mapping
table in §4.3 was built against a placeholder in mind; once P2's correction lands and
`useObjectDetection`'s actual ~80-class COCO label set is in hand, the table gets rebuilt against
those real labels (not ML Kit's categories, which no longer apply) before any code reads from it.

**P7 — Approved.** Qualitative proximity language for the MVP, not a fabricated meter count.
*(Superseded 2026-10-04 by `docs/decisions.md` PS5: camera alerts now speak estimated feet and a sidestep, at the product owner's request.)*
Proposed copy is owed to you **together with the spike's measured accuracy numbers**, so you can
judge how conservative the wording needs to be from real evidence rather than a guess — this
follows the spike (§3), not this document.

**P8 — Approved.** `label` goes through the class-mapping table (P6, rebuilt per above), never
spoken as raw model output.

**P9 — Approved, number after the spike.** Direction (tune empirically, favor fewer false alarms
up to the point real misses become frequent) confirmed; the starting confidence threshold and
achievable frame rate are exactly what the spike measures.

**P10 — Approved, revised: currency recognition is removed from the product.** Originally proposed
as "out of scope, simulated stays, labelled as such"; the product owner decided on full removal
instead (2026-10-01) — see §4.5 for the reasoning and decision **PS1** in `docs/decisions.md`. It is
implemented as one clearly-labelled commit so it can be reverted whole. This also settles what the
public site says: the Currency Recognition feature card was removed from the Key features section
along with the app feature, so the site no longer advertises a capability the product does not have.

**Answered directly: does Telugu appear anywhere in Cue's actual use case?** No — no document in
this repo names Telugu, Tamil, or Kannada as a requirement. What's decided is a general India-based
target (D12's `Asia/Kolkata`, M13's `en-IN` voice preference) — a geography, not a language list —
and Telugu/Tamil/Kannada speakers fall inside that geography exactly as much as Hindi/Marathi
speakers do. Text Recognition v2 serves the latter and not the former three. Full reasoning in
§4.4's new subsection.

[⁸] Expo, "Subscriptions, plans, and add-ons" (https://docs.expo.dev/billing/plans/) — accessed via
web search 2026-09-28; Free plan listed at 15 Android + 15 iOS EAS builds per month, resetting
monthly.

---

## 6. Proposed copy for P4 — "ahead" direction (written into `formatAlert` with PS2; still awaiting approval)

Re-read `formatAlert.ts` directly for this (not from memory) to get the exact current wording —
worth flagging that my own R1 table (§1) said `arriving` doesn't currently vary by direction; that
was wrong, corrected here. Both `obstacle` and `arriving` read `direction`, across all three
`AlertDetail` levels (`brief`/`normal`/`detailed`). `obstacle`'s `brief` and `normal` levels don't
currently reference `direction` at all — only its `detailed` level does; `arriving`'s `normal` and
`detailed` levels both do, its `brief` level doesn't.

| Kind | Detail level | Current (`left`/`right`) | Proposed (`ahead`) |
|---|---|---|---|
| `obstacle` | `brief` | `"{label}, {d} meters."` | No change — doesn't reference direction. |
| `obstacle` | `normal` | `"{label} detected {d} meters ahead."` | No change — doesn't reference direction. |
| `obstacle` | `detailed` | `"{label} detected {d} meters ahead, slightly to your {direction}."` | `"{label} detected {d} meters straight ahead."` — drops the trailing side-clause rather than saying "slightly to your ahead," which doesn't parse. |
| `arriving` | `brief` | `"Arrived."` | No change — doesn't reference direction. |
| `arriving` | `normal` | `"You have arrived. Entrance is on your {direction}."` | `"You have arrived. Entrance is straight ahead."` |
| `arriving` | `detailed` | `"You have arrived. The entrance is on your {direction}, {steps} steps ahead."` | `"You have arrived. The entrance is straight ahead, {steps} steps."` — drops the now-redundant second "ahead." |

**P4's actual code surface, corrected: four new sentence branches across two kinds, not one.**
Confirm the wording above (or propose different phrasing) and I'll treat it as approved copy for
Stage S2 — still not writing it into `formatAlert.ts` now, since that's implementation, not
research, and `formatAlert.test.ts`'s golden tests will need matching new cases when it does land.

---

## 7. What happens next

Stage R is closed. Per the brief, the remaining open item before any implementation stage starts
is **P1's build** — an EAS cloud dev-client build needs to exist before the spike in §3.1 can run
on your phone at all. That's the next concrete action, and it's yours to kick off (an Expo account,
then `eas build --profile development --platform android` from `spike/perception-spike/` once
that directory exists) since I have no device or EAS-account access of my own. Once a dev build is
installed on your phone, the spike runs, and its real numbers close out R3, P7, and P9 — the last
three items in this document that are currently direction-only rather than final.
