import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createReleaseDraftActionMock = vi.fn();
const publishReleaseActionMock = vi.fn();
const reissueUploadUrlActionMock = vi.fn();
const discardDraftActionMock = vi.fn();

vi.mock("@/app/super-admin/(portal)/releases/actions", () => ({
  createReleaseDraftAction: (...args: unknown[]) => createReleaseDraftActionMock(...args),
  publishReleaseAction: (...args: unknown[]) => publishReleaseActionMock(...args),
  reissueUploadUrlAction: (...args: unknown[]) => reissueUploadUrlActionMock(...args),
  discardDraftAction: (...args: unknown[]) => discardDraftActionMock(...args),
}));

// Phase 4 (A4): the real upload is a browser XHR PUT (uploadApkDirectly),
// which jsdom doesn't meaningfully execute — mocked here so this test
// exercises AddReleaseModal's own orchestration (create -> upload ->
// publish, and the retry/discard paths), not XHR itself.
const uploadApkDirectlyMock = vi.fn();
vi.mock("./uploadApkDirectly", () => ({
  uploadApkDirectly: (...args: unknown[]) => uploadApkDirectlyMock(...args),
}));

beforeEach(() => {
  createReleaseDraftActionMock.mockReset();
  publishReleaseActionMock.mockReset();
  reissueUploadUrlActionMock.mockReset();
  discardDraftActionMock.mockReset();
  uploadApkDirectlyMock.mockReset().mockResolvedValue(undefined);
});

function fakeApkFile(name = "cue-2.5.0-250.apk"): File {
  return new File([new Uint8Array(10)], name, { type: "application/vnd.android.package-archive" });
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, { versionName = "2.5.0", versionCode = "250" } = {}) {
  await user.type(screen.getByLabelText("Version name"), versionName);
  await user.type(screen.getByLabelText("Version code"), versionCode);
  await user.type(screen.getByLabelText("Release notes"), "Notes.");
  await user.upload(screen.getByLabelText("APK file"), fakeApkFile());
  await user.click(screen.getByRole("button", { name: "Publish release" }));
}

describe("AddReleaseModal", () => {
  it("renders every field from the design (version name/code, APK dropzone, notes, mandatory switch)", async () => {
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={vi.fn()} />);

    expect(screen.getByLabelText("Version name")).toBeInTheDocument();
    expect(screen.getByLabelText("Version code")).toBeInTheDocument();
    expect(screen.getByLabelText("Release notes")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: /Mandatory update/ })).toBeChecked();
    expect(screen.getByText("Drop the signed APK here, or choose a file")).toBeInTheDocument();
  });

  it("shows the chosen file's name once one is selected", async () => {
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={vi.fn()} />);

    await user.upload(screen.getByLabelText("APK file"), fakeApkFile());

    expect(screen.getByText("cue-2.5.0-250.apk")).toBeInTheDocument();
  });

  it("shows the server-returned error when creating the draft fails, without ever uploading", async () => {
    createReleaseDraftActionMock.mockResolvedValueOnce({ error: "version_code 240 must be greater than every existing release version_code" });
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={vi.fn()} />);

    await fillAndSubmit(user, { versionCode: "240" });

    expect(await screen.findByText(/must be greater than every existing/)).toBeInTheDocument();
    expect(uploadApkDirectlyMock).not.toHaveBeenCalled();
  });

  it("creates the draft, uploads the file directly, publishes, then calls onClose", async () => {
    createReleaseDraftActionMock.mockResolvedValueOnce({ release: { id: "r-1", version_name: "2.5.0", version_code: 250, apk_object_key: "k" }, uploadUrl: "https://r2.example/presigned" });
    publishReleaseActionMock.mockResolvedValueOnce({ success: true });
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={onClose} />);

    await fillAndSubmit(user);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(uploadApkDirectlyMock).toHaveBeenCalledWith("https://r2.example/presigned", expect.any(File), expect.any(Function), expect.any(AbortSignal));
    expect(publishReleaseActionMock).toHaveBeenCalledWith("r-1");
  });

  it("offers Retry upload / Discard draft when the direct upload fails", async () => {
    createReleaseDraftActionMock.mockResolvedValueOnce({ release: { id: "r-1", version_name: "2.5.0", version_code: 250, apk_object_key: "k" }, uploadUrl: "https://r2.example/presigned" });
    uploadApkDirectlyMock.mockRejectedValueOnce(new Error("Upload failed — check your connection and try again."));
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={vi.fn()} />);

    await fillAndSubmit(user);

    expect(await screen.findByText("Upload failed — check your connection and try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry upload" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Discard draft" })).toBeInTheDocument();
  });

  it("Retry upload re-issues a URL and retries the upload for the same draft", async () => {
    createReleaseDraftActionMock.mockResolvedValueOnce({ release: { id: "r-1", version_name: "2.5.0", version_code: 250, apk_object_key: "k" }, uploadUrl: "https://r2.example/first" });
    uploadApkDirectlyMock.mockRejectedValueOnce(new Error("Upload failed."));
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={vi.fn()} />);
    await fillAndSubmit(user);
    await screen.findByRole("button", { name: "Retry upload" });

    reissueUploadUrlActionMock.mockResolvedValueOnce({ uploadUrl: "https://r2.example/second" });
    uploadApkDirectlyMock.mockResolvedValueOnce(undefined);
    publishReleaseActionMock.mockResolvedValueOnce({ success: true });

    await user.click(screen.getByRole("button", { name: "Retry upload" }));

    await vi.waitFor(() => expect(publishReleaseActionMock).toHaveBeenCalledWith("r-1"));
    expect(reissueUploadUrlActionMock).toHaveBeenCalledWith("r-1", 10);
    expect(uploadApkDirectlyMock).toHaveBeenLastCalledWith("https://r2.example/second", expect.any(File), expect.any(Function), expect.any(AbortSignal));
  });

  it("Discard draft calls discardDraftAction and resets the form", async () => {
    createReleaseDraftActionMock.mockResolvedValueOnce({ release: { id: "r-1", version_name: "2.5.0", version_code: 250, apk_object_key: "k" }, uploadUrl: "https://r2.example/first" });
    uploadApkDirectlyMock.mockRejectedValueOnce(new Error("Upload failed."));
    discardDraftActionMock.mockResolvedValueOnce({ success: true });
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={vi.fn()} />);
    await fillAndSubmit(user);
    await screen.findByRole("button", { name: "Discard draft" });

    await user.click(screen.getByRole("button", { name: "Discard draft" }));

    await vi.waitFor(() => expect(discardDraftActionMock).toHaveBeenCalledWith("r-1"));
    expect(screen.getByRole("button", { name: "Publish release" })).toBeInTheDocument();
  });

  it("closes on Escape without submitting", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={onClose} />);

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(createReleaseDraftActionMock).not.toHaveBeenCalled();
  });
});
