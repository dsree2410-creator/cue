import { canHoldInteract, cancelToArmed, startCountdown, tickCountdown } from "./sosMachine.ts";

describe("sosMachine", () => {
  it("starts the countdown at 3", () => {
    expect(startCountdown()).toEqual({ kind: "counting", count: 3 });
  });

  it("counts down 3 -> 2 -> 1 -> calling", () => {
    let phase = startCountdown();
    phase = tickCountdown(phase);
    expect(phase).toEqual({ kind: "counting", count: 2 });
    phase = tickCountdown(phase);
    expect(phase).toEqual({ kind: "counting", count: 1 });
    phase = tickCountdown(phase);
    expect(phase).toEqual({ kind: "calling" });
  });

  it("ticking is a no-op once calling", () => {
    const calling = { kind: "calling" } as const;
    expect(tickCountdown(calling)).toEqual(calling);
  });

  it("ticking is a no-op while armed", () => {
    const armed = { kind: "armed" } as const;
    expect(tickCountdown(armed)).toEqual(armed);
  });

  it("cancels back to armed", () => {
    expect(cancelToArmed()).toEqual({ kind: "armed" });
  });

  it("allows the hold gesture while armed or counting, but not while calling", () => {
    expect(canHoldInteract({ kind: "armed" })).toBe(true);
    expect(canHoldInteract({ kind: "counting", count: 2 })).toBe(true);
    expect(canHoldInteract({ kind: "calling" })).toBe(false);
  });
});
