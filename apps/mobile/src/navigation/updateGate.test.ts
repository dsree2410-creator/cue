import { persistMandatoryUpdateFlag, readMandatoryUpdateFlag } from "./updateGate.ts";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

describe("updateGate (M10 sticky mandatory-update flag)", () => {
  it("defaults to false when nothing has been persisted", async () => {
    expect(await readMandatoryUpdateFlag()).toBe(false);
  });

  it("persists true when a check reports a required update", async () => {
    await persistMandatoryUpdateFlag(true);
    expect(await readMandatoryUpdateFlag()).toBe(true);
  });

  it("clears the flag once a check succeeds and reports no update required", async () => {
    await persistMandatoryUpdateFlag(true);
    await persistMandatoryUpdateFlag(false);
    expect(await readMandatoryUpdateFlag()).toBe(false);
  });
});
