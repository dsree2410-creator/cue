import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MetricCard } from "./MetricCard";

describe("MetricCard", () => {
  it("renders the label, value, and caption", () => {
    render(<MetricCard label="Total downloads" value="126" caption="All-time" />);
    expect(screen.getByText("Total downloads")).toBeInTheDocument();
    expect(screen.getByText("126")).toBeInTheDocument();
    expect(screen.getByText("All-time")).toBeInTheDocument();
  });

  it("renders no caption element when none is given", () => {
    const { container } = render(<MetricCard label="Version code" value="240" />);
    expect(container.querySelectorAll("span")).toHaveLength(2);
  });
});
