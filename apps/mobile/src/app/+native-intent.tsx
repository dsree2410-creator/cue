// Links from outside the app (security audit, 2026-11-26).
//
// Android lets any web page or app open Cue with a `cue://…` link, and Expo
// Router would take it straight to that screen with its parameters: for
// example `cue://sos?reason=low-vision` opened SOS in the mode that calls the
// first emergency contact on its own after the countdown. Cue never uses
// incoming links (sign-in uses emailed codes), so none is followed:
// - Cue not running: it opens at the start screen, which routes as usual
//   (sign-in, terms, home).
// - Cue already running: the link is ignored and the user stays where they are.
// Development builds are left alone (the dev client opens Cue with a link).

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (__DEV__) return path;
  return initial ? "/" : null;
}
