import { describe, expect, it } from "vitest";
import { evaluateUpdate, type ReleaseForUpdateCheck } from "./update.ts";

// Same cases as supabase/tests/006_update_status.sql, so the SQL and
// TypeScript implementations of D3 can never silently disagree.

describe("evaluateUpdate", () => {
  it("no releases: nothing available, nothing required", () => {
    const result = evaluateUpdate(50, []);
    expect(result).toEqual({ updateAvailable: false, updateRequired: false, latest: null });
  });

  const r100: ReleaseForUpdateCheck = { versionCode: 100, isMandatory: false, state: "published" };

  it("installed == latest: no update available or required", () => {
    const result = evaluateUpdate(100, [r100]);
    expect(result.updateAvailable).toBe(false);
    expect(result.updateRequired).toBe(false);
  });

  it("installed above latest: no update available", () => {
    const result = evaluateUpdate(999, [r100]);
    expect(result.updateAvailable).toBe(false);
  });

  it("optional update available, not required", () => {
    const result = evaluateUpdate(50, [r100]);
    expect(result.updateAvailable).toBe(true);
    expect(result.updateRequired).toBe(false);
  });

  it("a mandatory current release forces update_required", () => {
    const mandatory100 = { ...r100, isMandatory: true };
    const result = evaluateUpdate(50, [mandatory100]);
    expect(result.updateRequired).toBe(true);
  });

  it("current optional, but a skipped intermediate release is mandatory: required", () => {
    const r90mandatory: ReleaseForUpdateCheck = { versionCode: 90, isMandatory: true, state: "published" };
    const result = evaluateUpdate(50, [r90mandatory, r100]);
    expect(result.updateAvailable).toBe(true);
    expect(result.updateRequired).toBe(true);
  });

  it("a skipped mandatory release that is archived no longer forces update_required", () => {
    const r90archived: ReleaseForUpdateCheck = { versionCode: 90, isMandatory: true, state: "archived" };
    const result = evaluateUpdate(50, [r90archived, r100]);
    expect(result.updateAvailable).toBe(true);
    expect(result.updateRequired).toBe(false);
  });

  it("draft releases are never considered", () => {
    const draft: ReleaseForUpdateCheck = { versionCode: 200, isMandatory: true, state: "draft" };
    const result = evaluateUpdate(50, [r100, draft]);
    expect(result.latest?.versionCode).toBe(100);
    expect(result.updateRequired).toBe(false);
  });
});
