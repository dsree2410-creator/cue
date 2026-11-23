// SOS screen. Two copy points differ from Cue Prototype.dc.html by approved
// decision, both recorded in docs/decisions.md:
//
// - M6: the hold duration is 2000ms (matching the on-screen copy and
//   Practice's "Hold two seconds"), not the prototype code's 800ms — what
//   users are told must be true.
// - M7: Phase 2 has no real SMS/location sharing, so every line that claims
//   a location message was or will be sent is dropped. The product owner
//   confirmed the calling line should read "Calling Priya now." only
//   (see docs/decisions.md M7). The same principle is applied to the
//   counting-state detail line, which made the identical unverifiable claim
//   ("Your location will be sent at the same time") — left in, it would be
//   the same false claim on the same screen; this is the M7 decision
//   applied consistently, not a separate new decision.

/** Where a 3-second hold after the call takes the user (PS7). */
export type Destination = "home" | "navigation";

export const sosCopy = {
  holdDurationMs: 2000,

  headline: {
    idle: (contactName: string) => `Hold to call ${contactName}`,
    counting: (contactName: string, count: number) => `Calling ${contactName} in ${count}`,
    calling: (contactName: string) => `Calling ${contactName}`,
  },
  detail: {
    idle: "Press and hold anywhere in this red area for two seconds.",
    counting: "Cue will call as soon as the countdown ends.",
    calling: "Calling now.",
  },
  holdLabel: {
    idleOrArmed: "Hold anywhere to call",
    counting: "Hold anywhere to cancel",
    // PS7: replaces the prototype's "Call connected", which Cue cannot know.
    calling: "Hold 3 seconds to go back",
  },

  // PS7: more than one contact, called in priority order. Once a call has
  // started, a double-tap calls the next contact and a 3-second hold leaves
  // (to Home, or back to navigation when SOS was opened from Guiding).
  calling: {
    next: (name: string) => `Double-tap to call ${name} next.`,
    noMore: "That was your last emergency contact.",
    leave: (destination: Destination) => `Hold for three seconds to go back to ${destination}.`,
    actionNext: (name: string) => `Call ${name}`,
    actionLeave: (destination: Destination) => `Go back to ${destination}`,
  },
  // PS8: before any call, a double-tap switches who will be called.
  selection: {
    line: (priority: number, total: number, nextName: string) => `Priority ${priority} of ${total}. Double-tap to switch to ${nextName}.`,
    action: (name: string) => `Switch to ${name}`,
  },
  spokenSelected: (contactName: string, priority: number) => `${contactName}, priority ${priority}.`,
  spokenOnlyOne: "You have one emergency contact.",
  spokenCallingPriority: (contactName: string, priority: number) => `Calling ${contactName}, priority ${priority}, now.`,
  spokenBackInCue: (next: string | null, destination: Destination) =>
    `${next ? `Double-tap to call ${next} next, or hold` : "Hold"} for three seconds to go back to ${destination}.`,
  spokenNoMore: (destination: Destination) =>
    `There are no more emergency contacts. Hold for three seconds to go back to ${destination}.`,
  spokenLeaving: (destination: Destination) => `Going back to ${destination}.`,
  cancelHint: "A tap cannot cancel — taps happen in pockets.",

  spokenArmCountdown: (contactName: string) => `Calling ${contactName} in 3, 2, 1 — hold anywhere to cancel.`,
  spokenCancelled: "Call cancelled.",
  spokenCalling: (contactName: string) => `Calling ${contactName} now.`,

  noContactExplanation: "You don't have an emergency contact yet. Add one to use SOS.",
  addContact: "Add an emergency contact",
  // The contacts are stored on Cue's server; without them SOS can't call anyone.
  loadFailed: "Cue couldn't load your emergency contacts, so it can't call them. Check the internet and tap Try again, or call from your phone.",
  tryAgain: "Try again",

  // PS6: Guiding opens SOS on its own when the camera cannot see (dark, dim
  // or blocked). The warning is spoken first, then the countdown starts;
  // holding anywhere for two seconds cancels and returns to navigation.
  // The countdown is longer than the user-started one (10 s, not 3): the
  // user did not ask for this call and needs time to hear it and cancel.
  lowVision: {
    countdownStart: 10,
    spokenWarning: (contactName: string) =>
      `Camera vision is low. Object detection may vary. Calling ${contactName} for help.`,
    spokenCountdown: (contactName: string, count: number) =>
      `Calling ${contactName} in ${count} seconds. Hold anywhere for two seconds to cancel.`,
    spokenCancelled: "Call cancelled. Back to navigation.",
    spokenNoContact: "Camera vision is low. Object detection may vary. No emergency contact is set, so Cue cannot call for help. Use your cane.",
    headline: "Camera vision is low",
    detail: (contactName: string) => `Object detection may vary. Cue will call ${contactName}.`,
    holdLabel: "Hold anywhere to cancel",
  },
} as const;
