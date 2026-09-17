import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AppUserRow } from "@/lib/api";
import { AppUsersTable } from "./AppUsersTable";

vi.mock("next/navigation", () => ({
  usePathname: () => "/super-admin/users",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const rows: AppUserRow[] = [
  {
    user_id: "u1",
    full_name: "Tharindu Jayasuriya",
    email: "tharindu.j@gmail.com",
    last_app_version_name: "2.4.0",
    joined_at: "2026-09-02T00:00:00Z",
    last_active_at: "2026-09-18T01:55:00Z",
  },
];

describe("AppUsersTable", () => {
  it("renders a row with initials, email, version badge, and formatted dates", () => {
    render(<AppUsersTable rows={rows} totalCount={8} query="" />);
    expect(screen.getByText("TJ")).toBeInTheDocument();
    expect(screen.getByText("tharindu.j@gmail.com")).toBeInTheDocument();
    expect(screen.getByText("2.4.0")).toBeInTheDocument();
    expect(screen.getByText("02 Sep 2026")).toBeInTheDocument();
  });

  it("shows a plain count when there's no search query", () => {
    render(<AppUsersTable rows={rows} totalCount={8} query="" />);
    expect(screen.getByText("8 users")).toBeInTheDocument();
  });

  it("shows a match count naming the query when searching", () => {
    render(<AppUsersTable rows={rows} totalCount={1} query="tharindu" />);
    expect(screen.getByText('1 match for "tharindu"')).toBeInTheDocument();
  });

  it("shows the design's no-match copy when a search returns nothing", () => {
    render(<AppUsersTable rows={[]} totalCount={0} query="zzz" />);
    expect(screen.getByText("No user matches that name or email.")).toBeInTheDocument();
  });

  it("renders an em dash for a user with no recorded app version", () => {
    const noVersion: AppUserRow = { ...rows[0], last_app_version_name: null };
    render(<AppUsersTable rows={[noVersion]} totalCount={1} query="" />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
