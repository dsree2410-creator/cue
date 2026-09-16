import { MockUpdateService } from "./updateService.ts";

describe("MockUpdateService", () => {
  it("reports no update available for the none scenario", async () => {
    const service = new MockUpdateService();
    service.scenario = "none";
    const status = await service.getUpdateStatus(10100);
    expect(status.update_available).toBe(false);
    expect(status.update_required).toBe(false);
  });

  it("reports an optional update", async () => {
    const service = new MockUpdateService();
    service.scenario = "optional";
    const status = await service.getUpdateStatus(10000);
    expect(status.update_available).toBe(true);
    expect(status.update_required).toBe(false);
    expect(status.latest?.version_code).toBe(10100);
  });

  it("reports a mandatory update", async () => {
    const service = new MockUpdateService();
    service.scenario = "mandatory";
    const status = await service.getUpdateStatus(10000);
    expect(status.update_available).toBe(true);
    expect(status.update_required).toBe(true);
  });

  it("keeps requiring an update for skipped-mandatory below the skipped version code", async () => {
    const service = new MockUpdateService();
    service.scenario = "skipped-mandatory";
    const status = await service.getUpdateStatus(10000);
    expect(status.update_required).toBe(true);
  });

  it("stops requiring an update for skipped-mandatory once past the skipped version code", async () => {
    const service = new MockUpdateService();
    service.scenario = "skipped-mandatory";
    const status = await service.getUpdateStatus(10060);
    expect(status.update_required).toBe(false);
  });

  it("throws when the check-fails scenario is selected", async () => {
    const service = new MockUpdateService();
    service.scenario = "check-fails";
    await expect(service.getUpdateStatus(10000)).rejects.toThrow();
  });
});
