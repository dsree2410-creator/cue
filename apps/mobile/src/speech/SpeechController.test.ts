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

  it("cancelAutomatic drops camera and route speech, keeps what the user asked for", () => {
    const { engine, spoken, finishCurrent } = makeFakeEngine();
    const controller = new SpeechController(engine);
    controller.speak("Obstacle ahead. Chair.", { priority: "danger", automatic: true });
    controller.speak("Obstacle left. Person.", { priority: "danger", automatic: true });
    controller.speak("In 30 metres, turn right.", { priority: "turn", automatic: true });
    controller.cancelAutomatic();
    controller.speak("Obstacle detection stopped.", { interrupt: true });
    finishCurrent();
    expect(spoken).toEqual(["Obstacle ahead. Chair.", "Obstacle detection stopped."]);
  });

  it("a sentence too late to say tells its owner, so a fresh version can be said (2026-11-23)", async () => {
    const { engine, finishCurrent } = makeFakeEngine();
    const controller = new SpeechController(engine);
    controller.speak("Obstacle ahead.", { priority: "danger" }); // a turn waits behind it
    let now = Date.now();
    jest.spyOn(Date, "now").mockImplementation(() => now);
    const onInterrupted = jest.fn();
    controller.speak("In 30 metres, turn right.", { priority: "turn", maxAgeMs: 10, onInterrupted });
    now += 1000;
    finishCurrent();
    await Promise.resolve();
    expect(onInterrupted).toHaveBeenCalledTimes(1);
    (Date.now as jest.Mock).mockRestore();
  });

  it("speakAlert speaks the title and sentence; only critical hazards are 'danger'", () => {
    const { engine, spoken } = makeFakeEngine();
    const controller = new SpeechController(engine);
    const formatted = formatAlert({ kind: "obstacle", label: "Chair", direction: "left" }, "normal");

    controller.speak("Status line");
    controller.speakAlert(formatted, "normal", { critical: false });
    expect(spoken).toEqual(["Status line"]); // routine waits its turn
    controller.speakAlert(formatted, "normal", { critical: true });
    expect(spoken).toEqual(["Status line", "Obstacle Ahead. Chair ahead, on your left."]); // danger cuts in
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

describe("SpeechController with TalkBack on (final submission)", () => {
  it("speaks everything with Cue's own voice — never through TalkBack announcements, which Android can drop", async () => {
    const { AccessibilityInfo } = jest.requireActual<typeof import("react-native")>("react-native");
    jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(true);
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
    const { engine, spoken, finishCurrent } = makeFakeEngine();
    const controller = new SpeechController(engine);
    await Promise.resolve();

    controller.speak("Starting directions to Office.");
    finishCurrent();
    controller.speak("Chair on your left.", { automatic: true });
    finishCurrent();
    controller.speak("Now, turn left onto MG Road.", { priority: "turn" });
    finishCurrent();
    controller.speak("दिल्ली।", { language: "hi-IN", voice: "hi-in-x-hia-local" });
    expect(spoken).toEqual(["Starting directions to Office.", "Chair on your left.", "Now, turn left onto MG Road.", "दिल्ली।"]);
    expect(announce).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});

describe("SpeechController: Stop, turns and hazards (final submission)", () => {
  /** An engine whose stop() fires the cut sentence's onStopped later, as expo-speech does. */
  function realisticEngine() {
    const spoken: string[] = [];
    const callbacks: { onDone: () => void; onStopped: () => void }[] = [];
    const pendingStops: (() => void)[] = [];
    let playing = 0;
    const engine: SpeechEngine = {
      speak: (text, { onDone, onStopped }) => {
        spoken.push(text);
        callbacks.push({ onDone, onStopped });
        playing += 1;
      },
      stop: () => {
        const last = callbacks[callbacks.length - 1];
        if (last) pendingStops.push(last.onStopped);
        playing = 0;
      },
      getAvailableVoicesAsync: async () => [],
    };
    return {
      engine,
      spoken,
      finishLatest: () => callbacks[callbacks.length - 1]?.onDone(),
      deliverLateStops: () => pendingStops.splice(0).forEach((f) => f()),
      get playing() {
        return playing;
      },
    };
  }

  it("a cut-off sentence's late 'stopped' callback doesn't let a second sentence play over the first", () => {
    const e = realisticEngine();
    const c = new SpeechController(e.engine);
    c.speak("Chair on your left, about 9 feet away.", { automatic: true });
    c.speak("Now, turn left onto MG Road.", { priority: "turn" });
    e.deliverLateStops(); // the chair sentence's onStopped arrives after the turn started
    c.speak("Person ahead.", { automatic: true });
    // The turn is still playing: the person waits instead of starting on top of it.
    expect(e.spoken).toEqual(["Chair on your left, about 9 feet away.", "Now, turn left onto MG Road."]);
    expect(c.currentlySaying()).toBe("Now, turn left onto MG Road.");
    e.finishLatest();
    expect(e.spoken[e.spoken.length - 1]).toBe("Person ahead.");
  });

  it("Stop silences now, and keeps automatic descriptions quiet for a while — but not hazards or turns", () => {
    const e = realisticEngine();
    const c = new SpeechController(e.engine);
    const onDone = jest.fn();
    c.speak("Person straight ahead.", { automatic: true, onDone });
    c.speak("Chair on your right.", { automatic: true });
    c.stopAll({ quietMs: 8000 });
    expect(c.currentlySaying()).toBeNull();
    expect(onDone).toHaveBeenCalled();
    c.speak("Table on your left.", { automatic: true });
    expect(e.spoken).toEqual(["Person straight ahead."]);
    c.speak("Car ahead, blocking the way.", { priority: "danger", automatic: true });
    c.speak("Repeat: 200 metres to Office."); // the user asked
    expect(e.spoken).toEqual(["Person straight ahead.", "Car ahead, blocking the way."]);
    e.finishLatest();
    expect(e.spoken[e.spoken.length - 1]).toBe("Repeat: 200 metres to Office.");
  });

  it("a turn cuts off a routine description and goes ahead of queued ones; a description never cuts a turn", () => {
    const e = realisticEngine();
    const c = new SpeechController(e.engine);
    c.speak("Bench on your left.", { automatic: true });
    c.speak("Bin on your right.", { automatic: true });
    c.speak("In 30 metres, turn left.", { priority: "turn" });
    expect(e.spoken).toEqual(["Bench on your left.", "In 30 metres, turn left."]);
    c.speak("Pole on your right.", { automatic: true });
    expect(c.currentlySaying()).toBe("In 30 metres, turn left.");
    e.finishLatest();
    expect(e.spoken[e.spoken.length - 1]).toBe("Bin on your right.");
  });

  it("a hazard cuts off a turn and tells it, so the turn can be said again", async () => {
    const e = realisticEngine();
    const c = new SpeechController(e.engine);
    const interrupted = jest.fn();
    c.speak("Now, turn left onto MG Road.", { priority: "turn", onInterrupted: interrupted });
    c.speak("Person ahead, about 4 feet, blocking the way.", { priority: "danger" });
    await Promise.resolve();
    expect(interrupted).toHaveBeenCalledTimes(1);
    expect(c.currentlySaying()).toBe("Person ahead, about 4 feet, blocking the way.");
  });

  it("a turn reminder queued from onInterrupted is said right after the hazard, once", async () => {
    const e = realisticEngine();
    const c = new SpeechController(e.engine);
    const remind = () => c.speak("In 20 metres, turn left.", { priority: "turn", onInterrupted: remind });
    c.speak("In 30 metres, turn left.", { priority: "turn", onInterrupted: remind });
    c.speak("Car ahead, blocking the way.", { priority: "danger" });
    await Promise.resolve();
    expect(c.currentlySaying()).toBe("Car ahead, blocking the way.");
    e.finishLatest();
    expect(e.spoken).toEqual(["In 30 metres, turn left.", "Car ahead, blocking the way.", "In 20 metres, turn left."]);
  });

  it("something new the user starts replaces routine speech, not turns or hazards", () => {
    const e = realisticEngine();
    const c = new SpeechController(e.engine);
    c.speak("1. Apollo Pharmacy, 400 metres.");
    c.speak("2. Apollo Pharmacy, 1.8 kilometres.");
    c.speak("Searching for bus stand.", { interrupt: true });
    expect(e.spoken).toEqual(["1. Apollo Pharmacy, 400 metres.", "Searching for bus stand."]);
    e.finishLatest();
    expect(c.currentlySaying()).toBeNull(); // "2." was dropped
    c.speak("In 30 metres, turn left.", { priority: "turn" });
    c.speak("Repeating.", { interrupt: true });
    expect(c.currentlySaying()).toBe("In 30 metres, turn left.");
  });
});
