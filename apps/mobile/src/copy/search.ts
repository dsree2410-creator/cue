// Step C: finding places by name or address (Start guiding screen).
import { spokenDistance } from "@/services/navigation/routeSpeech.ts";

export const searchCopy = {
  findButton: "Find places",
  sayPlace: "Say the place you want to go to.",
  noVoice: "Voice search needs the microphone. Type the place instead, then tap Find places.",
  notHeard: "Didn't hear a place. Tap Say a destination to try again, or type it.",
  noMicrophone: "Cue needs the microphone to hear you. Allow it in Cue's settings, or type the place.",
  searching: (query: string) => `Searching for ${query}.`,
  noneFound: (query: string) => `Couldn't find ${query}. Try another name, or add the area, like "Apollo Pharmacy Dilsukhnagar".`,
  unavailable: "Place search isn't available right now. Check the internet, or pick a saved place.",
  notConfigured: "Place search isn't set up yet. Pick a saved place.",
  resultsHeading: "Found nearby",
  savedHeading: "Your places",
  /** Read out first, as its own sentence; "stop" skips the rest of the list. */
  foundHeader: (count: number) => (count === 1 ? "1 place found." : `${count} places found. Say stop to skip the list.`),
  /** One result, short: "2. Apollo Pharmacy, 400 metres." The area only when two results share a name. */
  result: (n: number, name: string, area: string | null, meters: number | null) =>
    `${n}. ${name}${area ? `, ${area}` : ""}${meters !== null ? `, ${spokenDistance(meters)}` : ""}.`,
  choose: (count: number) => (count === 1 ? "Say yes, or tap it, to go there." : "Say a number, or tap one, to go there."),
  detail: (address: string, meters: number | null) => [address, meters !== null ? spokenDistance(meters) : null].filter(Boolean).join(" · "),
  saveButton: "Save",
  saveLabel: (name: string, address: string) => `Save ${name}${address ? `, ${address},` : ""} to your places`,
  saved: (name: string) => `Saved ${name} to your places.`,
  saveFailed: "Couldn't save it. You may already have 20 places.",
  pickAgain: "Tap a place, or say a destination again.",
};

// Only unambiguous words: "to", "for", "do" are left out ("go to three" is three, not two).
const NUMBER_WORDS: Record<string, number> = {
  one: 1, first: 1, ek: 1, yes: 1, yeah: 1, haan: 1,
  two: 2, second: 2,
  three: 3, third: 3, teen: 3,
  four: 4, fourth: 4, char: 4,
  five: 5, fifth: 5, paanch: 5,
};

/** Which result was chosen ("two", "number 2", "the second one", "yes" for a single result), or null. */
export function parseChoice(said: string, count: number): number | null {
  const words = said.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  for (const w of words) {
    const n = /^\d+$/.test(w) ? Number(w) : NUMBER_WORDS[w];
    if (n === undefined) continue;
    // "yes" only makes sense when there is a single result.
    if ((w === "yes" || w === "yeah" || w === "haan") && count !== 1) continue;
    if (n >= 1 && n <= count) return n - 1;
  }
  return null;
}
