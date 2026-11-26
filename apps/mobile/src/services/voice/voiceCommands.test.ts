import { CommandGate, hearsStop, normalise, parseAlternatives, parseCommand, withoutEcho } from "./voiceCommands.ts";

describe("parseCommand", () => {
  it("understands the three commands and common ways of saying them", () => {
    expect(parseCommand("Read text")).toBe("readText");
    expect(parseCommand("read the text.")).toBe("readText");
    expect(parseCommand("Cue, read text please")).toBe("readText");
    expect(parseCommand("Stop")).toBe("stop");
    expect(parseCommand("stop reading")).toBe("stop");
    expect(parseCommand("Repeat")).toBe("repeat");
    expect(parseCommand("say that again")).toBe("repeat");
  });

  it("only counts the whole utterance, never a word inside a sentence", () => {
    expect(parseCommand("the bus stop is ahead")).toBeNull();
    expect(parseCommand("can you read text messages")).toBeNull();
    expect(parseCommand("don't repeat yourself")).toBeNull();
    expect(parseCommand("")).toBeNull();
  });

  it("checks every alternative the recognizer offers", () => {
    expect(parseAlternatives(["red text", "read text"])).toBe("readText");
    expect(parseAlternatives(["hello there"])).toBeNull();
  });

  it("normalises case, punctuation and filler words", () => {
    expect(normalise("  OK Cue,  STOP!  ")).toBe("stop");
  });
});

describe("CommandGate", () => {
  it("treats the same command twice within a moment as one", () => {
    const gate = new CommandGate();
    expect(gate.accept("stop", "stop", 1000, null)).toBe(true);
    expect(gate.accept("stop", "stop", 1800, null)).toBe(false);
    expect(gate.accept("stop", "stop", 3000, null)).toBe(true);
    expect(gate.accept("repeat", "repeat", 3100, null)).toBe(true);
  });

  it("ignores Cue hearing its own voice", () => {
    const gate = new CommandGate();
    // Cue is reading a sign that says STOP: the microphone hears "stop".
    expect(gate.accept("stop", "stop", 1000, "It says: STOP. Look both ways.")).toBe(false);
    // But a real "stop" while Cue reads something else works.
    expect(gate.accept("stop", "stop", 2000, "It says: Platform 3. Trains to Central.")).toBe(true);
  });
});

describe("hearsStop (PS11)", () => {
  it("hears 'stop' anywhere, even mixed with Cue's own reading", () => {
    expect(hearsStop(["platform 3 trains to central stop"], "Platform 3. Trains to Central.")).toBe(true);
    expect(hearsStop(["stop reading"], null)).toBe(true);
    expect(hearsStop(["Ruko"], null)).toBe(true);
    expect(hearsStop(["read text"], null)).toBe(false);
  });

  it("doesn't stop on Cue reading a STOP sign aloud, but does when the user also says it", () => {
    expect(hearsStop(["stop look both ways"], "It says: STOP. Look both ways.")).toBe(false);
    expect(hearsStop(["stop look both ways stop"], "It says: STOP. Look both ways.")).toBe(true);
  });
});

describe("withoutEcho (step C)", () => {
  const PROMPT = "Say the place you want to go to.";
  it.each([
    ["say the place you want to go to bus stop", "bus stop"],
    ["want to go to Apollo Pharmacy", "Apollo Pharmacy"],
    ["Apollo Pharmacy", "Apollo Pharmacy"],
    ["say the place you want to go to", ""],
    // One word that happens to be in the prompt isn't taken off.
    ["place de la gare", "place de la gare"],
  ])("%s → %s", (heard, place) => expect(withoutEcho(heard, PROMPT)).toBe(place));

  it("leaves everything when Cue said nothing", () => expect(withoutEcho("bus stop", null)).toBe("bus stop"));

  // 2026-11-23, found on the phone: "yes" after "Say yes, or tap it, to go there." was dropped as Cue's echo.
  const CHOOSE = "1 place found. 1. KFC, 800 metres. Say yes, or tap it, to go there.";
  it("a short answer made of words Cue just said is kept once Cue has finished speaking", () => {
    expect(withoutEcho("yes", CHOOSE, null)).toBe("yes");
    expect(withoutEcho("one", "Say a number, or tap one, to go there.", null)).toBe("one");
  });
  it("…but is Cue's own voice while Cue is still saying it", () => {
    expect(withoutEcho("yes", CHOOSE, CHOOSE)).toBe("");
  });
  it("Cue's whole prompt picked up after it finished is still an echo", () => {
    expect(withoutEcho("say yes or tap it to go there", CHOOSE, null)).toBe("");
  });
});
