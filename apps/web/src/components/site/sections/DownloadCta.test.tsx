import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PublicRelease } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  publicApi: { getLatestRelease: vi.fn() },
}));

const release: PublicRelease = {
  version_name: "2.4.0",
  version_code: 240,
  release_notes: "Bug fixes",
  apk_size_bytes: 38.4 * 1024 * 1024,
  published_at: "2026-01-01T00:00:00Z",
};

describe("DownloadCta", () => {
  it("links to the version-named APK and shows its size when a release exists", async () => {
    const { publicApi } = await import("@/lib/api");
    vi.mocked(publicApi.getLatestRelease).mockResolvedValue(release);
    const { DownloadCta } = await import("./DownloadCta");

    render(await DownloadCta());

    const link = screen.getByRole("link", { name: "Download CUE" });
    expect(link).toHaveAttribute("href", "/android/cue-2.4.0-240.apk");
    expect(screen.getByText(/38\.4 MB/)).toBeInTheDocument();
  });

  it("shows the W6 unavailable message instead of a broken link when there is no release", async () => {
    const { publicApi } = await import("@/lib/api");
    vi.mocked(publicApi.getLatestRelease).mockResolvedValue(null);
    const { DownloadCta } = await import("./DownloadCta");

    render(await DownloadCta());

    expect(screen.queryByRole("link", { name: "Download CUE" })).not.toBeInTheDocument();
    expect(screen.getByText("A download isn't available yet. Check back soon.")).toBeInTheDocument();
  });
});
