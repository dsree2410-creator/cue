import { parseChoice } from "./search.ts";

describe("parseChoice (step C)", () => {
  it.each([
    ["two", 3, 1],
    ["number 3", 3, 2],
    ["the second one", 3, 1],
    ["go to three", 3, 2],
    ["first", 2, 0],
    ["yes", 1, 0],
    ["ek", 2, 0],
  ])("%s of %d → %d", (said, count, index) => expect(parseChoice(said, count)).toBe(index));

  it.each([
    ["yes", 3],
    ["five", 3],
    ["Apollo Pharmacy", 3],
    ["for me", 3],
  ])("%s of %d → nothing", (said, count) => expect(parseChoice(said, count)).toBeNull());
});
