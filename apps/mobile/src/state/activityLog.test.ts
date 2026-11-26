import { activityLog } from "./activityLog.ts";
import { resetAccountState } from "./resetAccountState.ts";

describe("activityLog (M17 in-memory, capped-at-12 session log)", () => {
  afterEach(() => activityLog.__reset());

  it("starts empty", () => {
    expect(activityLog.getAll()).toEqual([]);
  });

  it("pushes newest first", () => {
    activityLog.push({ tone: "safe", title: "Path Clear", detail: "You can continue straight.", time: "9:41" });
    activityLog.push({ tone: "danger", title: "Obstacle Ahead", detail: "Chair detected 2 meters ahead.", time: "9:42" });
    const [first, second] = activityLog.getAll();
    expect(first?.title).toBe("Obstacle Ahead");
    expect(second?.title).toBe("Path Clear");
  });

  it("caps at 12 entries", () => {
    for (let i = 0; i < 15; i++) {
      activityLog.push({ tone: "safe", title: `Alert ${i}`, detail: "detail", time: "9:41" });
    }
    expect(activityLog.getAll()).toHaveLength(12);
    expect(activityLog.getAll()[0]?.title).toBe("Alert 14");
  });

  it("notifies subscribers on push", () => {
    const listener = jest.fn();
    const unsubscribe = activityLog.subscribe(listener);
    activityLog.push({ tone: "safe", title: "Path Clear", detail: "detail", time: "9:41" });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    activityLog.push({ tone: "safe", title: "Path Clear 2", detail: "detail", time: "9:41" });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("resetAccountState (2026-11-23)", () => {
  it("forgets the previous account's log", () => {
    activityLog.push({ tone: "safe", title: "Turn", detail: "Turn right", time: "9:41" });
    expect(activityLog.getAll()).toHaveLength(1);
    resetAccountState();
    expect(activityLog.getAll()).toHaveLength(0);
  });
});
