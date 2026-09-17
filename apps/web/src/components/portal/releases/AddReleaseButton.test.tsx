import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/super-admin/(portal)/releases/actions", () => ({
  createAndPublishReleaseAction: vi.fn().mockResolvedValue({}),
}));

describe("AddReleaseButton", () => {
  it("opens the modal on click and closes it via Cancel", async () => {
    const user = userEvent.setup();
    const { AddReleaseButton } = await import("./AddReleaseButton");
    render(<AddReleaseButton />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add new release" }));
    expect(screen.getByRole("dialog", { name: "Add new release" })).toBeInTheDocument();

    await user.click(screen.getByText("Cancel"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
