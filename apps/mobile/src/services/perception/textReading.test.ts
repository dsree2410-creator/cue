import { chooseReading, hasDevanagari, readingOrder, speechLanguageFor, toSpokenText, type OcrBlock, type OcrResult } from "./textReading.ts";

const block = (text: string, top: number, left: number, height = 40, lines?: string[]): OcrBlock => ({
  text,
  frame: { top, left, width: 200, height },
  lines: (lines ?? [text]).map((t) => ({ text: t })),
});
const result = (...blocks: OcrBlock[]): OcrResult => ({ text: blocks.map((b) => b.text).join("\n"), blocks });

describe("readingOrder", () => {
  it("reads top to bottom, and left to right within a row", () => {
    const r = result(block("Exit", 300, 50), block("Platform 3", 100, 400), block("Trains to", 105, 50), block("Central", 200, 50));
    expect(readingOrder(r)).toEqual(["Trains to", "Platform 3", "Central", "Exit"]);
  });

  it("keeps each block's own line order", () => {
    const r = result(block("Paracetamol 500 mg\nTwice a day", 50, 20, 80, ["Paracetamol 500 mg", "Twice a day"]));
    expect(readingOrder(r)).toEqual(["Paracetamol 500 mg", "Twice a day"]);
  });

  it("drops noise and tidies spacing", () => {
    const r = result(block("—", 10, 10), block("  Bus   45  ", 60, 10), block("..", 120, 10));
    expect(readingOrder(r)).toEqual(["Bus 45"]);
  });

  it("finds nothing in an empty result", () => {
    expect(readingOrder({ text: "", blocks: [] })).toEqual([]);
  });
});

describe("chooseReading (English + Hindi)", () => {
  it("uses the Devanagari result when it found Hindi, English beside it included", () => {
    const latin = result(block("Platform 3", 10, 10), block("bka ijgf", 60, 10));
    const devanagari = result(block("Platform 3", 10, 10), block("प्लेटफ़ॉर्म ३", 60, 10));
    const r = chooseReading(latin, devanagari);
    expect(r).toEqual({ lines: ["Platform 3", "प्लेटफ़ॉर्म ३"], language: "hindi" });
    expect(speechLanguageFor(r)).toBe("hi-IN");
  });

  it("uses the Latin result for English-only text", () => {
    const latin = result(block("PUSH", 10, 10));
    const devanagari = result(block("PUSH", 10, 10));
    const r = chooseReading(latin, devanagari);
    expect(r).toEqual({ lines: ["PUSH"], language: "english" });
    expect(speechLanguageFor(r)).toBeUndefined();
  });

  it("falls back to the other recognizer if one failed", () => {
    expect(chooseReading(null, result(block("OPEN", 0, 0)))).toEqual({ lines: ["OPEN"], language: "english" });
    expect(chooseReading(result(block("OPEN", 0, 0)), null)).toEqual({ lines: ["OPEN"], language: "english" });
  });

  it("reports nothing found rather than guessing", () => {
    expect(chooseReading(result(), result())).toEqual({ lines: [], language: "english" });
    expect(chooseReading(null, null)).toEqual({ lines: [], language: "english" });
  });

  it("recognises Devanagari characters", () => {
    expect(hasDevanagari("नमस्ते")).toBe(true);
    expect(hasDevanagari("Hello")).toBe(false);
    // Telugu is a different script; ML Kit cannot read it (PS9).
    expect(hasDevanagari("నమస్కారం")).toBe(false);
  });
});

describe("toSpokenText", () => {
  it("pauses between lines and keeps existing sentence ends", () => {
    expect(toSpokenText({ lines: ["Platform 3", "Trains to Central!"], language: "english" })).toBe("Platform 3. Trains to Central!");
    expect(toSpokenText({ lines: ["प्लेटफ़ॉर्म ३।", "दिल्ली"], language: "hindi" })).toBe("प्लेटफ़ॉर्म ३। दिल्ली.");
  });
});
