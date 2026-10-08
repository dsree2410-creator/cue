import { makesSense, plausibleEnglishWord, plausibleHindiWord } from "./textSense.ts";

describe("plausibleEnglishWord (PS14)", () => {
  it.each(["Platform", "EXIT", "exit", "Central", "ATM", "GST", "a", "I", "45", "10:30", "₹50", "5km", "3rd", "24x7", "9am", "A12", "don't", "Rd.", "50%"])(
    "accepts %s",
    (w) => expect(plausibleEnglishWord(w)).toBe(true),
  );

  it.each(["lrnJ0", "qxz", "tHe", "x", "lll", "Bcdfgh", "rnrnrn", "j", "1l1l", "@@"])("rejects %s", (w) => expect(plausibleEnglishWord(w)).toBe(false));
});

describe("plausibleHindiWord (PS14)", () => {
  it.each(["दिल्ली", "प्लेटफ़ॉर्म", "निकास", "प्रवेश", "स्टेशन", "मुंबई", "हिंदी", "अस्पताल", "३", "कृपया", "धन्यवाद"])("accepts %s", (w) =>
    expect(plausibleHindiWord(w)).toBe(true),
  );

  it.each([
    ["a vowel sign with no letter", "िक"],
    ["two vowel signs in a row", "किी"],
    ["a dangling virama", "क्"],
    ["a virama after a vowel", "अ्"],
    ["Latin letters inside", "दिलxी"],
  ])("rejects %s", (_name, w) => expect(plausibleHindiWord(w)).toBe(false));
});

describe("makesSense (PS14)", () => {
  it("keeps real sign text", () => {
    expect(makesSense("Platform 3", "english")).toBe(true);
    expect(makesSense("Trains to Central", "english")).toBe(true);
    expect(makesSense("NO PARKING", "english")).toBe(true);
    expect(makesSense("45", "english")).toBe(true);
    expect(makesSense("प्रवेश निषेध", "hindi")).toBe(true);
    expect(makesSense("दिल्ली मेट्रो स्टेशन", "hindi")).toBe(true);
  });

  it("drops fragments from distant or blurred text", () => {
    expect(makesSense("lrnJ0 qxz tHe", "english")).toBe(false);
    expect(makesSense("x j k", "english")).toBe(false);
    expect(makesSense("िक ्", "hindi")).toBe(false);
    expect(makesSense("1l1 2O0 3l", "english")).toBe(false);
  });

  it("knows units and short forms on labels", () => {
    expect(makesSense("Paracetamol 500 mg", "english")).toBe(true);
    expect(makesSense("Open 24 hrs", "english")).toBe(true);
    expect(makesSense("MRP Rs 45", "english")).toBe(true);
  });

  it("allows one odd word in an otherwise real line", () => {
    expect(makesSense("Gate 4 Departures qx", "english")).toBe(true);
  });

  it("drops long strings of digits (a barcode, a phone number mid-read)", () => {
    expect(makesSense("8 9 0 1 2 3 4 5 6 7", "english")).toBe(false);
  });
});
