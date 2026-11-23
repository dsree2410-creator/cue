// Terms of use and privacy notice, shown from Create account (final
// submission). Plain language, written for the app as it is built: what
// Cue does, its limits, and exactly where data goes. Needs review by a
// lawyer before public release.

export interface TermsSection {
  heading: string;
  paragraphs: string[];
}

export const TERMS_VERSION = "1.1";

export const termsCopy = {
  title: "Terms and privacy",
  updated: "Version 1.1 · Last updated 23 November 2026",
  intro:
    "Please read these terms before you create a Cue account. By creating an account you agree to them. If you are under 18, a parent or guardian must agree to them for you.",
  readAloud: "Read aloud",
  back: "Back to create account",
  checkbox: "I accept the terms and privacy notice",
  agree: "I agree",
  disagree: "I don't agree",
  // Said on agreeing / not agreeing at the end of the terms.
  agreedSpoken: "You agreed to the terms and privacy notice.",
  disagreedSpoken: "You did not agree. You can't create an account or sign in to Cue without agreeing to the terms and privacy notice.",
  link: "Read the terms and privacy notice",
  opening: "Terms and privacy. Tap Read aloud to hear them, or swipe through the sections.",
  sections: [
    {
      heading: "1. What Cue is",
      paragraphs: [
        "Cue is an app for people who are blind or have low vision. It uses your phone's camera to warn you about some obstacles, reads text aloud, gives walking directions, and can call your emergency contacts.",
      ],
    },
    {
      heading: "2. Cue is an aid, not a replacement",
      paragraphs: [
        "Keep using your cane, guide dog, or other mobility skills. Cue can miss obstacles, name them wrongly, or misjudge their distance, especially in poor light, rain, crowds, or when the camera is covered.",
        "Walking directions come from Google maps and your phone's GPS, which is usually accurate to 5 to 15 metres and can be worse near tall buildings. Directions can be late, early, or wrong, and maps can be out of date.",
        "Cue never tells you that a road or crossing is safe. Always check traffic yourself, and ask for help when you are unsure.",
        "Do not use Cue in situations where a mistake could cause serious harm and you have no other way to stay safe.",
      ],
    },
    {
      heading: "3. Emergency calls",
      paragraphs: [
        "Cue's emergency feature makes a normal phone call to the contacts you choose. It needs mobile signal and calling credit, and it does not contact the police, fire service, or ambulance. In an emergency, call 112 if you can.",
      ],
    },
    {
      heading: "4. Your account",
      paragraphs: [
        "Give your real name and an email address you can open. Keep your password private. You are responsible for what happens in your account. Only add emergency contacts who have agreed to be called.",
      ],
    },
    {
      heading: "5. What Cue collects, and why",
      paragraphs: [
        "Account: your name, email address, and password. The password is stored only in scrambled form.",
        "Settings, saved places (name, address, and map position), and emergency contacts (name, relationship, phone number): stored with your account so they are there whenever you sign in.",
        "Camera: pictures are processed on your phone to find obstacles and read text. They are not uploaded or kept.",
        "Microphone: voice commands and spoken destinations are recognised on your phone when it can. If your phone can't do that, Google's online speech recognition is used instead, and what you say is sent to Google to be turned into text. Cue does not keep any audio.",
        "Location: used on your phone while you navigate. To get a route or search for a place, your position and destination (or search words) are sent to Cue's server and to Google. Cue does not keep a history of where you have been; only the places you choose to save are stored.",
        "Email check: when you create an account, the part of your email address after the @ is looked up with Google's public internet directory to check it can receive mail.",
      ],
    },
    {
      heading: "6. Who we share it with",
      paragraphs: [
        "Cue does not sell your data or use it for advertising. It is processed only by the services Cue runs on: Supabase (account storage), Google (maps, routes, and place search), and an email service that sends your sign-up and password codes.",
        "We may share information if the law requires it.",
      ],
    },
    {
      heading: "7. Your choices",
      paragraphs: [
        "You can change or delete your saved places and emergency contacts at any time in the app. You can turn off camera, microphone, or location access in your phone's settings, but the features that need them will stop working.",
        "To get a copy of your data or to delete your account, contact the Cue team.",
      ],
    },
    {
      heading: "8. Changes and limits",
      paragraphs: [
        "We may update Cue and these terms. If the changes are important, the app will tell you, and continuing to use Cue means you accept them.",
        "Cue is provided as it is. As far as the law allows, the Cue team is not responsible for injury, loss, or damage from relying on Cue's alerts, directions, readings, or calls.",
        "These terms are governed by the laws of India.",
      ],
    },
  ] as TermsSection[],
};

/** Confirming the sign-up email with the emailed code (final submission). */
export const verifyEmailCopy = {
  title: "Confirm your email",
  body: (email: string) => `We sent a 6-digit code to ${email || "your email"}. Enter it to confirm the address is yours and finish creating your account.`,
  spoken: (email: string) => `Check your email. We sent a 6-digit code to ${email || "your email"}. Enter it to finish creating your account.`,
  sentDetail: "It usually arrives within a minute. Check spam if you don't see it.",
  confirm: "Confirm email",
  confirmed: "Email confirmed. Account created. Step 1 of 2. Three permissions.",
  resendFailed: "Couldn't send a new code. Check your connection and try again.",
  wrongEmail: "Use a different email",
  // Before sign-up: the instant domain check.
  checking: "Checking the email address.",
  noDomain: (domain: string) => `${domain} doesn't exist. Check the email address.`,
  noMail: (domain: string) => `${domain} can't receive email. Check the email address.`,
  didYouMean: (suggestion: string) => `Did you mean ${suggestion}?`,
  useSuggestion: (suggestion: string) => `Use ${suggestion}`,
};
