import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ReleaseListRow } from "@/lib/api";
import { RecentReleasesTable } from "./RecentReleasesTable";

const baseRow: ReleaseListRow = {
  id: "r1",
  version_name: "2.4.0",
  version_code: 240,
  release_notes: "Faster obstacle detection.",
  is_mandatory: false,
  apk_file_name: "cue-2.4.0-240.apk",
  apk_size_bytes: 38.4 * 1024 * 1024,
  state: "published",
  display_status: "live",
  published_at: "2026-09-12T08:50:00Z",
  archived_at: null,
  download_count: 4812,
  total_count: 6,
};

describe("RecentReleasesTable", () => {
  it("renders a row with formatted date, size, downloads, and status", () => {
    render(<RecentReleasesTable rows={[baseRow]} />);
    const row = screen.getByText("2.4.0").closest("tr")!;
    expect(row).toHaveTextContent("240");
    expect(row).toHaveTextContent("12 Sep 2026");
    expect(row).toHaveTextContent("38.4 MB");
    expect(row).toHaveTextContent("4,812");
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("renders em dashes for a draft's unset date and size", () => {
    const draft: ReleaseListRow = { ...baseRow, id: "r2", state: "draft", display_status: "draft", published_at: null, apk_size_bytes: null, download_count: 0 };
    render(<RecentReleasesTable rows={[draft]} />);
    const row = screen.getByText("2.4.0").closest("tr")!;
    expect(row).toHaveTextContent("—");
    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  it("shows the actual fetched count in the subtitle, not a hardcoded 6", () => {
    render(<RecentReleasesTable rows={[baseRow]} />);
    expect(screen.getByText("Last 1 builds")).toBeInTheDocument();
  });

  it("shows an empty state when there are no releases at all", () => {
    render(<RecentReleasesTable rows={[]} />);
    expect(screen.getByText(/No releases have been created yet/)).toBeInTheDocument();
  });
});
