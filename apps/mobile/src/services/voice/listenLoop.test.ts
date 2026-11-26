import { ListenLoop, type Recognizer, type RecognizerResult } from "./listenLoop.ts";
import type { VoiceCommand } from "./voiceCommands.ts";

function fakeRecognizer() {
  let result: (r: RecognizerResult) => void = () => {};
  let end: () => void = () => {};
  let error: (code: string) => void = () => {};
  const recognizer: Recognizer & { starts: string[]; aborts: number } = {
    starts: [],
    aborts: 0,
    start: (o) => {
      recognizer.starts.push(o.lang);
    },
    abort: () => {
      recognizer.aborts += 1;
    },
    onResult: (cb) => ((result = cb), () => {}),
    onEnd: (cb) => ((end = cb), () => {}),
    onError: (cb) => ((error = cb), () => {}),
  };
  return { recognizer, hear: (r: RecognizerResult) => result(r), end: () => end(), fail: (c: string) => error(c) };
}

function setup(cueIsSaying: string | null = null) {
  const fake = fakeRecognizer();
  const commands: VoiceCommand[] = [];
  const timers: { fn: () => void; ms: number }[] = [];
  let clock = 0;
  const loop = new ListenLoop({
    recognizer: fake.recognizer,
    onCommand: (c) => commands.push(c),
    cueIsSaying: () => cueIsSaying,
    now: () => clock,
    setTimer: (fn, ms) => {
      const t = { fn, ms };
      timers.push(t);
      return t;
    },
    clearTimer: (t) => {
      const i = timers.indexOf(t as (typeof timers)[number]);
      if (i >= 0) timers.splice(i, 1);
    },
  });
  const runTimers = () => {
    const due = timers.splice(0);
    due.forEach((t) => t.fn());
    return due.map((t) => t.ms);
  };
  return { ...fake, loop, commands, timers, runTimers, tick: (ms: number) => (clock += ms) };
}

describe("ListenLoop", () => {
  it("starts listening in Indian English and turns final commands into actions", () => {
    const t = setup();
    t.loop.resume();
    expect(t.recognizer.starts).toEqual(["en-IN"]);
    t.hear({ isFinal: true, transcripts: ["Read text"] });
    t.tick(3000);
    t.hear({ isFinal: true, transcripts: ["repeat"] });
    expect(t.commands).toEqual(["readText", "repeat"]);
  });

  it("acts on 'stop' as soon as it's heard, but waits for the finished phrase otherwise", () => {
    const t = setup();
    t.loop.resume();
    t.hear({ isFinal: false, transcripts: ["read text"] }); // might become "read text messages"
    expect(t.commands).toEqual([]);
    t.hear({ isFinal: false, transcripts: ["stop"] });
    expect(t.commands).toEqual(["stop"]);
    t.hear({ isFinal: true, transcripts: ["stop"] }); // same "stop", final result
    expect(t.commands).toEqual(["stop"]);
  });

  it("ignores ordinary speech and Cue's own voice", () => {
    const t = setup("It says: STOP.");
    t.loop.resume();
    t.hear({ isFinal: true, transcripts: ["is this the right bus"] });
    t.hear({ isFinal: false, transcripts: ["stop"] });
    expect(t.commands).toEqual([]);
  });

  it("hears 'stop' inside a sentence mixed with Cue's reading (PS11)", () => {
    const t = setup("Platform 3. Trains to Central.");
    t.loop.resume();
    t.hear({ isFinal: false, transcripts: ["trains to central stop"] });
    expect(t.commands).toEqual(["stop"]);
  });

  it("restarts quickly after an error while Cue is speaking, so 'stop' is still heard (PS11)", () => {
    const t = setup("Platform 3.");
    t.loop.resume();
    t.fail("audio");
    t.fail("audio");
    expect(t.runTimers()).toEqual([250]);
  });

  it("restarts quickly after the recognizer ends on its own", () => {
    const t = setup();
    t.loop.resume();
    t.end();
    expect(t.runTimers()).toEqual([250]);
    expect(t.recognizer.starts).toHaveLength(2);
  });

  it("backs off after repeated errors, and resets once it hears something", () => {
    const t = setup();
    t.loop.resume();
    t.fail("network");
    expect(t.runTimers()).toEqual([1000]);
    t.fail("network");
    expect(t.runTimers()).toEqual([2000]);
    t.fail("network");
    t.runTimers();
    t.fail("network");
    expect(t.runTimers()).toEqual([5000]); // never deaf for long
    t.fail("no-speech"); // silence is normal, not a failure
    expect(t.runTimers()).toEqual([5000]);
    t.hear({ isFinal: true, transcripts: ["hello"] });
    t.end();
    expect(t.runTimers()).toEqual([250]);
  });

  it("falls back to US English if Indian English isn't available on the phone", () => {
    const t = setup();
    t.loop.resume();
    t.fail("language-not-supported");
    t.runTimers();
    expect(t.recognizer.starts).toEqual(["en-IN", "en-US"]);
    expect(t.loop.language).toBe("en-US");
  });

  it("stops trying when listening can't work (no permission, no recognizer)", () => {
    const t = setup();
    t.loop.resume();
    t.fail("not-allowed");
    expect(t.runTimers()).toEqual([]);
    expect(t.loop.stoppedFor).toBe("not-allowed");
  });

  it("pauses (app in the background) and resumes", () => {
    const t = setup();
    t.loop.resume();
    t.loop.pause();
    expect(t.recognizer.aborts).toBe(1);
    t.fail("aborted");
    t.end();
    expect(t.runTimers()).toEqual([]);
    t.loop.resume();
    expect(t.recognizer.starts).toHaveLength(2);
  });

  describe("listening for a place name (step C)", () => {
    it("returns the next thing said, not a command", async () => {
      const t = setup();
      t.loop.resume();
      const heard = t.loop.listenForText(8000);
      t.hear({ isFinal: false, transcripts: ["Apollo"] });
      t.hear({ isFinal: true, transcripts: ["Apollo Pharmacy Dilsukhnagar", "Apollo pharmacy"] });
      await expect(heard).resolves.toBe("Apollo Pharmacy Dilsukhnagar");
      // Back to commands afterwards.
      t.hear({ isFinal: true, transcripts: ["repeat"] });
      expect(t.commands).toEqual(["repeat"]);
    });

    it("treats 'bus stop' as a place, but 'stop' alone as cancel", async () => {
      const t = setup();
      t.loop.resume();
      const place = t.loop.listenForText(8000);
      t.hear({ isFinal: true, transcripts: ["bus stop"] });
      await expect(place).resolves.toBe("bus stop");
      const cancelled = t.loop.listenForText(8000);
      t.tick(3000);
      t.hear({ isFinal: true, transcripts: ["stop"] });
      await expect(cancelled).resolves.toBeNull();
      expect(t.commands).toEqual(["stop"]);
    });

    it("takes Cue's prompt off the front of what it heard (device test, step C)", async () => {
      const t = setup("Say the place you want to go to.");
      t.loop.resume();
      const place = t.loop.listenForText(8000);
      t.hear({ isFinal: true, transcripts: ["say the place you want to go to bus stop"] });
      await expect(place).resolves.toBe("bus stop");
      // …and "stop" glued to the prompt still cancels.
      const cancelled = t.loop.listenForText(8000);
      t.tick(3000);
      t.hear({ isFinal: true, transcripts: ["you want to go to stop"] });
      await expect(cancelled).resolves.toBeNull();
      expect(t.commands).toEqual(["stop"]);
    });

    it("ignores Cue's own prompt, and gives up after the timeout", async () => {
      const t = setup("Say the place you want to go to");
      t.loop.resume();
      const heard = t.loop.listenForText(8000);
      t.hear({ isFinal: true, transcripts: ["say the place"] });
      const due = t.timers.filter((x) => x.ms === 8000);
      expect(due).toHaveLength(1);
      due[0]!.fn();
      await expect(heard).resolves.toBeNull();
    });

    it("is null at once when Cue isn't listening", async () => {
      const t = setup();
      await expect(t.loop.listenForText(8000)).resolves.toBeNull();
    });
  });
});

describe("ListenLoop — online fallback and 'stop guiding' (2026-11-23)", () => {
  function setupOnline(allowOnline: boolean) {
    const fake = fakeRecognizer();
    const modes: boolean[] = [];
    const starts: boolean[] = [];
    const start = fake.recognizer.start;
    fake.recognizer.start = (o) => {
      starts.push(o.onDevice);
      start(o);
    };
    const timers: (() => void)[] = [];
    const commands: VoiceCommand[] = [];
    const loop = new ListenLoop({
      recognizer: fake.recognizer,
      onCommand: (c) => commands.push(c),
      cueIsSaying: () => null,
      allowOnline,
      onModeChange: (m) => modes.push(m),
      setTimer: (fn) => (timers.push(fn), fn),
      clearTimer: () => {},
    });
    const run = () => timers.splice(0).forEach((f) => f());
    return { ...fake, loop, starts, modes, commands, run };
  }

  it("no on-device English model: switches to online recognition instead of going deaf", () => {
    const t = setupOnline(true);
    t.loop.resume();
    t.fail("language-not-supported"); // en-IN
    t.run();
    t.fail("language-not-supported"); // en-US
    t.run();
    expect(t.modes).toEqual([false]);
    expect(t.loop.usingOnDevice).toBe(false);
    expect(t.loop.listening).toBe(true);
    expect(t.starts).toEqual([true, true, false]);
  });

  it("without the fallback allowed, it stops as before", () => {
    const t = setupOnline(false);
    t.loop.resume();
    t.fail("language-not-supported");
    t.run();
    t.fail("language-not-supported");
    expect(t.loop.listening).toBe(false);
    expect(t.loop.stoppedFor).toBe("language-not-supported");
  });

  it("'stop guiding' is its own command, not just 'stop'", () => {
    const t = setupOnline(true);
    t.loop.resume();
    t.hear({ isFinal: true, transcripts: ["stop guiding"] });
    expect(t.commands).toEqual(["stopGuiding"]);
  });

  it("'stop navigation' while a destination is being dictated cancels it and stops guiding", async () => {
    const t = setupOnline(true);
    t.loop.resume();
    const heard = t.loop.listenForText(8000);
    t.hear({ isFinal: true, transcripts: ["stop navigation"] });
    await expect(heard).resolves.toBeNull();
    expect(t.commands).toEqual(["stopGuiding"]);
  });
});

describe("ListenLoop — a spoken place with no final result (2026-11-23)", () => {
  function setupCapture() {
    const fake = fakeRecognizer();
    const timers: (() => void)[] = [];
    const loop = new ListenLoop({
      recognizer: fake.recognizer,
      onCommand: () => {},
      cueIsSaying: () => null,
      setTimer: (fn) => (timers.push(fn), fn),
      clearTimer: (t) => {
        const i = timers.indexOf(t as () => void);
        if (i >= 0) timers.splice(i, 1);
      },
    });
    return { ...fake, loop, timers };
  }

  it("the session ends after only in-progress results: what was heard is the answer", async () => {
    const t = setupCapture();
    t.loop.resume();
    const heard = t.loop.listenForText(8000);
    t.hear({ isFinal: false, transcripts: ["Apollo"] });
    t.hear({ isFinal: false, transcripts: ["Apollo Pharmacy"] });
    t.end();
    await expect(heard).resolves.toBe("Apollo Pharmacy");
  });

  it("the wait runs out after in-progress results: still the answer", async () => {
    const t = setupCapture();
    t.loop.resume();
    const heard = t.loop.listenForText(8000);
    t.hear({ isFinal: false, transcripts: ["railway station"] });
    t.timers.splice(0).forEach((f) => f());
    await expect(heard).resolves.toBe("railway station");
  });

  it("nothing heard at all: null", async () => {
    const t = setupCapture();
    t.loop.resume();
    const heard = t.loop.listenForText(8000);
    t.timers.splice(0).forEach((f) => f());
    await expect(heard).resolves.toBeNull();
  });
});


describe("ListenLoop — choosing a result by voice (2026-11-23)", () => {
  it("'yes' right after Cue said 'Say yes, or tap it' is the answer, not Cue's echo", async () => {
    const fake = fakeRecognizer();
    let saying: string | null = null;
    const loop = new ListenLoop({
      recognizer: fake.recognizer,
      onCommand: () => {},
      cueIsSaying: () => saying,
      cueRecentlySaid: () => "1 place found. 1. KFC, 800 metres. Say yes, or tap it, to go there.",
      setTimer: (fn) => fn,
      clearTimer: () => {},
    });
    loop.resume();
    saying = null; // the prompt has finished
    const heard = loop.listenForText(8000);
    fake.hear({ isFinal: true, transcripts: ["yes", "yas"] });
    await expect(heard).resolves.toBe("yes");
  });
});
