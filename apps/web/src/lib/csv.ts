import "server-only";

// W16 — server-side CSV export, formula-injection guarded per OWASP's CSV
// injection guidance: a cell whose value would be interpreted as a formula
// by Excel/Sheets (starts with =, +, -, @, a tab, or a carriage return) is
// prefixed with a single quote so it's forced back to plain text.
const DANGEROUS_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

export function sanitizeCsvCell(value: string): string {
  return DANGEROUS_PREFIXES.some((prefix) => value.startsWith(prefix)) ? `'${value}` : value;
}

function quoteCsvField(value: string): string {
  const sanitized = sanitizeCsvCell(value);
  return /[",\r\n]/.test(sanitized) ? `"${sanitized.replace(/"/g, '""')}"` : sanitized;
}

/** CRLF row endings and a trailing CRLF, matching RFC 4180 — Excel is
 * fussier about non-conforming CSV than most viewers. */
export function toCsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows].map((row) => row.map(quoteCsvField).join(",")).join("\r\n") + "\r\n";
}
