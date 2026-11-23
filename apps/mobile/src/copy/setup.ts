// Setup flow (permissions, aim) — Cue Prototype.dc.html
// goPermissions/perms.grant/permsNext/aimNext/finishSetup.
// Final submission: the glasses-pairing step (simulated hardware) is gone;
// the aim step reads real text with the phone camera. 2026-11-23: the
// gesture-practice step is gone too (user's request); setup is two steps
// and finishes from the reading step.

export const setupCopy = {
  stepOne: "Step 1 of 2. Three permissions.",
  permissionGranted: (title: string) => `${title} granted.`,
  permissionTurnedOff: (title: string) => `${title} turned off.`,
  locationGranted: "Location granted.",
  stepTwoAim: "Step 2 of 2. Face a sign or a page, then tap Read what I see.",
  aimHelper: "Ask someone sighted to check that the sign or page is in the middle of the camera view.",
  aimNothing: "No text found. Point the camera at a sign or a page and try again.",
  finishSetup: (cameraAllowed: boolean) => `Cue is on. ${cameraAllowed ? "Camera allowed" : "Camera not allowed, so obstacle detection is off"}. Read aloud is on.`,

  permissionTitles: {
    camera: "Camera",
    mic: "Microphone",
    location: "Location",
  },
  permissionDetails: {
    camera: "Sees the path ahead",
    mic: "Hears voice commands",
    location: "Needed for routes and SOS",
  },

  // Guiding's TalkBack actions (the gestures themselves are explained there).
  gestureDefs: {
    tap: { title: "Tap once", detail: "Repeat the last alert" },
    swipe: { title: "Swipe forward", detail: "Describe what is ahead" },
    hold: { title: "Hold two seconds", detail: "Call your emergency contact" },
  },
} as const;
