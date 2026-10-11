// Setup flow (permissions, aim, practice) — Cue Prototype.dc.html
// goPermissions/perms.grant/permsNext/aimNext/gestures.run/finishSetup.
// Final submission: the glasses-pairing step (simulated hardware) is gone;
// the aim step reads real text with the phone camera.

export const setupCopy = {
  stepOne: "Step 1 of 3. Three permissions.",
  permissionGranted: (title: string) => `${title} granted.`,
  permissionTurnedOff: (title: string) => `${title} turned off.`,
  locationGranted: "Location granted.",
  stepTwoAim: "Step 2 of 3. Face a sign or a page, then tap Read what I see.",
  aimHelper: "Ask someone sighted to check that the sign or page is in the middle of the camera view.",
  aimNothing: "No text found. Point the camera at a sign or a page and try again.",
  stepThreePractice: "Step 3 of 3. Practise the three gestures.",
  gestures: {
    tap: "Tap. Repeating the last alert.",
    swipe: "Swipe. Describing what is ahead.",
    hold: "Hold. This calls your emergency contact.",
  },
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


  gestureDefs: {
    tap: { title: "Tap once", detail: "Repeat the last alert" },
    swipe: { title: "Swipe forward", detail: "Describe what is ahead" },
    hold: { title: "Hold two seconds", detail: "Call your emergency contact" },
  },
} as const;
