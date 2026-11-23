// Every spoken line and validation message from the prototype's auth flow
// (welcome, signup, signin, forgot, sent, reset, done — Cue Prototype.dc.html
// Component class: goSignup/submitSignup/goSignin/submitSignin/goForgot/
// sendCode/resendCode/verifyCode/goChangePw/signOut/savePassword/togglePw).
// Copied verbatim; the M16 letter-rule message is the one addition.

export const authCopy = {
  // welcome
  ready: "Cue is ready. Tap Start setup to begin.",
  hearHow: "Cue watches the path through your glasses and speaks short alerts. You stay in charge of every step.",

  // navigation lines (go(screen, line))
  goSignup: "Create your Cue account. Name field first.",
  goSignin: "Sign in to Cue. Email field first.",
  goForgot: "Reset your password. Enter the email on your account.",
  sent: (email: string) => `Code sent to ${email}. Enter the 6 digits.`,
  codeAccepted: "Code accepted. Choose a new password.",
  changePassword: "Change your password.",
  signedOut: "Signed out. Sign in to continue.",
  accountCreated: "Account created. Step 1 of 3. Three permissions.",
  signedIn: "Signed in. Cue is on.",

  // password show/hide
  passwordShown: "Password shown on screen.",
  passwordHidden: "Password hidden.",

  // resend
  codeResent: "A new code has been sent.",

  // password saved
  passwordChangedInPlace: "Password changed. Other devices were signed out.",
  passwordChangedFromReset: "Password changed. Sign in with your new password.",

  // Create account with an email that already has an account → Sign in
  alreadyRegistered: "This email already has a Cue account. Enter your password to sign in.",

  // validation messages, in the exact order each form checks them
  errors: {
    nameRequired: "Enter the name Cue should call you by.",
    emailInvalid: "Enter an email address you can open.",
    emailOnAccount: "Enter the email address on your account.",
    passwordTooShort: "Your password is at least 8 characters.",
    termsRequired: "Accept the terms to create an account.",
    termsRequiredSignin: "Accept the terms and privacy notice to sign in.",
    codeIncomplete: "Enter all 6 digits from the email.",
    currentPasswordRequired: "Enter your current password first.",
  },

  // StatusAlert titles (danger tone, per screen)
  alertTitles: {
    signupOrSigninOrForgot: "Check Your Details",
    codeNotAccepted: "Code Not Accepted",
    alreadyRegistered: "You Already Have an Account",
    passwordNotSaved: "Password Not Saved",
    passwordChanged: "Password Changed",
  },

  // StatusAlert bodies shown alongside the titles above
  passwordChangedDetail: "Sign in with your new password. Other devices were signed out.",

  // "sent" screen's info StatusAlert
  codeStatus: {
    sentTitle: "Code Sent",
    sentDetail: "The message arrives in under a minute.",
    resentTitle: "Code Resent",
    resentDetail: "A new code is on its way. The older code no longer works.",
  },

  resendLabel: { idle: "Resend the code", justResent: "Code resent" },
} as const;
