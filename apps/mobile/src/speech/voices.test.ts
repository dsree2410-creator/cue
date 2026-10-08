import { hindiVoice, pickHindiVoice, resetVoiceCache } from "./voices.ts";

describe("choosing a Hindi voice (PS11)", () => {
  beforeEach(() => resetVoiceCache());

  it("prefers an installed (offline), enhanced Hindi voice", () => {
    const voices = [
      { identifier: "en-in-x-ene-local", language: "en-IN" },
      { identifier: "hi-in-x-hid-network", language: "hi-IN", quality: "Enhanced" },
      { identifier: "hi-in-x-hia-local", language: "hi-IN", quality: "Enhanced" },
      { identifier: "hi-in-x-hic-local", language: "hi-IN", quality: "Default" },
    ];
    expect(pickHindiVoice(voices)).toEqual({ language: "hi-IN", voice: "hi-in-x-hia-local" });
  });

  it("accepts Android's hi_IN spelling", () => {
    expect(pickHindiVoice([{ identifier: "hi_IN-language", language: "hi_IN" }])).toEqual({ language: "hi_IN", voice: "hi_IN-language" });
  });

  it("reports no Hindi voice rather than falling back to English", () => {
    expect(pickHindiVoice([{ identifier: "en-us-x-sfg-local", language: "en-US" }])).toBeNull();
  });

  it("asks the phone once, but asks again if the voice list wasn't ready", async () => {
    const list = jest.fn().mockResolvedValueOnce([]).mockResolvedValue([{ identifier: "hi-in-x-hia-local", language: "hi-IN" }]);
    expect(await hindiVoice(list)).toBeNull();
    expect(await hindiVoice(list)).toEqual({ language: "hi-IN", voice: "hi-in-x-hia-local" });
    await hindiVoice(list);
    expect(list).toHaveBeenCalledTimes(2);
  });
});
