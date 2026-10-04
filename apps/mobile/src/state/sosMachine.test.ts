import { cancelToArmed, holdMsFor, nextContactIndex, nextSelectionIndex, startCountdown, tickCountdown } from "./sosMachine.ts";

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

  it("starts a longer countdown when asked", () => {
    expect(startCountdown(10)).toEqual({ kind: "counting", count: 10 });
  });

  it("needs a 2-second hold to arm or cancel, and 3 seconds to leave once calling", () => {
    expect(holdMsFor({ kind: "armed" })).toBe(2000);
    expect(holdMsFor({ kind: "counting", count: 2 })).toBe(2000);
    expect(holdMsFor({ kind: "calling" })).toBe(3000);
  });

  it("walks the contacts in priority order and stops after the last", () => {
    expect(nextContactIndex(0, 4)).toBe(1);
    expect(nextContactIndex(2, 4)).toBe(3);
    expect(nextContactIndex(3, 4)).toBeNull();
    expect(nextContactIndex(0, 1)).toBeNull();
  });

  it("before calling, switches through the contacts and wraps back to priority 1", () => {
    expect(nextSelectionIndex(0, 3)).toBe(1);
    expect(nextSelectionIndex(1, 3)).toBe(2);
    expect(nextSelectionIndex(2, 3)).toBe(0);
    expect(nextSelectionIndex(0, 1)).toBeNull();
    expect(nextSelectionIndex(0, 0)).toBeNull();
  });
});
