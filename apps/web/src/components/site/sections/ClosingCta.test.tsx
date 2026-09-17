import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClosingCta } from "./ClosingCta";

describe("ClosingCta", () => {
  it("renders the closing title and links the CTA to the download section", () => {
    render(<ClosingCta />);
    expect(screen.getByRole("heading", { name: "Move with Confidence. Every Step." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download CUE" })).toHaveAttribute("href", "#download");
  });
});
