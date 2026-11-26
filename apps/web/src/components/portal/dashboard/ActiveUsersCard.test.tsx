import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { DashboardMetrics } from "@/lib/api";
import { ActiveUsersCard } from "./ActiveUsersCard";

const activeUsers: DashboardMetrics["active_users"] = {
  daily: { current: 100, previous: 96, percent_change: 0.0417 },
  weekly: { current: 500, previous: 468, percent_change: 0.0684 },
  monthly: { current: 2000, previous: 1795, percent_change: 0.1142 },
};

describe("ActiveUsersCard", () => {
  it("defaults to the monthly window", () => {
    render(<ActiveUsersCard activeUsers={activeUsers} />);
    expect(screen.getByText("2,000")).toBeInTheDocument();
    expect(screen.getByText(/vs last month/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "M" })).toHaveAttribute("aria-pressed", "true");
  });

  it("switches to the daily window on click", async () => {
    const user = userEvent.setup();
    render(<ActiveUsersCard activeUsers={activeUsers} />);

    await user.click(screen.getByRole("button", { name: "D" }));

    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText(/vs yesterday/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "D" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "M" })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows a no-data message instead of a bogus percentage when there's no prior period", () => {
    const noPrior: DashboardMetrics["active_users"] = {
      ...activeUsers,
      monthly: { current: 10, previous: 0, percent_change: null },
    };
    render(<ActiveUsersCard activeUsers={noPrior} />);
    expect(screen.getByText(/No data for the prior period/)).toBeInTheDocument();
  });
});
