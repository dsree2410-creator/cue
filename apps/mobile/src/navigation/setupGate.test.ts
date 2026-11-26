// AsyncStorage is mocked globally in jest.setup.ts.
import { persistSetupComplete, readSetupComplete } from "./setupGate.ts";

describe("setupGate (M14 per-device setup-complete flag)", () => {
  it("defaults to false when nothing has been persisted", async () => {
    expect(await readSetupComplete()).toBe(false);
  });

  it("persists true once setup finishes", async () => {
    await persistSetupComplete();
    expect(await readSetupComplete()).toBe(true);
  });
});
