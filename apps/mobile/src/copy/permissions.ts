// Permission-denied / permanently-denied copy. Not in the design (the
// bundle only shows the granted/needed badge states) — flagged as a design
// gap per Section 8 ("This copy isn't designed, so flag it").

export const permissionsCopy = {
  deniedSpoken: (title: string) => `${title} was not granted. You can try again.`,
  permanentlyDeniedSpoken: (title: string) => `${title} is turned off in your phone's settings. Opening settings now.`,
  openSettings: "Open settings",
  permanentlyDeniedDetail: "Cue can't ask again — turn this on in Settings, then come back.",
} as const;
