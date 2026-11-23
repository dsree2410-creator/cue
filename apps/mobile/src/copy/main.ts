// Main app screens — Cue Prototype.dc.html toggleGlasses/goSearch/
// goSettings/voiceSearch/addPlace/startGuiding/pushAlert/
// repeatLast/liveAlerts.replay/stopGuiding/logRows.replay/
// verbosityOptions.pick/setSpatial/setDuck/goProfile.
//
// The prototype's goCurrency/readNote strings are intentionally absent —
// currency recognition was removed from the MVP (docs/decisions.md PS1).

export const mainCopy = {
  whereTo: "Where to? Say or type a place.",
  emergencyHoldTarget: (contactName: string) => `Emergency. Hold the red target to call ${contactName}.`,
  settingsAlertDetailIs: (verbosity: string) => `Settings. Alert detail is ${verbosity}.`,

  addPlace: "Find a place by its address, or save where you are standing now.",

  // The route's own name, address, time and distance follow from Guiding once the route arrives.
  guidingTo: (placeName: string) => `Starting directions to ${placeName}.`,
  repeating: (title: string, detail: string) => `Repeating: "${title}. ${detail}"`,
  nothingToRepeat: "Nothing to repeat yet.",
  replaying: (title: string, detail: string) => `Replaying: "${title}. ${detail}"`,
  guidingStopped: "Guiding stopped.",
  // Guiding with Cue in the background (2026-11-23).
  // Door detection (2026-11-23): a CLIP check for doors, off by default (big download).
  doorsTitle: "Door detection",
  doorsOnDetail: "On. Cue says when it sees a door ahead, left or right (no distance).",
  doorsOffDetail: "Off. Turning it on downloads about 350 MB once: use Wi-Fi.",
  doorsTurnedOn: "Door detection on. The first time, Cue downloads about 350 megabytes. Use Wi-Fi.",
  doorsTurnedOff: "Door detection off.",
  doorsLoading: (percent: number) => `Getting door detection ready, ${percent} percent.`,
  doorsReady: (score: number | null) => `Door check on${score === null ? "" : ` (last door score ${score.toFixed(2)}, needs 0.40)`}.`,
  doorsFailed: (why: string) => `Door check isn't working: ${why}`,
  backgroundNotifyTitle: "Cue is guiding",
  backgroundNotifyText: (place: string) => `Guiding to ${place}. Tap to open Cue.`,
  backgroundGlasses: "Cue is in the background. Directions and the glasses camera keep going.",
  backgroundNoCamera:
    "Cue is in the background. Directions keep going. Obstacle detection is paused: the phone camera only works with Cue on screen.",
  backgroundDirectionsOnly: "Cue is in the background. Directions keep going.",
  backgroundOn: "Keeps guiding with the screen locked or another app open.",
  backgroundOff: (why: string) => `Guiding stops if you leave Cue: ${why}.`,
  backgroundGlassesLost: "The glasses camera stopped. Obstacle detection is paused until you open Cue.",
  backgroundCameraBack: "Cue is back on screen. Obstacle detection is on again.",
  // Obstacle detection without a destination, for use at home (2026-11-23).
  detectButton: "Detect obstacles",
  detectTitle: "Detect obstacles",
  detectGoing: "Obstacle detection on. Point the camera where you are walking. Swipe to hear what is in front of you.",
  detectStatus: "Detecting obstacles.",
  detectStopped: "Obstacle detection stopped.",
  detectBackgrounded: "Cue moved to the background. Obstacle detection has stopped.",
  // At home a dark room is normal: say so, never start an emergency call.
  detectTooDark: "It's too dark for the camera to see. Turn on a light, or obstacle detection won't work.",
  // New in Phase 2 (M2) — the prototype is a web app with no concept of
  // backgrounding; Android real device behavior requires this line.
  guidingBackgrounded: "Cue moved to the background. Guiding has stopped.",

  // Real camera perception (Phase C) — not in the prototype, whose guiding
  // was a scripted demo. Only "obstacle" alerts come from the camera; there
  // is deliberately no "path clear" line (P5: never derived from silence).
  cameraOn: "Camera on. Cue will name obstacles it can see.",
  cameraLoading: (percent: number) => `Getting the obstacle model ready, ${percent} percent. The first time needs internet.`,
  cameraFailed: "The camera could not start. Use your cane.",
  cameraStarting: "The camera is still starting.",
  // Guiding needs the saved places and settings from the server before it can start.
  guidingLoadFailed: "Cue couldn't load your places. Check the internet and try again.",
  // Home status, from the phone's real permissions (final submission: no glasses or earphones status is made up).
  statusLine: (cameraOn: boolean, locationOn: boolean) =>
    `Cue is on. Camera ${cameraOn ? "allowed" : "not allowed"}. Location ${locationOn ? "allowed" : "not allowed"}. Read aloud is on.`,
  cameraAllowed: "The camera is allowed. Cue uses it for obstacles and reading text.",
  locationAllowed: "Location is allowed. Cue uses it for directions and saving places.",
  openSettingsToAllow: "Android won't ask again. Opening Cue's settings: turn the permission on there.",
  cameraUnavailable: "The camera isn't available, so obstacle detection is off. Use your cane. Directions still work.",
  cameraUnavailableDescribe: "The camera isn't available, so Cue can't describe what's ahead.",
  cameraWaitingHint: "Hold the phone upright, camera facing where you walk. Cue speaks when it sees an obstacle.",
  inView: (items: string[]) => `I can see: ${items.join("; ")}.`,
  inViewItem: (name: string, direction: "left" | "ahead" | "right", feet?: number | null) =>
    `${name}, ${direction === "ahead" ? "straight ahead" : `on your ${direction}`}` +
    (feet ? `, about ${feet} ${feet === 1 ? "foot" : "feet"}` : ""),
  nothingRecognised: "I can't recognise anything in front of the camera.",
  // On-screen only (not spoken): what the latest frame contained, so a
  // tester can see detection is running even when nothing is a hazard.
  cameraSees: (items: string[]) => `Camera sees: ${items.join("; ")}.`,
  cameraSeesNothing: "Camera sees nothing it recognises.",
  // On-screen while frames are too dark, dim or blocked (PS6).
  cameraVisionLow: "Camera vision is low. Object detection may vary.",
  // The USB camera on the user's glasses (used whenever it is plugged in).
  glassesConnected: "Glasses camera connected. Cue is using it for obstacles.",
  glassesDisconnected: "Glasses camera disconnected. Using the phone camera. Hold the phone upright.",
  glassesFailed: "The glasses camera isn't working. Using the phone camera. Hold the phone upright.",
  glassesOn: (name: string) => `Glasses camera on (${name}). Cue will name obstacles it can see.`,
  glassesWaitingHint: "Face where you walk. Cue speaks when the glasses camera sees an obstacle.",

  alertDetailSet: (level: string, example: string) => `Alert detail set to ${level}. Example: "${example}"`,

  profileSpoken: (name: string, email: string) => `Profile. ${name}, ${email}.`,

  // Static/UI strings not carried by speak() calls but shared across screens
  searchHint: "Finding the place matters more than avoiding obstacles.",
  noResults: (query: string) => `Nothing matches "${query}". Try a saved place.`,
  placesIntro: "A vertical list, never a carousel. One tap starts guiding to that place.",
  logIntro: "Today's alerts, newest first. Tap a row to hear it again.",
  logEmpty: "No alerts yet. Start guiding and they collect here.",
  verbosityHint: "Brief is shortest. Detailed adds distances and how to get past.",
} as const;
