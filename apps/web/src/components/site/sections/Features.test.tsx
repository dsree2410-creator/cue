import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Features } from "./Features";

describe("Features", () => {
  it("renders all four feature cards with their titles", () => {
    render(<Features />);
    expect(screen.getByRole("heading", { level: 2, name: "Key features" })).toBeInTheDocument();
    for (const title of ["Obstacle Detection", "Voice Alerts", "Location Awareness", "Currency Recognition"]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }
  });
});
