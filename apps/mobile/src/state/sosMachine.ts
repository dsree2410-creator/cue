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

/** How long a hold must last to do anything in this phase. While calling,
 * a hold means "leave this screen" (PS7), so it is longer than the 2-second
 * hold that arms or cancels: a slip must not end the emergency screen. */
export function holdMsFor(phase: SosPhase): number {
  return phase.kind === "calling" ? 3000 : 2000;
}

/** Two taps this close together are a double-tap ("call the next contact" while calling). */
export const DOUBLE_TAP_MS = 400;

/** Index of the next contact to call after `current`, or null when that was the last. */
export function nextContactIndex(current: number, contactCount: number): number | null {
  return current + 1 < contactCount ? current + 1 : null;
}

/**
 * Before any call (PS8): a double-tap moves the contact that will be called
 * to the next priority, wrapping back to priority 1 after the last, since
 * nothing has been dialled yet. null when there is only one contact.
 */
export function nextSelectionIndex(current: number, contactCount: number): number | null {
  return contactCount < 2 ? null : (current + 1) % contactCount;
}
