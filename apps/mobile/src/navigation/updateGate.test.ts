// AsyncStorage is mocked globally in jest.setup.ts.
import { persistMandatoryUpdateFlag, readMandatoryUpdateFlag } from "./updateGate.ts";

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
