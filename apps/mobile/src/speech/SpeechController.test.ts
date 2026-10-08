import { SpeechController, type SpeechEngine } from "./SpeechController.ts";
import { formatAlert } from "./formatAlert.ts";

// Manual fake engine: synchronous, calls onDone immediately unless told to
// hold, so tests can assert queue order deterministically without real
// timers driving TTS.
function makeFakeEngine() {
  const spoken: string[] = [];
  let held: (() => void) | null = null;

  const engine: SpeechEngine = {
    speak: (text, { onDone }) => {
      spoken.push(text);
      held = onDone;
    },
    stop: () => {
      held = null;
    },
    getAvailableVoicesAsync: async () => [],
  };

  return {
    engine,
    spoken,
    finishCurrent: () => {
      const cb = held;
      held = null;
      cb?.();
    },
  };
}

describe("SpeechController priorities", () => {
  it("speaks routine items in FIFO order", () => {
    const { engine, spoken, finishCurrent } = makeFakeEngine();
    const controller = new SpeechController(engine);

    controller.speak("First");
    expect(spoken).toEqual(["First"]);
    finishCurrent();

    controller.speak("Second");
    expect(spoken).toEqual(["First", "Second"]);
  });

  it("queues a second routine item behind one already speaking", () => {
    const { engine, spoken, finishCurrent } = makeFakeEngine();
    const controller = new SpeechController(engine);

    controller.speak("First");
    controller.speak("Second");
    expect(spoken).toEqual(["First"]);

    finishCurrent();
    expect(spoken).toEqual(["First", "Second"]);
  });

  it("an emergency interrupts whatever is currently speaking and clears the queue", () => {
    const { engine, spoken } = makeFakeEngine();
    const controller = new SpeechController(engine);

    controller.speak("Routine A");
    controller.speak("Routine B"); // queued behind A
    controller.speak("Calling Priya now.", { priority: "emergency" });

    expect(spoken[spoken.length - 1]).toBe("Calling Priya now.");
  });

  it("a danger alert interrupts in-flight routine speech but preserves emergency", () => {
    const { engine, spoken } = makeFakeEngine();
    const controller = new SpeechController(engine);

    controller.speak("Guiding to Office.");
    controller.speak("Chair detected 2 meters ahead.", { priority: "danger" });

    expect(spoken[spoken.length - 1]).toBe("Chair detected 2 meters ahead.");
  });

  it("drops a stale routine alert instead of reading it late", () => {
    const { engine, spoken, finishCurrent } = makeFakeEngine();
    const controller = new SpeechController(engine);

    controller.speak("Blocking sentence");
    // Queued while "Blocking sentence" is still speaking, with a maxAge
    // that will have elapsed by the time it's dequeued below.
    const realNow = Date.now;
    let now = realNow();
    jest.spyOn(Date, "now").mockImplementation(() => now);

    controller.speak("Stale alert", { maxAgeMs: 10 });
    now += 1000; // older than maxAgeMs by the time the queue is pumped
    finishCurrent();

    expect(spoken).toEqual(["Blocking sentence"]);
    (Date.now as jest.Mock).mockRestore();
  });

  it("speakAlert wraps the sentence with the spatial-tone prefix when enabled", () => {
    const { engine, spoken } = makeFakeEngine();
    const controller = new SpeechController(engine);
    const formatted = formatAlert({ kind: "path-clear", approxDistanceMeters: 20 }, "normal");

    controller.speakAlert(formatted, "normal", { spatialTone: true });
    expect(spoken[0]).toBe('Tone, then: "Path Clear. You can continue straight."');
  });

  it("speakAlert omits the prefix when spatial tone is off", () => {
    const { engine, spoken } = makeFakeEngine();
    const controller = new SpeechController(engine);
    const formatted = formatAlert({ kind: "path-clear", approxDistanceMeters: 20 }, "normal");

    controller.speakAlert(formatted, "normal", { spatialTone: false });
    expect(spoken[0]).toBe('"Path Clear. You can continue straight."');
  });

  it("calls onDone once the sentence has been spoken, and lets it speak next", () => {
    const { engine, spoken, finishCurrent } = makeFakeEngine();
    const controller = new SpeechController(engine);
    const onDone = jest.fn(() => controller.speak("Then this", { priority: "emergency" }));

    controller.speak("Warning first", { priority: "emergency", onDone });
    expect(onDone).not.toHaveBeenCalled();
    finishCurrent();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(spoken).toEqual(["Warning first", "Then this"]);
  });

  it("notifies subscribers of the spoken-line strip with each new sentence", () => {
    const { engine } = makeFakeEngine();
    const controller = new SpeechController(engine);
    const seen: string[] = [];
    controller.subscribe((line) => seen.push(line));

    controller.speak("Signed in. Cue is on, earphones connected. Read aloud is on.");
    expect(seen).toEqual(["Signed in. Cue is on, earphones connected. Read aloud is on."]);
    expect(controller.getLastSpoken()).toBe(seen[0]);
  });
});

describe("SpeechController with TalkBack on (PS12)", () => {
  it("announces through TalkBack normally, but speaks Hindi with its own voice", async () => {
    const { AccessibilityInfo } = jest.requireActual<typeof import("react-native")>("react-native");
    jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(true);
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
    const { engine, spoken } = makeFakeEngine();
    const controller = new SpeechController(engine);
    await Promise.resolve();

    controller.speak("It says:");
    expect(announce).toHaveBeenCalledWith("It says:");
    expect(spoken).toEqual([]);

    controller.stopAll();
    controller.speak("दिल्ली।", { language: "hi-IN", voice: "hi-in-x-hia-local" });
    expect(spoken).toEqual(["दिल्ली।"]);
    jest.restoreAllMocks();
  });
});
