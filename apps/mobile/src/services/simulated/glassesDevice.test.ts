import { SimulatedGlassesDevice } from "./glassesDevice.ts";

describe("SimulatedGlassesDevice", () => {
  it("starts connected", () => {
    const device = new SimulatedGlassesDevice();
    expect(device.getState()).toBe("connected");
  });

  it("search resolves found with the fixed battery percent", async () => {
    jest.useFakeTimers();
    const device = new SimulatedGlassesDevice();
    const promise = device.search();
    jest.advanceTimersByTime(1800);
    await expect(promise).resolves.toEqual({ found: true, batteryPercent: 82 });
    jest.useRealTimers();
  });

  it("connect and disconnect update state and notify subscribers", async () => {
    const device = new SimulatedGlassesDevice();
    const seen: string[] = [];
    const unsubscribe = device.subscribe((state) => seen.push(state));

    await device.disconnect();
    expect(device.getState()).toBe("disconnected");
    await device.connect();
    expect(device.getState()).toBe("connected");
    expect(seen).toEqual(["disconnected", "connected"]);

    unsubscribe();
    await device.disconnect();
    expect(seen).toEqual(["disconnected", "connected"]);
  });
});
