// Setup flow (permissions, pairing, aim, practice) — Cue Prototype.dc.html
// goPermissions/perms.grant/permsNext/goPairing/searchAgain/pairConnect/
// aimNext/shareStatus/gestures.run/finishSetup.

export const setupCopy = {
  stepOne: "Step 1 of 4. Three permissions.",
  permissionGranted: (title: string) => `${title} granted.`,
  permissionTurnedOff: (title: string) => `${title} turned off.`,
  locationGranted: "Location granted.",
  stepTwoLookingForGlasses: "Step 2 of 4. Looking for your glasses.",
  searchingForGlasses: "Searching for your glasses.",
  glassesFound: "Cue Glasses found. Battery 82 percent.",
  connectedStepThree: "Connected. Step 3 of 4. Face a wall of text.",
  aimReadingResult: "Platform 3. Trains to Central. Text is centred, the glasses are straight.",
  stepFourPractice: "Step 4 of 4. Practise the three gestures.",
  shareStatus: "Status summary sent: glasses connected, earphones connected, location on, 4 alerts today.",
  gestures: {
    tap: "Tap. Repeating the last alert.",
    swipe: "Swipe. Describing what is ahead.",
    hold: "Hold. This calls your emergency contact.",
  },
  finishSetup: "Cue is on. Camera connected, earphones connected. Read aloud is on.",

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

  alertTitles: {
    aimLooksRight: "Aim Looks Right",
  },
  aimLooksRightDetail: "Text is centred. The glasses are sitting straight.",

  gestureDefs: {
    tap: { title: "Tap once", detail: "Repeat the last alert" },
    swipe: { title: "Swipe forward", detail: "Describe what is ahead" },
    hold: { title: "Hold two seconds", detail: "Call your emergency contact" },
  },
} as const;
