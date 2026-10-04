/**
 * Pure state machine for the SOS screen (Cue Prototype.dc.html's sosArm/
 * sosCancelDown/sosCancelUp), reproducing the exact 3-2-1 countdown and
 * cancel behavior with the real timers/gestures owned by the screen.
 *
 * Two deliberate departures from the prototype's own code, both extending
 * the same "copy wins over code" principle M6 already established for this
 * screen's hold duration:
 *  - Canceling during the countdown requires the same 2-second hold as
 *    arming (not a bare tap on press-down, which is what the prototype's
 *    `sosCancelDown` literally does) — the on-screen copy already promises
 *    both "A tap cannot cancel" and a "Hold anywhere to cancel" label, and
 *    a tap-to-cancel would contradict both.
 *  - There is no reachable "idle" phase: `go('sos', ...)` already starts
 *    the prototype in "armed", so this only models the three phases a user
 *    ever actually sees.
 */
export type SosPhase = { kind: "armed" } | { kind: "counting"; count: number } | { kind: "calling" };

export const SOS_COUNTDOWN_START = 3;

export function startCountdown(from: number = SOS_COUNTDOWN_START): SosPhase {
  return { kind: "counting", count: from };
}

/** One second of the 3-2-1 countdown elapsing. No-op outside "counting". */
export function tickCountdown(phase: SosPhase): SosPhase {
  if (phase.kind !== "counting") return phase;
  const next = phase.count - 1;
  return next <= 0 ? { kind: "calling" } : { kind: "counting", count: next };
}

export function cancelToArmed(): SosPhase {
  return { kind: "armed" };
}

/** Whether the red target's press-and-hold gesture does anything at all in
 * this phase — "calling" ignores it entirely, matching how a real in-call
 * screen ignores a hold on the background. */
export function canHoldInteract(phase: SosPhase): boolean {
  return phase.kind !== "calling";
}
