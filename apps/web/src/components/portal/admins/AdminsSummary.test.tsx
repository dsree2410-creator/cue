import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminsSummary } from "./AdminsSummary";

describe("AdminsSummary", () => {
  it("renders all three counts", () => {
    render(<AdminsSummary counts={{ super_admins: 2, admins: 3, pending_invites: 1 }} />);
    expect(screen.getByText("Super admins")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Admins")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Pending invites")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });
});
