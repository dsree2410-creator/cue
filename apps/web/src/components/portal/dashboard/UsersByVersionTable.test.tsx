import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { VersionDistributionRow } from "@/lib/api";
import { UsersByVersionTable } from "./UsersByVersionTable";

const rows: VersionDistributionRow[] = [
  { version_code: 240, version_name: "2.4.0", user_count: 4, percent_of_monthly_active: 50 },
  { version_code: 220, version_name: "2.2.0", user_count: 1, percent_of_monthly_active: null },
];

describe("UsersByVersionTable", () => {
  it("renders a row per version with its code, user count, and percent", () => {
    render(<UsersByVersionTable rows={rows} />);
    const row = screen.getByText("2.4.0").closest("tr")!;
    expect(row).toHaveTextContent("240");
    expect(row).toHaveTextContent("4");
    expect(row).toHaveTextContent("50%");
  });

  it("renders an em dash for a null percentage rather than 'null%'", () => {
    render(<UsersByVersionTable rows={rows} />);
    const row = screen.getByText("2.2.0").closest("tr")!;
    expect(row).toHaveTextContent("—");
  });

  it("shows an empty state when there are no rows", () => {
    render(<UsersByVersionTable rows={[]} />);
    expect(screen.getByText(/No app activity/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
