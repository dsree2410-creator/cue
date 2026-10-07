import {
  MIN_LINE_CONFIDENCE,
  chooseReading,
  hasDevanagari,
  readingOrder,
  readingText,
  toSpokenSegments,
  voiceFor,
  type OcrBlock,
  type OcrResult,
} from "./textReading.ts";

const block = (text: string, top: number, left: number, opts: { height?: number; width?: number; lines?: string[]; confidence?: number } = {}): OcrBlock => ({
  text,
  frame: { top, left, width: opts.width ?? 200, height: opts.height ?? 40 },
  lines: (opts.lines ?? [text]).map((t) => ({ text: t, confidence: opts.confidence })),
});
const result = (...blocks: OcrBlock[]): OcrResult => ({ text: blocks.map((b) => b.text).join("\n"), blocks });
const texts = (lines: { text: string }[]) => lines.map((l) => l.text);

describe("readingOrder", () => {
  it("reads top to bottom, and left to right within a row", () => {
    const r = result(block("Exit", 300, 50), block("Platform 3", 100, 400), block("Trains to", 105, 50), block("Central", 200, 50));
    expect(texts(readingOrder(r))).toEqual(["Trains to", "Platform 3", "Central", "Exit"]);
  });

  it("keeps each block's own line order", () => {
    const r = result(block("Paracetamol 500 mg\nTwice a day", 50, 20, { height: 80, lines: ["Paracetamol 500 mg", "Twice a day"] }));
    expect(texts(readingOrder(r))).toEqual(["Paracetamol 500 mg", "Twice a day"]);
  });

  it("drops noise and tidies spacing", () => {
    const r = result(block("—", 10, 10), block("  Bus   45  ", 60, 10), block("..", 120, 10));
    expect(texts(readingOrder(r))).toEqual(["Bus 45"]);
  });

  it("drops lines ML Kit itself is unsure of, rather than speaking a guess", () => {
    const r = result(block("PUSH", 10, 10, { confidence: 0.92 }), block("lrnJ0 qx", 60, 10, { confidence: MIN_LINE_CONFIDENCE - 0.1 }));
    expect(texts(readingOrder(r))).toEqual(["PUSH"]);
  });
});

describe("chooseReading: each language from its own recognizer (PS10)", () => {
  it("takes Hindi from the Devanagari pass and English from the Latin pass", () => {
    const latin = result(block("Platform 3", 10, 10), block("Dellee", 60, 10)); // the Latin model's misreading of दिल्ली
    const devanagari = result(block("Plattorm 3", 10, 10), block("दिल्ली", 60, 10)); // the Devanagari model's weaker English
    const r = chooseReading(latin, devanagari);
    expect(r.lines).toEqual([
      { text: "Platform 3", language: "english" },
      { text: "दिल्ली", language: "hindi" },
    ]);
  });

  it("never turns Hindi into Latin letters: a Latin block over Hindi text is dropped", () => {
    const latin = result(block("prvesh nishedh", 100, 100));
    const devanagari = result(block("प्रवेश निषेध", 100, 110));
    expect(chooseReading(latin, devanagari).lines).toEqual([{ text: "प्रवेश निषेध", language: "hindi" }]);
  });

  it("reads English-only text from the Latin pass", () => {
    const r = chooseReading(result(block("PUSH", 10, 10)), result(block("PUSH", 10, 10)));
    expect(r.lines).toEqual([{ text: "PUSH", language: "english" }]);
  });

  it("falls back to the other recognizer if one failed", () => {
    expect(chooseReading(null, result(block("OPEN", 0, 0))).lines).toEqual([{ text: "OPEN", language: "english" }]);
    expect(chooseReading(result(block("OPEN", 0, 0)), null).lines).toEqual([{ text: "OPEN", language: "english" }]);
    expect(chooseReading(null, result(block("खुला", 0, 0))).lines).toEqual([{ text: "खुला", language: "hindi" }]);
  });

  it("reports nothing found rather than guessing", () => {
    expect(chooseReading(result(), result()).lines).toEqual([]);
    expect(chooseReading(null, null).lines).toEqual([]);
  });

  it("drops unsure lines from either pass (what misread Telugu tends to look like)", () => {
    const latin = result(block("Ixo&r Ia", 10, 10, { confidence: 0.2 }));
    const devanagari = result(block("ळठ", 10, 10, { confidence: 0.3 }));
    expect(chooseReading(latin, devanagari).lines).toEqual([]);
  });

  it("recognises Devanagari characters", () => {
    expect(hasDevanagari("नमस्ते")).toBe(true);
    expect(hasDevanagari("Hello")).toBe(false);
    expect(hasDevanagari("నమస్కారం")).toBe(false); // Telugu: unsupported (PS9)
  });
});

describe("speaking each language in its own voice", () => {
  it("groups consecutive lines by language and pauses between lines", () => {
    const segments = toSpokenSegments({
      lines: [
        { text: "Platform 3", language: "english" },
        { text: "Trains to Central!", language: "english" },
        { text: "प्लेटफ़ॉर्म ३", language: "hindi" },
        { text: "Exit", language: "english" },
      ],
    });
    expect(segments).toEqual([
      { text: "Platform 3. Trains to Central!", language: "english" },
      { text: "प्लेटफ़ॉर्म ३।", language: "hindi" },
      { text: "Exit.", language: "english" },
    ]);
    expect(voiceFor("hindi")).toBe("hi-IN");
    expect(voiceFor("english")).toBeUndefined();
  });

  it("joins the text for the screen and the log", () => {
    expect(readingText({ lines: [{ text: "EXIT", language: "english" }, { text: "निकास", language: "hindi" }] })).toBe("EXIT / निकास");
  });
});
