// Section 12: "a test must fail if any prototype string is missing from
// the catalogue." This hardcodes every speak()/go(screen, line) string
// found in Cue Prototype.dc.html's Component class (verbatim, read in full
// during Phase 2 scoping) and asserts each one is produced somewhere in
// src/copy/. Parameterized lines are rendered with the same demo values the
// prototype itself used (e.g. email "a@b.com", place "Office").
//
// The two SOS lines intentionally NOT in this list (the prototype's
// "Your location has been sent." / "...will be sent at the same time.")
// are the M7 exception — see src/copy/sos.ts's file-level comment.
//
// The prototype's currency-recognition strings are the second intentional
// exclusion (PS1 in docs/decisions.md): the feature was removed from the
// MVP, so they live in REMOVED_PROTOTYPE_STRINGS below and the catalogue is
// asserted NOT to produce them, rather than being silently dropped from the
// expected list.
import { authCopy, mainCopy, passwordRules, setupCopy, sosCopy } from "./index.ts";

const EXPECTED_PROTOTYPE_STRINGS: string[] = [
  // welcome
  "Cue is ready. Tap Start setup to begin.",
  "Cue watches the path through your glasses and speaks short alerts. You stay in charge of every step.",
  // signup
  "Create your Cue account. Name field first.",
  "Enter the name Cue should call you by.",
  "Enter an email address you can open.",
  "At least 8 characters.",
  "Contains a number.",
  "Accept the terms to create an account.",
  "Account created. Step 1 of 4. Three permissions.",
  // signin
  "Sign in to Cue. Email field first.",
  "Enter the email address on your account.",
  "Your password is at least 8 characters.",
  "Signed in. Cue is on, earphones connected. Read aloud is on.",
  // forgot / sent
  "Reset your password. Enter the email on your account.",
  "Code sent to a@b.com. Enter the 6 digits.",
  "A new code has been sent.",
  "Enter all 6 digits from the email.",
  "Code accepted. Choose a new password.",
  // reset / done / change password
  "Change your password.",
  "Enter your current password first.",
  "Both passwords match.",
  "Password changed. Other devices were signed out.",
  "Password changed. Sign in with your new password.",
  "Signed out. Sign in to continue.",
  "Password hidden.",
  "Password shown on screen.",
  // setup
  "Step 1 of 4. Three permissions.",
  "Camera granted.",
  "Camera turned off.",
  "Location granted.",
  "Step 2 of 4. Looking for your glasses.",
  "Searching for your glasses.",
  "Cue Glasses found. Battery 82 percent.",
  "Connected. Step 3 of 4. Face a wall of text.",
  "Platform 3. Trains to Central. Text is centred, the glasses are straight.",
  "Step 4 of 4. Practise the three gestures.",
  "Status summary sent: glasses connected, earphones connected, location on, 4 alerts today.",
  "Tap. Repeating the last alert.",
  "Swipe. Describing what is ahead.",
  "Hold. This calls your emergency contact.",
  "Cue is on. Camera connected, earphones connected. Read aloud is on.",
  // home / chrome
  "Glasses reconnected.",
  "Glasses disconnected. Guiding has stopped. Use your cane.",
  "Where to? Say or type a place.",
  // search / places
  "Heard: Office. MG Road, 8 minutes on foot.",
  "Say the name of the place, then hold still while Cue records where you are.",
  // guiding
  "Nothing to repeat yet.",
  "Guiding stopped.",
  // settings
  "Spatial tone on. A tone plays before each sentence.",
  "Spatial tone off.",
  "Cue will pause while TalkBack speaks.",
  "Cue will speak over TalkBack.",
  // sos (arm/cancel lines unaffected by the M7 copy change)
  "Call cancelled.",
];

// Prototype strings deliberately removed from the product (PS1 — currency
// recognition). Hardcoded verbatim from Cue Prototype.dc.html's goCurrency/
// readNote/currency-screen copy so re-adding any of them is a visible,
// reviewed decision rather than an accident.
const REMOVED_PROTOTYPE_STRINGS: string[] = [
  "Hold the note anywhere in view.",
  "Hold the note anywhere in view, then tap Read.",
  "Read in 0.6 seconds.",
  "No need to hold the note out again.",
  "Check again — the note may be folded.",
  "Low confidence — check again.",
  "Read a note",
  "Read the note",
  "Read again",
];

function allProducedStrings(): string[] {
  return [
    authCopy.ready,
    authCopy.hearHow,
    authCopy.goSignup,
    authCopy.errors.nameRequired,
    authCopy.errors.emailInvalid,
    `${passwordRules.length.text}.`,
    `${passwordRules.number.text}.`,
    authCopy.errors.termsRequired,
    authCopy.accountCreated,
    authCopy.goSignin,
    authCopy.errors.emailOnAccount,
    authCopy.errors.passwordTooShort,
    authCopy.signedIn,
    authCopy.goForgot,
    authCopy.sent("a@b.com"),
    authCopy.codeResent,
    authCopy.errors.codeIncomplete,
    authCopy.codeAccepted,
    authCopy.changePassword,
    authCopy.errors.currentPasswordRequired,
    `${passwordRules.match.text}.`,
    authCopy.passwordChangedInPlace,
    authCopy.passwordChangedFromReset,
    authCopy.signedOut,
    authCopy.passwordHidden,
    authCopy.passwordShown,
    setupCopy.stepOne,
    setupCopy.permissionGranted(setupCopy.permissionTitles.camera),
    setupCopy.permissionTurnedOff(setupCopy.permissionTitles.camera),
    setupCopy.locationGranted,
    setupCopy.stepTwoLookingForGlasses,
    setupCopy.searchingForGlasses,
    setupCopy.glassesFound,
    setupCopy.connectedStepThree,
    setupCopy.aimReadingResult,
    setupCopy.stepFourPractice,
    setupCopy.shareStatus,
    setupCopy.gestures.tap,
    setupCopy.gestures.swipe,
    setupCopy.gestures.hold,
    setupCopy.finishSetup,
    mainCopy.glassesReconnected,
    mainCopy.glassesDisconnected,
    mainCopy.whereTo,
    mainCopy.voiceSearchHeard("Office", "MG Road, 8 minutes on foot."),
    mainCopy.addPlace,
    mainCopy.nothingToRepeat,
    mainCopy.guidingStopped,
    mainCopy.spatialToneOn,
    mainCopy.spatialToneOff,
    mainCopy.duckOn,
    mainCopy.duckOff,
    sosCopy.spokenCancelled,
  ];
}

describe("copy catalogue completeness against the prototype", () => {
  const produced = new Set(allProducedStrings());

  it.each(EXPECTED_PROTOTYPE_STRINGS)("catalogue produces: %s", (expected) => {
    expect(produced.has(expected)).toBe(true);
  });
});

describe("prototype strings intentionally removed from the catalogue (PS1: no currency recognition)", () => {
  // Every string anywhere in the static catalogue (function-valued entries
  // can't be enumerated, so their templates are covered by the produced set
  // above and by home.test.tsx's absence check).
  const catalogueStrings = new Set<string>();
  const walk = (value: unknown): void => {
    if (typeof value === "string") catalogueStrings.add(value);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  [authCopy, mainCopy, setupCopy, sosCopy, passwordRules].forEach(walk);

  it.each(REMOVED_PROTOTYPE_STRINGS)("catalogue does not contain: %s", (removed) => {
    expect(catalogueStrings.has(removed)).toBe(false);
  });

  it("has no mainCopy key left over from the currency feature", () => {
    const keys = Object.keys(mainCopy);
    expect(keys.filter((k) => /note|currency|confidence/i.test(k))).toEqual([]);
  });
});
