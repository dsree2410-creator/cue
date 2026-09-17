import { describe, expect, it } from "vitest";
import { initialsFor } from "./initials";

describe("initialsFor", () => {
  it("takes the first letter of the first and last word", () => {
    expect(initialsFor("Amara Dias")).toBe("AD");
    expect(initialsFor("  Ravin   Fernando  ")).toBe("RF");
  });

  it("uses the middle name's initial from neither end (first + last only)", () => {
    expect(initialsFor("Ana Maria Silva")).toBe("AS");
  });

  it("falls back to the first two letters of a single-word name", () => {
    expect(initialsFor("Cher")).toBe("CH");
  });

  it("returns an empty string for empty input", () => {
    expect(initialsFor("   ")).toBe("");
  });
});
