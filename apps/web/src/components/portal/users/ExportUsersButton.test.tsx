import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExportUsersButton } from "./ExportUsersButton";

describe("ExportUsersButton", () => {
  it("flips its label to 'List exported' after a click, then back", async () => {
    const user = userEvent.setup();
    render(<ExportUsersButton />);

    expect(screen.getByRole("button", { name: "Export user list" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Export user list" }));
    expect(screen.getByRole("button", { name: "List exported" })).toBeInTheDocument();

    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Export user list" })).toBeInTheDocument(), { timeout: 3000 });
  }, 5000);
});
