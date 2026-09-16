import { DEMO_ALERTS, type DetectedAlert } from "@/speech/formatAlert.ts";
import { GUIDING_ALERT_INTERVAL_MS } from "@/copy/script.ts";
import { SimulatedDetectionEngine } from "./detectionEngine.ts";

describe("SimulatedDetectionEngine", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("is not guiding before start", () => {
    const engine = new SimulatedDetectionEngine();
    expect(engine.isGuiding()).toBe(false);
  });

  it("delivers every DEMO_ALERTS entry in order, then reports arrival and stops", () => {
    const engine = new SimulatedDetectionEngine();
    const received: DetectedAlert[] = [];
    let arrived = false;

    engine.startGuiding(
      (alert) => received.push(alert),
      () => {
        arrived = true;
      },
    );
    expect(engine.isGuiding()).toBe(true);

    for (let i = 0; i < DEMO_ALERTS.length; i++) {
      jest.advanceTimersByTime(GUIDING_ALERT_INTERVAL_MS);
    }
    expect(received).toEqual(DEMO_ALERTS);
    expect(arrived).toBe(false);
    expect(engine.isGuiding()).toBe(true);

    jest.advanceTimersByTime(GUIDING_ALERT_INTERVAL_MS);
    expect(arrived).toBe(true);
    expect(engine.isGuiding()).toBe(false);
  });

  it("stopGuiding halts further alerts", () => {
    const engine = new SimulatedDetectionEngine();
    const received: DetectedAlert[] = [];
    engine.startGuiding(
      (alert) => received.push(alert),
      () => {},
    );
    jest.advanceTimersByTime(GUIDING_ALERT_INTERVAL_MS);
    expect(received).toHaveLength(1);

    engine.stopGuiding();
    jest.advanceTimersByTime(GUIDING_ALERT_INTERVAL_MS * 5);
    expect(received).toHaveLength(1);
    expect(engine.isGuiding()).toBe(false);
  });

  it("restarting mid-cycle resets the alert index", () => {
    const engine = new SimulatedDetectionEngine();
    const received: DetectedAlert[] = [];
    engine.startGuiding(
      (alert) => received.push(alert),
      () => {},
    );
    jest.advanceTimersByTime(GUIDING_ALERT_INTERVAL_MS * 2);
    expect(received).toHaveLength(2);

    received.length = 0;
    engine.startGuiding(
      (alert) => received.push(alert),
      () => {},
    );
    jest.advanceTimersByTime(GUIDING_ALERT_INTERVAL_MS);
    expect(received).toEqual([DEMO_ALERTS[0]]);
  });

  it("describeAhead returns a one-shot path-clear alert without touching the running index", () => {
    const engine = new SimulatedDetectionEngine();
    const received: DetectedAlert[] = [];
    engine.startGuiding(
      (alert) => received.push(alert),
      () => {},
    );
    jest.advanceTimersByTime(GUIDING_ALERT_INTERVAL_MS);
    expect(received).toEqual([DEMO_ALERTS[0]]);

    expect(engine.describeAhead()).toEqual(DEMO_ALERTS[0]);

    jest.advanceTimersByTime(GUIDING_ALERT_INTERVAL_MS);
    expect(received).toEqual([DEMO_ALERTS[0], DEMO_ALERTS[1]]);
  });
});
