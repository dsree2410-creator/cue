# Phase 2 accessibility checklist

Cue's entire premise is a screen reader / low-vision-first product (Section 10 of the master
prompt), so this checklist is a first-class deliverable, not an afterthought. It's organized the
way `docs/phase-2-report.md` reports test results: **Verified** (an automated test asserts it),
**Implemented, not device-verified** (the code does it; no real TalkBack/device exists in this
sandbox to confirm the lived experience), and **Not applicable / out of scope**.

## Touch targets

- **Verified.** `src/test/helpers/a11y.ts`'s `expectMinimumTouchTarget` (WCAG 2.5.5 / Android's own
  48dp guidance; the design's own floor is 44px) is exercised in
  `src/components/ds/accessibility.test.tsx` against every `Button` size (44/52/60px) and
  `ListRow` (56px, `theme/spacing.ts`'s `tapMin`). Every screen is built exclusively from these
  two primitives plus `StatusAlert`/`Card`/`Input`/`Checkbox`/`Switch`, all ported at the same
  minimum sizes (Task 21) — nothing in the app introduces a bespoke, smaller tap target.
- **Implemented, not device-verified.** Real-device hit-slop and finger-size variance.

## Labels and spoken content

- **Verified.** `ListRow`/`StatusAlert`/`VoiceStatus` all compute `accessibilityLabel` as
  `"${title}. ${detail}"` rather than relying on visual layout alone — asserted directly in
  `accessibility.test.tsx`, and exercised indirectly in every screen test that queries by
  `getByLabelText`.
- **Verified.** `src/copy/completeness.test.ts` asserts every one of the prototype's `speak()`/
  `go(screen, line)` strings exists verbatim in the copy catalogue (Section 12's explicit
  requirement) — nothing spoken in the design is missing in Phase 2.
- **Verified.** The SOS screen's Pressable target carries a full `accessibilityLabel` combining
  headline + detail (`sos.tsx`), not just the icon.

## TalkBack / screen-reader specific behavior

- **Verified.** `SpeechController` checks `AccessibilityInfo.isScreenReaderEnabled()` and routes
  speech through `AccessibilityInfo.announceForAccessibility` instead of competing TTS when a
  screen reader is on and "duck under TalkBack" is enabled (M4) —
  `src/speech/SpeechController.test.ts`.
- **Verified.** Guiding's tap/swipe/hold gestures (M3) are mirrored as named
  `accessibilityActions` (`repeat`/`describeAhead`/`callEmergencyContact`) on the same element,
  since TalkBack's own exploration mode consumes raw swipe/hold touches before the app's
  `PanResponder` ever sees them — `guiding.test.tsx` fires each action and asserts the same
  outcome the touch gesture produces.
- **Implemented, not device-verified.** Real TalkBack focus order and announcement timing/cadence
  — `AccessibilityInfo.announceForAccessibility` has no completion callback, so the estimated
  delay `SpeechController` uses to avoid racing ahead of TalkBack (`Math.max(600, text.length *
  55)`) is a documented approximation (M4), not something a real TalkBack session confirmed here.
- **Not applicable.** Spatial (stereo-panned) audio before speech — M4 explicitly could not build
  real audio panning without a native module in Phase 2; a non-panned earcon-style prefix
  substitutes, and this is called out as a known gap rather than presented as done.

## Hardware back / navigation

- **Verified.** The entire hardware-back decision table is pure, unit-tested logic
  (`backBehavior.test.ts`, `routeMeta.test.ts`, `launchRoute.test.ts`) independent of any
  device — every route's back target, the SOS-screen block-while-calling rule, and the
  mandatory-update block are all covered.
- **Implemented, not device-verified.** Wiring that logic to Android's actual `BackHandler` /
  `expo-router` navigation (`useHardwareBack.ts`, `useExitOnDoubleBack.ts`) — real `BackHandler`
  events and the "press back again to exit" `ToastAndroid` can't be triggered by a test renderer.

## Color contrast and text sizing

- **Implemented, not independently audited.** All screen text uses theme tokens
  (`src/theme/colors.ts`, `src/theme/typography.ts`) ported directly from the design system
  (Task 20), which the design bundle states was built to WCAG AA; Phase 2 didn't re-run a
  contrast checker over the rendered app (no way to screenshot/render pixels in this sandbox).
  `src/test/helpers/a11y.ts` also carries `expectNoTextBelow13`/`expectNoInteractiveTextBelow15`
  floors for future screen tests to assert against as new copy is added.

## Motion

- **Verified.** `useReducedMotion` (wrapping `AccessibilityInfo.isReduceMotionEnabled` +
  its change listener) gates every looping animation (`VoiceStatus`'s pulse ring, SOS's pulse) —
  `src/theme/useReducedMotion.ts`'s own unit test, and `sos.test.tsx`/`guiding.test.tsx` cover the
  reduced-motion branch not animating.

## Structural coverage

- **Verified.** Every one of the app's 24 routes has its own `.test.tsx`, plus the two new
  integration tests (`src/test/integration/`) exercising full multi-screen journeys, plus three
  Maestro flows (`apps/mobile/maestro/`) for the same journeys on a real device once one is
  available.
- **Not applicable / out of scope for Phase 2.** An automated screen-reader-output diff (e.g.
  recording exactly what TalkBack says word-for-word) — no such tooling exists in this sandbox;
  the copy-completeness test is the closest proxy available.

## Summary for the report

Everything above marked **Verified** has a passing automated test as of this task's commit.
Everything marked **Implemented, not device-verified** is real code, written against Android's
real APIs, that this sandbox cannot exercise on hardware or an emulator (see docs/decisions.md →
"Sandbox limitation carried into Phase 2") — the same "Not Tested" designation the rest of
Section 9/12 already carries, not a gap in the implementation itself.
