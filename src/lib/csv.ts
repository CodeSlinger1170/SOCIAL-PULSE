/** Minimal RFC 4180 CSV parser: quoted fields, escaped quotes, CRLF or LF line endings. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field); field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      rows.push(row); row = [];
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

/**
 * Count subscribers in a subscriber export. Requires a header row with an "email" column.
 * Subscribers are unique emails, so repeated rows count once. `duplicates` reports how many were skipped.
 */
export function countSubscribersFromCsv(text: string): { count: number; duplicates: number } {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error("The CSV has no subscriber rows.");
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = header.indexOf("email");
  if (col === -1) throw new Error('The CSV needs a header row with an "email" column.');
  const emails = rows.slice(1).map((r) => (r[col] ?? "").trim().toLowerCase()).filter((e) => e.length > 0);
  const unique = new Set(emails).size;
  return { count: unique, duplicates: emails.length - unique };
}
