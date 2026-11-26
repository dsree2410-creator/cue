import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { VersionDistributionRow } from "@/lib/api";
import { VersionDistribution } from "./VersionDistribution";

const rows: VersionDistributionRow[] = [
  { version_code: 240, version_name: "2.4.0", user_count: 4, percent_of_monthly_active: 50 },
  { version_code: 231, version_name: "2.3.1", user_count: 2, percent_of_monthly_active: 25 },
];

describe("VersionDistribution", () => {
  it("renders the top version's share at the donut's center", () => {
    render(<VersionDistribution rows={rows} />);
    expect(screen.getByRole("img", { name: "50% of active users are on version 2.4.0" })).toBeInTheDocument();
    expect(screen.getByText("on 2.4.0")).toBeInTheDocument();
  });

  it("renders a legend row for every version", () => {
    render(<VersionDistribution rows={rows} />);
    expect(screen.getByText("2.4.0")).toBeInTheDocument();
    expect(screen.getByText("2.3.1")).toBeInTheDocument();
  });

  it("renders the total active user count", () => {
    render(<VersionDistribution rows={rows} />);
    expect(screen.getByText("6 active users")).toBeInTheDocument();
  });

  it("shows an empty state instead of a broken chart when there's no data", () => {
    render(<VersionDistribution rows={[]} />);
    expect(screen.getByText(/No app activity/)).toBeInTheDocument();
  });
});
