import { describe, expect, it } from "vitest";
import { sanitizeCsvCell, toCsv } from "./csv";

describe("sanitizeCsvCell", () => {
  it.each(["=cmd", "+1", "-1", "@SUM(A1)", "\ttab", "\rcarriage"])("prefixes a leading %s with a single quote", (value) => {
    expect(sanitizeCsvCell(value)).toBe(`'${value}`);
  });

  it("leaves an ordinary value untouched", () => {
    expect(sanitizeCsvCell("Amara Dias")).toBe("Amara Dias");
  });
});

describe("toCsv", () => {
  it("quotes a field containing a comma", () => {
    const csv = toCsv(["Name"], [["Dias, Amara"]]);
    expect(csv).toContain('"Dias, Amara"');
  });

  it("escapes internal double quotes by doubling them", () => {
    const csv = toCsv(["Name"], [['Say "hi"']]);
    expect(csv).toContain('"Say ""hi"""');
  });

  it("uses CRLF row endings with a trailing CRLF", () => {
    const csv = toCsv(["A", "B"], [["1", "2"]]);
    expect(csv).toBe("A,B\r\n1,2\r\n");
  });

  it("sanitizes a formula-injection attempt (the quote inside it still gets escaped)", () => {
    const csv = toCsv(["Name"], [['=HYPERLINK("http://evil")']]);
    expect(csv).toBe('Name\r\n"\'=HYPERLINK(""http://evil"")"\r\n');
  });
});
