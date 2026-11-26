import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReleaseListRow } from "@/lib/api";
import type { SetReleaseArchivedState } from "@/app/super-admin/(portal)/releases/actions";

const setReleaseArchivedActionMock = vi.fn<(releaseId: string, archived: boolean) => Promise<SetReleaseArchivedState>>();

vi.mock("@/app/super-admin/(portal)/releases/actions", () => ({
  setReleaseArchivedAction: (releaseId: string, archived: boolean) => setReleaseArchivedActionMock(releaseId, archived),
}));

const live: ReleaseListRow = {
  id: "r-live",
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
  total_count: 2,
};

const superseded: ReleaseListRow = {
  ...live,
  id: "r-superseded",
  version_name: "2.3.0",
  version_code: 230,
  display_status: "superseded",
};

const writeTextMock = vi.fn().mockResolvedValue(undefined);

beforeEach(() => {
  setReleaseArchivedActionMock.mockReset();
  writeTextMock.mockClear();
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: writeTextMock },
    writable: true,
    configurable: true,
  });
});

describe("ReleaseManagement", () => {
  it("selects the first row's details by default", async () => {
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[live, superseded]} canArchive={false} />);

    expect(screen.getByText("Release details").closest("div")).toBeInTheDocument();
    // "2.4.0" appears in both the table row and the details panel.
    expect(screen.getAllByText("2.4.0").length).toBeGreaterThanOrEqual(2);
  });

  it("switches the details panel when another row is clicked", async () => {
    const user = userEvent.setup();
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[live, superseded]} canArchive={false} />);

    await user.click(screen.getByText("2.3.0"));

    expect(screen.queryByText("Not yet published")).not.toBeInTheDocument(); // sanity: real published date shows instead
    expect(screen.getAllByText("2.3.0").length).toBeGreaterThanOrEqual(2);
  });

  it("hides the Action column entirely for a non-super-admin", async () => {
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[live]} canArchive={false} />);
    expect(screen.queryByText("Action")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Archive|Restore/ })).not.toBeInTheDocument();
  });

  it("copies the download link and shows transient feedback", async () => {
    // fireEvent, not userEvent — user-event's own clipboard emulation
    // otherwise shadows the navigator.clipboard stub set up above.
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[live]} canArchive={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    expect(writeTextMock).toHaveBeenCalledWith("https://cue-navigation.netlify.app/android/cue-2.4.0-240.apk");
    expect(await screen.findByRole("button", { name: "Copied!" })).toBeInTheDocument();
  });

  it("archives a superseded release without a confirmation dialog", async () => {
    setReleaseArchivedActionMock.mockResolvedValue({});
    const user = userEvent.setup();
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[live, superseded]} canArchive={true} />);

    await user.click(screen.getAllByRole("button", { name: "Archive" })[1]);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(setReleaseArchivedActionMock).toHaveBeenCalledWith("r-superseded", true);
  });

  it("requires confirmation before archiving the Live release, naming what becomes Live next", async () => {
    const user = userEvent.setup();
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[live, superseded]} canArchive={true} />);

    await user.click(screen.getAllByRole("button", { name: "Archive" })[0]);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/version 2\.3\.0 Live instead/)).toBeInTheDocument();
    expect(setReleaseArchivedActionMock).not.toHaveBeenCalled();
  });

  it("only calls the action after confirming the Live-release dialog", async () => {
    setReleaseArchivedActionMock.mockResolvedValue({});
    const user = userEvent.setup();
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[live, superseded]} canArchive={true} />);

    await user.click(screen.getAllByRole("button", { name: "Archive" })[0]);
    await user.click(screen.getByRole("button", { name: "Archive release" }));

    expect(setReleaseArchivedActionMock).toHaveBeenCalledWith("r-live", true);
  });

  it("cancelling the confirmation dialog never calls the action", async () => {
    const user = userEvent.setup();
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[live, superseded]} canArchive={true} />);

    await user.click(screen.getAllByRole("button", { name: "Archive" })[0]);
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByText("Cancel"));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(setReleaseArchivedActionMock).not.toHaveBeenCalled();
  });

  it("shows an empty state when there are no releases", async () => {
    const { ReleaseManagement } = await import("./ReleaseManagement");
    render(<ReleaseManagement rows={[]} canArchive={false} />);
    expect(screen.getByText(/No releases have been created yet/)).toBeInTheDocument();
    expect(screen.queryByText("Release details")).not.toBeInTheDocument();
  });
});
