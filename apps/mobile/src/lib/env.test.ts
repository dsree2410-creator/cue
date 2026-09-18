// jest.resetModules() + require() (not a static import) is the standard
// Jest pattern for re-evaluating a module's top-level code — SERVICE_MODE
// is computed once at import time, so each scenario needs a fresh module
// instance rather than one shared, memoized value.
/* eslint-disable @typescript-eslint/no-require-imports */

const devFlag = globalThis as unknown as { __DEV__: boolean };

describe("SERVICE_MODE (Phase 4, B1)", () => {
  const originalDev = devFlag.__DEV__;
  const originalEnv = process.env.EXPO_PUBLIC_SERVICE_MODE;

  afterEach(() => {
    devFlag.__DEV__ = originalDev;
    process.env.EXPO_PUBLIC_SERVICE_MODE = originalEnv;
    jest.resetModules();
  });

  it("defaults to 'real' when unset", () => {
    delete process.env.EXPO_PUBLIC_SERVICE_MODE;
    jest.resetModules();
    const { SERVICE_MODE } = require("./env");
    expect(SERVICE_MODE).toBe("real");
  });

  it("allows 'mock' in a dev build", () => {
    devFlag.__DEV__ = true;
    process.env.EXPO_PUBLIC_SERVICE_MODE = "mock";
    jest.resetModules();
    const { SERVICE_MODE } = require("./env");
    expect(SERVICE_MODE).toBe("mock");
  });

  it("throws instead of allowing 'mock' in a release build — mock must be unreachable there", () => {
    devFlag.__DEV__ = false;
    process.env.EXPO_PUBLIC_SERVICE_MODE = "mock";
    jest.resetModules();
    expect(() => require("./env")).toThrow(/must never be reachable/);
  });

  it("treats any value other than 'mock' as 'real', including a typo", () => {
    devFlag.__DEV__ = true;
    process.env.EXPO_PUBLIC_SERVICE_MODE = "mokc";
    jest.resetModules();
    const { SERVICE_MODE } = require("./env");
    expect(SERVICE_MODE).toBe("real");
  });
});
