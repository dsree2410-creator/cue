// Main app screens — Cue Prototype.dc.html toggleGlasses/goSearch/
// goCurrency/goSettings/voiceSearch/addPlace/startGuiding/pushAlert/
// repeatLast/liveAlerts.replay/stopGuiding/readNote/logRows.replay/
// verbosityOptions.pick/setSpatial/setDuck/goProfile.

export const mainCopy = {
  glassesReconnected: "Glasses reconnected.",
  glassesDisconnected: "Glasses disconnected. Guiding has stopped. Use your cane.",
  whereTo: "Where to? Say or type a place.",
  holdNoteInView: "Hold the note anywhere in view.",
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

  noteReadResult: (amount: string, lowConfidence: boolean) => `"${amount}."${lowConfidence ? " Low confidence — check again." : ""}`,

  alertDetailSet: (level: string, example: string) => `Alert detail set to ${level}. Example: "${example}"`,
  spatialToneOn: "Spatial tone on. A tone plays before each sentence.",
  spatialToneOff: "Spatial tone off.",
  duckOn: "Cue will pause while TalkBack speaks.",
  duckOff: "Cue will speak over TalkBack.",

  profileSpoken: (name: string, email: string) => `Profile. ${name}, ${email}.`,

  // Static/UI strings not carried by speak() calls but shared across screens
  noteHintBeforeRead: "Hold the note anywhere in view, then tap Read.",
  noteHintAfterRead: "Read in 0.6 seconds.",
  alertTitles: {
    confidenceHigh: "Confidence High",
    lowConfidence: "Low Confidence",
  },
  confidenceHighDetail: "No need to hold the note out again.",
  lowConfidenceDetail: "Check again — the note may be folded.",
  searchHint: "Finding the place matters more than avoiding obstacles.",
  noResults: (query: string) => `Nothing matches "${query}". Try a saved place.`,
  placesIntro: "A vertical list, never a carousel. One tap starts guiding to that place.",
  logIntro: "Today's alerts, newest first. Tap a row to hear it again.",
  logEmpty: "No alerts yet. Start guiding and they collect here.",
  verbosityHint: 'Say "Cue, be brief" mid-walk to change this without stopping.',
} as const;
