// Main app screens — Cue Prototype.dc.html toggleGlasses/goSearch/
// goSettings/voiceSearch/addPlace/startGuiding/pushAlert/
// repeatLast/liveAlerts.replay/stopGuiding/logRows.replay/
// verbosityOptions.pick/setSpatial/setDuck/goProfile.
//
// The prototype's goCurrency/readNote strings are intentionally absent —
// currency recognition was removed from the MVP (docs/decisions.md PS1).

export const mainCopy = {
  glassesReconnected: "Glasses reconnected.",
  glassesDisconnected: "Glasses disconnected. Guiding has stopped. Use your cane.",
  whereTo: "Where to? Say or type a place.",
  emergencyHoldTarget: (contactName: string) => `Emergency. Hold the red target to call ${contactName}.`,
  settingsAlertDetailIs: (verbosity: string) => `Settings. Alert detail is ${verbosity}.`,

  voiceSearchHeard: (place: string, detail: string) => `Heard: ${place}. ${detail}`,
  addPlace: "Say the name of the place, then hold still while Cue records where you are.",

  guidingTo: (placeName: string, lastDetailSegment: string) => `Guiding to ${placeName}. ${lastDetailSegment}.`,
  alertSpoken: (spatialTone: boolean, title: string, detail: string) => `${spatialTone ? "Tone, then: " : ""}"${title}. ${detail}"`,
  repeating: (title: string, detail: string) => `Repeating: "${title}. ${detail}"`,
  nothingToRepeat: "Nothing to repeat yet.",
  replaying: (title: string, detail: string) => `Replaying: "${title}. ${detail}"`,
  guidingStopped: "Guiding stopped.",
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

  alertDetailSet: (level: string, example: string) => `Alert detail set to ${level}. Example: "${example}"`,
  spatialToneOn: "Spatial tone on. A tone plays before each sentence.",
  spatialToneOff: "Spatial tone off.",
  practiceWalkOn: "Practice walk on. Directions will follow a pretend walk, not your real position.",
  practiceWalkOff: "Practice walk off. Directions follow your real position.",
  duckOn: "Cue will pause while TalkBack speaks.",
  duckOff: "Cue will speak over TalkBack.",

  profileSpoken: (name: string, email: string) => `Profile. ${name}, ${email}.`,

  // Static/UI strings not carried by speak() calls but shared across screens
  searchHint: "Finding the place matters more than avoiding obstacles.",
  noResults: (query: string) => `Nothing matches "${query}". Try a saved place.`,
  placesIntro: "A vertical list, never a carousel. One tap starts guiding to that place.",
  logIntro: "Today's alerts, newest first. Tap a row to hear it again.",
  logEmpty: "No alerts yet. Start guiding and they collect here.",
  verbosityHint: 'Say "Cue, be brief" mid-walk to change this without stopping.',
} as const;
