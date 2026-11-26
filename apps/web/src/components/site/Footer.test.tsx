import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Footer } from "./Footer";

describe("Footer", () => {
  it("links to the real /privacy and /terms routes, not in-page anchors", () => {
    render(<Footer />);
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "Terms & Conditions" })).toHaveAttribute("href", "/terms");
  });

  it("links the contact email as a mailto", () => {
    render(<Footer />);
    expect(screen.getByRole("link", { name: "cue213133@gmail.com" })).toHaveAttribute("href", "mailto:cue213133@gmail.com");
  });

  it("renders the copyright line", () => {
    render(<Footer />);
    expect(screen.getByText("© 2026 Cue. All rights reserved.")).toBeInTheDocument();
  });
});
