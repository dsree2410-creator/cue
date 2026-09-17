import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Hero } from "./Hero";

describe("Hero", () => {
  it("renders the title and download CTA linking to the download section", () => {
    render(<Hero />);
    expect(screen.getByRole("heading", { level: 1, name: "Guiding Your Every Step." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download Cue on Android" })).toHaveAttribute("href", "#download");
  });

  it("renders no placeholder text in the empty image slot (W4)", () => {
    const { container } = render(<Hero />);
    expect(container.textContent).not.toMatch(/drop a photo|coming soon|placeholder/i);
  });
});
