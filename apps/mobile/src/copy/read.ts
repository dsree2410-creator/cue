// Text recognition (PS9, PS10) — new screen, not in the design bundle; proposed
// copy pending the product owner's approval. Cue reads English and Hindi
// only: ML Kit has no Telugu model, and Cue must never imply it read text
// it could not.

export const readCopy = {
  homeButton: "Text recognition",
  opening: "Text recognition.",
  title: "Text recognition",
  intro: "Point the camera at a sign, a label or a page, near or far, with the text in the white box. Cue zooms in on the middle of the box for distant signs, reads the main text there, and skips small print, background and anything that isn't real words. Tap Read text, or tap the camera. From any screen you can also say \"Read text\", \"Stop\" or \"Repeat\".",
  spokenIntro: "Text recognition. Point the camera at the text, near or far, keeping it in the middle, then tap Read text, or just say Read text.",
  languages: "Reads English and Hindi. Telugu is not supported yet.",
  readButton: "Read text",
  readAgain: "Read again",
  stop: "Stop reading",
  repeat: "Repeat",
  reading: "Reading.",
  readingStatus: "Reading the text…",
  readPrefix: "It says:",
  // Spoken in English before the text; the text itself is then spoken in its own language's voice (PS10).
  saysPrefix: "It says:",
  // PS11: said instead of letting an English voice read Hindi as gibberish.
  noHindiVoice:
    "There is Hindi text here, but this phone has no Hindi voice. To hear it, add Hindi in your phone's Settings, under Text-to-speech, Google, Install voice data.",
  // PS12: tells a voice problem from a recognition problem.
  testHindiVoice: "Test Hindi voice",
  testHindiVoiceHint: "Plays a short, correctly written Hindi sentence.",
  nothingToRepeat: "There's no text to repeat yet. Say Read text first.",
  nothingFound: "I can't find any text. Move a little closer, hold still, and try again.",
  tooDark: "It's too dark to read. Find more light and try again.",
  failed: "Couldn't read the text. Try again.",
  unavailable: "Text recognition needs the Cue app build. It isn't available in this preview.",
  noCamera: "Cue needs the camera to read text. Allow camera access in your phone's settings.",
  cameraFailed: "The camera could not start.",
  logTitle: "Text Read",
  logNothing: "No Text Found",
} as const;
