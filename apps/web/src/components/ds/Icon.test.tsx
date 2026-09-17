import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon } from "./Icon";

describe("Icon", () => {
  it("is hidden from the accessibility tree when no label is given", () => {
    const { container } = render(<Icon name="check" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("aria-label");
  });

  it("exposes an accessible name via role=img when a label is given", () => {
    render(<Icon name="check" label="Granted" />);
    expect(screen.getByRole("img", { name: "Granted" })).toBeInTheDocument();
  });

  it("renders at the requested size", () => {
    const { container } = render(<Icon name="check" size={32} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("width", "32");
    expect(svg).toHaveAttribute("height", "32");
  });
});
