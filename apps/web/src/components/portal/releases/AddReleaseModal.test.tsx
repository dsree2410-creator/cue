import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CreateReleaseState } from "@/app/super-admin/(portal)/releases/actions";

const createAndPublishReleaseActionMock = vi.fn<(prev: CreateReleaseState, formData: FormData) => Promise<CreateReleaseState>>();

vi.mock("@/app/super-admin/(portal)/releases/actions", () => ({
  createAndPublishReleaseAction: (prev: CreateReleaseState, formData: FormData) => createAndPublishReleaseActionMock(prev, formData),
}));

beforeEach(() => {
  createAndPublishReleaseActionMock.mockReset();
});

function fakeApkFile(name = "cue-2.5.0-250.apk"): File {
  return new File([new Uint8Array(10)], name, { type: "application/vnd.android.package-archive" });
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

  it("shows the server-returned error after a failed submission", async () => {
    createAndPublishReleaseActionMock.mockResolvedValueOnce({ error: "version_code 240 must be greater than every existing release version_code" });
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Version name"), "2.4.0");
    await user.type(screen.getByLabelText("Version code"), "240");
    await user.type(screen.getByLabelText("Release notes"), "Notes.");
    await user.upload(screen.getByLabelText("APK file"), fakeApkFile());
    await user.click(screen.getByRole("button", { name: "Publish release" }));

    expect(await screen.findByText(/must be greater than every existing/)).toBeInTheDocument();
  });

  it("calls onClose once the action reports success", async () => {
    createAndPublishReleaseActionMock.mockResolvedValueOnce({ success: true });
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={onClose} />);

    await user.type(screen.getByLabelText("Version name"), "2.5.0");
    await user.type(screen.getByLabelText("Version code"), "250");
    await user.type(screen.getByLabelText("Release notes"), "Notes.");
    await user.upload(screen.getByLabelText("APK file"), fakeApkFile());
    await user.click(screen.getByRole("button", { name: "Publish release" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("closes on Escape without submitting", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { AddReleaseModal } = await import("./AddReleaseModal");
    render(<AddReleaseModal onClose={onClose} />);

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(createAndPublishReleaseActionMock).not.toHaveBeenCalled();
  });
});
