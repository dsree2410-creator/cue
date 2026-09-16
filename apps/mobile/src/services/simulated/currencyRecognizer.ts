import type { CurrencyReadResult, CurrencyRecognizer } from "@/services/contracts/simulated.ts";

// Prototype's readNote(): ₹500/₹200/₹100 (low confidence)/₹50, chosen at random.
const NOTES: CurrencyReadResult[] = [
  { amount: "₹500", lowConfidence: false },
  { amount: "₹200", lowConfidence: false },
  { amount: "₹100", lowConfidence: true },
  { amount: "₹50", lowConfidence: false },
];

export class SimulatedCurrencyRecognizer implements CurrencyRecognizer {
  async readNote(): Promise<CurrencyReadResult> {
    const note = NOTES[Math.floor(Math.random() * NOTES.length)]!;
    return { ...note };
  }
}
