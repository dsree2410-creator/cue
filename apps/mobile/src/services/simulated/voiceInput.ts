import type { VoiceInput } from "@/services/contracts/simulated.ts";

/**
 * M5: no native speech recognition module in Phase 2. Always resolves
 * "Office", exactly as the prototype's voiceSearch() does. See
 * docs/decisions.md M5 for the evaluated real library
 * (@react-native-voice/voice) recommended for a future phase.
 */
export class SimulatedVoiceInput implements VoiceInput {
  async listenOnce(): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return "Office";
  }
}
