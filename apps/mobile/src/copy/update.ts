// Update flow screens (M8) — not in the design bundle at all. Built from
// existing design-system components and the copy rules in handoff §10
// (status titles Title Case, details one short sentence under twelve
// words, never promise more than is true). Every string here is a new
// design-gap adaptation — listed in docs/phase-2-report.md for approval.

export const updateCopy = {
  optional: {
    title: "A newer version of Cue is ready",
    body: (versionName: string) => `Version ${versionName} is ready to install.`,
    updateNow: "Update now",
    later: "Later",
    spokenAvailable: (versionName: string) => `A new version of Cue, ${versionName}, is ready to install.`,
    spokenLater: "Cue will ask again next time you open the app.",
  },
  mandatory: {
    title: "Update required",
    body: "This version of Cue can no longer be used. Install the update to continue.",
    updateNow: "Update now",
    emergencyCall: "Emergency call",
    spoken: "Cue needs an update before you can continue. Update now, or use Emergency call.",
  },
  download: {
    startingSpoken: "Downloading the update.",
    progressSpoken: (percent: number) => `Download ${percent} percent.`,
    doneSpoken: "Download complete. Opening the installer.",
    failedTitle: "Download Did Not Finish",
    failedDetail: "Check your connection and try again.",
    retry: "Try again",
    cancel: "Cancel download",
    lowSpaceTitle: "Not Enough Space",
    lowSpaceDetail: "Free up space on your phone, then try again.",
  },
  install: {
    allowUnknownAppsSpoken: "Cue needs permission to install updates. Opening settings.",
    installedCheckSuccess: "Update installed. You're on the newest version.",
    installedCheckStillOld: "The update did not finish installing. Try again from Settings.",
  },
  checkFailedSilently: "Could not check for updates — continuing normally.",
} as const;
