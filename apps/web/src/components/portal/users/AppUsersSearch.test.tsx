import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppUsersSearch } from "./AppUsersSearch";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/super-admin/users",
  useRouter: () => ({ replace: replaceMock }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("AppUsersSearch", () => {
  it("debounces typing into the URL's ?q= param", async () => {
    const user = userEvent.setup();
    render(<AppUsersSearch initialValue="" />);

    await user.type(screen.getByLabelText("Search name or email"), "tharindu");
    expect(replaceMock).not.toHaveBeenCalled();

    await vi.waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/super-admin/users?q=tharindu"), { timeout: 1000 });
  });

  it("removes the q param entirely when cleared", async () => {
    const user = userEvent.setup();
    render(<AppUsersSearch initialValue="tharindu" />);

    await user.clear(screen.getByLabelText("Search name or email"));

    await vi.waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/super-admin/users?"), { timeout: 1000 });
  });
});
