import type { TextReader } from "@/services/contracts/simulated.ts";

// Prototype's aimNext(): "Platform 3. Trains to Central." spoken; the
// on-screen quoted text is "Platform 3 — Trains to Central".
const AIMED_TEXT = "Platform 3 — Trains to Central";

export class SimulatedTextReader implements TextReader {
  async readAimedText(): Promise<string> {
    return AIMED_TEXT;
  }
}
