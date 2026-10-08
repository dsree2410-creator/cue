import { CommandGate, hearsStop, normalise, parseAlternatives, parseCommand } from "./voiceCommands.ts";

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
