# Maestro E2E flows (Task 31)

Three flows covering the app's main journeys, written against `com.cue.app` (D14) and the exact
copy in `src/copy/`:

- `onboarding.yaml` — sign up through the four setup steps to Home.
- `find_place_and_guide.yaml` — search a saved place, guide to it, Repeat/Stop.
- `sos_call.yaml` — Emergency call from Home through the 2000ms hold-to-arm and 3-second countdown
  (M6).

**Not executed in this sandbox.** Maestro drives a real Android device or emulator over ADB;
this environment has neither (no Android SDK, no `/dev/kvm`, no physical device — see
`docs/decisions.md` → "Sandbox limitation carried into Phase 2"). Run for real once a build
exists:

```sh
maestro test maestro/onboarding.yaml
maestro test maestro/find_place_and_guide.yaml
maestro test maestro/sos_call.yaml
```

`find_place_and_guide.yaml` and `sos_call.yaml` assume a signed-in session with setup already
complete — either chain after `onboarding.yaml` in the same run or seed a session before
launching.

No flow exists for the update screens (`updateOptional`/`updateMandatory`, M8): they're only
reachable through `MockUpdateService`'s scenario switch, which has no in-app UI trigger in this
build, so they're covered by `updateOptional.test.tsx`/`updateMandatory.test.tsx` (Jest/RNTL)
instead.
