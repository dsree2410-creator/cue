import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Badge, type BadgeTone } from "./Badge";

const TONES: BadgeTone[] = ["warning", "danger", "safe", "navy", "teal", "neutral"];

describe("Badge", () => {
  it.each(TONES)("renders the %s tone with its own text (never color-only)", (tone) => {
    render(<Badge tone={tone}>Live</Badge>);
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("renders an optional leading icon", () => {
    const { container } = render(<Badge icon="check">Granted</Badge>);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("applies the sm size class", () => {
    render(<Badge size="sm">Small</Badge>);
    expect(screen.getByText("Small").className).toMatch(/size-sm/);
  });
});
