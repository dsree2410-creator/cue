import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { About } from "./About";

describe("About", () => {
  it("renders the section heading and body copy", () => {
    render(<About />);
    expect(screen.getByRole("heading", { name: "Smart Assistance. Greater Independence." })).toBeInTheDocument();
    expect(screen.getByText(/A camera reads the space ahead/)).toBeInTheDocument();
  });
});
