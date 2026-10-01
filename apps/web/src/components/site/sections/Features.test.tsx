import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Features } from "./Features";

describe("Features", () => {
  it("renders the three feature cards with their titles", () => {
    render(<Features />);
    expect(screen.getByRole("heading", { level: 2, name: "Key features" })).toBeInTheDocument();
    for (const title of ["Obstacle Detection", "Voice Alerts", "Location Awareness"]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3);
  });

  it("does not advertise currency recognition", () => {
    render(<Features />);
    expect(screen.queryByText(/currency/i)).toBeNull();
  });
});
