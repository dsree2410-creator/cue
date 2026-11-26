import type { UpdateService, UpdateStatus } from "@/services/contracts/backend.ts";

export type UpdateScenario = "none" | "optional" | "mandatory" | "skipped-mandatory" | "check-fails";

/**
 * Switchable scenarios (Section 5) so every update-flow state can be
 * exercised without a real Phase 1 backend: "none" (up to date), "optional"
 * (a newer, non-mandatory release exists), "mandatory" (the current release
 * is mandatory), "skipped-mandatory" (an older mandatory release was
 * skipped — same D3 rule Phase 1's SQL implements), "check-fails" (network
 * error, to exercise M10's offline-keeps-showing-mandatory behavior).
 * `downloadUrl` can point at a local test server to exercise the real
 * download/install path end to end (Section 9).
 */
export class MockUpdateService implements UpdateService {
  scenario: UpdateScenario = "none";
  downloadUrl = "https://cue-navigation.netlify.app/android/cue-1.1.0-10100.apk";

  async getUpdateStatus(installedVersionCode: number): Promise<UpdateStatus> {
    if (this.scenario === "check-fails") {
      throw new Error("Could not check for updates.");
    }

    const latest = {
      version_name: "1.1.0",
      version_code: 10100,
      release_notes: "Faster obstacle detection and clearer voice alerts.",
      apk_size_bytes: 40265318,
      apk_sha256: null,
      published_at: new Date().toISOString(),
    };

    switch (this.scenario) {
      case "none":
        return { update_available: false, update_required: false, latest: installedVersionCode >= latest.version_code ? latest : null };
      case "optional":
        return { update_available: true, update_required: false, latest };
      case "mandatory":
        return { update_available: true, update_required: true, latest };
      case "skipped-mandatory":
        // Mirrors Phase 1's D3 rule: current release (latest) is optional,
        // but an older, still-published mandatory release exists above the
        // installed code, so an update is still required.
        return { update_available: true, update_required: installedVersionCode < 10050, latest };
      default:
        return { update_available: false, update_required: false, latest: null };
    }
  }
}
