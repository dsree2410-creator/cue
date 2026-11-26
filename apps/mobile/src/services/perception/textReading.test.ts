import {
  MIN_HINDI_LINE_CONFIDENCE,
  MIN_LINE_CONFIDENCE,
  chooseReading,
  cleanLine,
  photoSizeFor,
  readingScore,
  hasDevanagari,
  mergeCloseUp,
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
  it("groups consecutive English lines, speaks Hindi line by line, and pauses between lines", () => {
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
    expect(
      toSpokenSegments({
        lines: [
          { text: "दिल्ली", language: "hindi" },
          { text: "मुंबई", language: "hindi" },
        ],
      }),
    ).toEqual([
      { text: "दिल्ली।", language: "hindi" },
      { text: "मुंबई।", language: "hindi" },
    ]);
    expect(voiceFor("hindi")).toBe("hi-IN");
    expect(voiceFor("english")).toBeUndefined();
  });

  it("joins the text for the screen and the log", () => {
    expect(readingText({ lines: [{ text: "EXIT", language: "english" }, { text: "निकास", language: "hindi" }] })).toBe("EXIT / निकास");
  });
});

describe("reading only the main text (PS11)", () => {
  const photo = { width: 1000, height: 1600 };
  // A block of `lines` lines, each `size` px tall, centred at (cx, cy).
  const at = (text: string, cx: number, cy: number, size: number, lines = 1): OcrBlock => {
    const height = size * lines;
    const width = 300;
    return {
      text,
      frame: { left: cx - width / 2, top: cy - height / 2, width, height },
      lines: Array.from({ length: lines }, (_, i) => ({
        text: lines === 1 ? text : `${text} ${i + 1}`,
        frame: { left: cx - width / 2, top: cy - height / 2 + i * size, width, height: size },
      })),
    };
  };

  it("keeps the big text in the middle and drops small print and background text", () => {
    const latin = result(
      at("PHARMACY", 500, 800, 90), // the sign the user points at
      at("Open 9 to 9", 500, 900, 60), // its own second line, a bit smaller: kept
      at("Licence no. 44/2021", 500, 980, 20), // fine print: dropped
      at("SALE 50%", 950, 100, 80), // a poster at the edge of the view: dropped
    );
    expect(texts(chooseReading(latin, null, photo).lines)).toEqual(["PHARMACY", "Open 9 to 9"]);
  });

  it("reads a page of evenly sized print whole", () => {
    const latin = result(at("Take one tablet", 500, 700, 30, 3), at("after food", 500, 820, 30, 2));
    expect(chooseReading(latin, null, photo).lines).toHaveLength(5);
  });

  it("without the photo's size, still prefers the biggest text", () => {
    const latin = result(at("EXIT", 500, 800, 100), at("Fire door keep shut", 500, 950, 25));
    expect(texts(chooseReading(latin, null, null).lines)).toEqual(["EXIT"]);
  });

  it("keeps everything when all of it is off-centre (still what the user pointed at)", () => {
    const latin = result(at("Gate 4", 60, 60, 50));
    expect(texts(chooseReading(latin, null, photo).lines)).toEqual(["Gate 4"]);
  });

  it("works on mixed Hindi and English main text", () => {
    const latin = result(at("Platform 3", 500, 760, 70), at("small notice", 500, 1100, 20));
    const devanagari = result(at("प्लेटफ़ॉर्म ३", 500, 860, 70));
    expect(chooseReading(latin, devanagari, photo).lines).toEqual([
      { text: "Platform 3", language: "english" },
      { text: "प्लेटफ़ॉर्म ३", language: "hindi" },
    ]);
  });

  it("matches the photo's orientation to ML Kit's coordinates, or skips centre filtering", () => {
    const r = result(at("X", 1400, 500, 50));
    // Coordinates run past the width: the photo is the other way round.
    expect(photoSizeFor([r], { width: 1000, height: 1600 })).toEqual({ width: 1600, height: 1000 });
    expect(photoSizeFor([r], { width: 100, height: 100 })).toBeNull();
    expect(photoSizeFor([r], null)).toBeNull();
  });

  it("needs more certainty for Hindi lines than English ones", () => {
    const devanagari = result(block("दिल्ली", 10, 10, { confidence: MIN_HINDI_LINE_CONFIDENCE - 0.05 }));
    const latin = result(block("Delhi", 300, 10, { confidence: MIN_HINDI_LINE_CONFIDENCE - 0.05 }));
    expect(chooseReading(latin, devanagari).lines).toEqual([{ text: "Delhi", language: "english", confidence: MIN_HINDI_LINE_CONFIDENCE - 0.05 }]);
  });
});

describe("making recognized text speakable (PS12)", () => {
  it("restores the Hindi full stop that OCR reads as a bar or the letter I", () => {
    expect(cleanLine("प्रवेश निषेध |", "hindi")).toBe("प्रवेश निषेध।");
    expect(cleanLine("प्रवेश निषेध I यहाँ", "hindi")).toBe("प्रवेश निषेध। यहाँ");
  });

  it("drops lone vowel signs and stray single Latin letters inside Hindi", () => {
    expect(cleanLine("दिल्ली ि x स्टेशन", "hindi")).toBe("दिल्ली स्टेशन");
  });

  it("keeps real numbers and English words beside Hindi", () => {
    expect(cleanLine("प्लेटफ़ॉर्म 1 Metro", "hindi")).toBe("प्लेटफ़ॉर्म 1 Metro");
  });

  it("removes symbols a voice would read out by name, in any language", () => {
    expect(cleanLine("EXIT | * Gate 4 #", "english")).toBe("EXIT Gate 4");
  });

  it("composes Hindi into NFC so the voice sees whole letters", () => {
    const decomposed = "क़"; // क + nukta
    expect(cleanLine(decomposed, "hindi")).toBe(decomposed.normalize("NFC"));
  });

  it("drops single words ML Kit was unsure of, keeping the rest of the line", () => {
    const devanagari: OcrResult = {
      text: "नई दिल्ली क्ष्ज्ञ स्टेशन",
      blocks: [
        {
          text: "नई दिल्ली क्ष्ज्ञ स्टेशन",
          frame: { top: 0, left: 0, width: 300, height: 40 },
          lines: [
            {
              text: "नई दिल्ली क्ष्ज्ञ स्टेशन",
              confidence: 0.8,
              elements: [
                { text: "नई", confidence: 0.9 },
                { text: "दिल्ली", confidence: 0.9 },
                { text: "क्ष्ज्ञ", confidence: 0.2 },
                { text: "स्टेशन", confidence: 0.85 },
              ],
            },
          ],
        },
      ],
    };
    expect(chooseReading(null, devanagari).lines).toEqual([{ text: "नई दिल्ली स्टेशन", language: "hindi", confidence: 0.8 }]);
  });
});

describe("one piece of text (PS13)", () => {
  const photo = { width: 1000, height: 1000 };
  const at = (text: string, left: number, top: number, size: number): OcrBlock => ({
    text,
    frame: { left, top, width: 300, height: size },
    lines: [{ text, frame: { left, top, width: 300, height: size } }],
  });

  it("keeps the main text and the lines right next to it, not a second sign elsewhere", () => {
    const latin = result(
      at("NO PARKING", 350, 400, 60), // the sign pointed at
      at("Tow away zone", 350, 470, 50), // its next line
      at("BUS STOP", 650, 860, 55), // another sign, same size, further down: left out
    );
    expect(texts(chooseReading(latin, null, photo, { cropped: true }).lines)).toEqual(["NO PARKING", "Tow away zone"]);
  });

  it("reads a paragraph whole: each line touches the next", () => {
    const latin = result(at("Take one tablet", 100, 100, 30), at("twice a day", 100, 140, 30), at("after food", 100, 180, 30));
    expect(chooseReading(latin, null, photo, { cropped: true }).lines).toHaveLength(3);
  });

  it("scores readings by confident text, to pick the better of two photos", () => {
    const sure = { lines: [{ text: "दिल्ली", language: "hindi" as const, confidence: 0.9 }] };
    const unsure = { lines: [{ text: "दिलली", language: "hindi" as const, confidence: 0.5 }] };
    expect(readingScore(sure)).toBeGreaterThan(readingScore(unsure));
    expect(readingScore({ lines: [] })).toBe(0);
  });
});

describe("far text: the enlarged middle of the box (PS14)", () => {
  // The close-up is the middle of a 1000×800 cut-out (left 250, top 200), drawn twice as big.
  const at = { left: 250, top: 200, scale: 2, width: 1000, height: 800 };

  it("moves close-up text back to where it is in the cut-out", () => {
    const merged = mergeCloseUp(result(), result(block("PLATFORM 3", 300, 100, { width: 400, height: 80 })), at)!;
    expect(merged.blocks[0]!.frame).toEqual({ left: 300, top: 350, width: 200, height: 40 });
    expect(merged.blocks[0]!.lines[0]!.text).toBe("PLATFORM 3");
  });

  it("replaces the blurry full-view reading of the same sign with the sharp one", () => {
    const blurry = block("PLATF0RM", 350, 300, { width: 200, height: 40 });
    const elsewhere = block("Exit", 20, 20);
    const merged = mergeCloseUp(result(blurry, elsewhere), result(block("PLATFORM 3", 300, 100, { width: 400, height: 80 })), at)!;
    expect(merged.blocks.map((b) => b.text)).toEqual(["Exit", "PLATFORM 3"]);
  });

  it("drops close-up text cut by its edge (the full view has it whole)", () => {
    const cut = block("Departures", 300, 0, { width: 300, height: 80 });
    const whole = block("Departures", 350, 200, { width: 300, height: 40 });
    const merged = mergeCloseUp(result(whole), result(cut), at)!;
    expect(merged.blocks.map((b) => b.text)).toEqual(["Departures"]);
    expect(merged.blocks[0]!.frame!.left).toBe(200);
  });

  it("keeps the full view when the close-up found nothing or failed", () => {
    const full = result(block("Exit", 20, 20));
    expect(mergeCloseUp(full, null, at)).toBe(full);
    expect(mergeCloseUp(null, result(block("EXIT", 300, 100)), at)!.blocks).toHaveLength(1);
  });
});
