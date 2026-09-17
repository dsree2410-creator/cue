import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AdminSession } from "@/lib/api";

const pathnameMock = vi.fn(() => "/super-admin/dashboard");

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock(),
}));

vi.mock("@/app/super-admin/(auth)/actions", () => ({
  signOutAction: vi.fn(),
}));

const admin: AdminSession = {
  userId: "admin-amara",
  fullName: "Amara Dias",
  email: "amara@cue.app",
  role: "super_admin",
  status: "active",
};

describe("Sidebar", () => {
  it("renders every nav item, the signed-in admin's name/role, and initials", async () => {
    const { Sidebar } = await import("./Sidebar");
    render(<Sidebar admin={admin} />);

    for (const label of ["Dashboard", "Recent releases", "Release management", "App users", "Admins"]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByText("Amara Dias")).toBeInTheDocument();
    // "Super admin" also appears in the sidebar's own "Cue / Super admin"
    // brand label, so this admin's role label is the *second* match.
    expect(screen.getAllByText("Super admin")).toHaveLength(2);
    expect(screen.getByText("AD")).toBeInTheDocument();
  });

  it("marks the current route's nav link as the current page", async () => {
    pathnameMock.mockReturnValue("/super-admin/dashboard");
    const { Sidebar } = await import("./Sidebar");
    render(<Sidebar admin={admin} />);

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Admins" })).not.toHaveAttribute("aria-current");
  });

  it("renders an accessible sign-out control", async () => {
    const { Sidebar } = await import("./Sidebar");
    render(<Sidebar admin={admin} />);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});
