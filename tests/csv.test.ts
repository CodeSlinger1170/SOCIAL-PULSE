import { describe, expect, it } from "vitest";
import { countSubscribersFromCsv, parseCsv } from "@/lib/csv";

describe("parseCsv", () => {
  it("handles quoted commas, escaped quotes, and CRLF", () => {
    expect(parseCsv('a,b\r\n"x,y","say ""hi"""\r\n')).toEqual([
      ["a", "b"],
      ["x,y", 'say "hi"'],
    ]);
  });
});

describe("countSubscribersFromCsv", () => {
  it("counts rows with an email, using the email column wherever it sits", () => {
    const csv = "name,email,status\nAna,ana@example.com,free\nBo,bo@example.com,paid\n,,\n";
    expect(countSubscribersFromCsv(csv)).toEqual({ count: 2, duplicates: 0 });
  });

  it("counts each email once and reports duplicates separately", () => {
    const csv = "email\na@x.com\nA@x.com\nb@x.com\n";
    expect(countSubscribersFromCsv(csv)).toEqual({ count: 2, duplicates: 1 });
  });

  it("rejects files without an email column", () => {
    expect(() => countSubscribersFromCsv("name\nAna\n")).toThrow(/email/);
  });

  it("rejects files with no subscriber rows", () => {
    expect(() => countSubscribersFromCsv("email\n")).toThrow(/no subscriber rows/);
  });
});
