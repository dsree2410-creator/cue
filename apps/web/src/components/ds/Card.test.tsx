import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card, type CardTone } from "./Card";

const TONES: CardTone[] = ["default", "sunken", "brand", "teal", "accent"];

describe("Card", () => {
  it.each(TONES)("renders the %s tone class and its children", (tone) => {
    render(<Card tone={tone}>Card content</Card>);
    const card = screen.getByText("Card content");
    expect(card).toBeInTheDocument();
    expect(card.className).toMatch(new RegExp(`tone-${tone}`));
  });

  it("applies the interactive hover-lift class when interactive", () => {
    render(<Card interactive>Content</Card>);
    expect(screen.getByText("Content").className).toMatch(/interactive/);
  });

  it("does not apply the interactive class by default", () => {
    render(<Card>Content</Card>);
    expect(screen.getByText("Content").className).not.toMatch(/interactive/);
  });
});
