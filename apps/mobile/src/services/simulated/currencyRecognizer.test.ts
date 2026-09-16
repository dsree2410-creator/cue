import { SimulatedCurrencyRecognizer } from "./currencyRecognizer.ts";

describe("SimulatedCurrencyRecognizer", () => {
  it("always resolves one of the prototype's four denominations", async () => {
    const recognizer = new SimulatedCurrencyRecognizer();
    const allowed = new Set(["₹500", "₹200", "₹100", "₹50"]);
    for (let i = 0; i < 20; i++) {
      const result = await recognizer.readNote();
      expect(allowed.has(result.amount)).toBe(true);
      expect(typeof result.lowConfidence).toBe("boolean");
    }
  });

  it("flags ₹100 as low confidence, matching the prototype", async () => {
    const recognizer = new SimulatedCurrencyRecognizer();
    const results = await Promise.all(Array.from({ length: 50 }, () => recognizer.readNote()));
    const hundred = results.find((r) => r.amount === "₹100");
    expect(hundred?.lowConfidence).toBe(true);
    const nonHundred = results.filter((r) => r.amount !== "₹100");
    expect(nonHundred.every((r) => r.lowConfidence === false)).toBe(true);
  });
});
