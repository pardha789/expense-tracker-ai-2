import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { CATEGORIES, type Expense } from "../types";
import { buildFilename } from "./filename";
import { FORMATS } from "./formats";
import { hasUnsupportedPdfText, toPdfText } from "./pdf";
import { DEFAULT_OPTIONS, planExport } from "./plan";
import type { ExportOptions } from "./types";

const TODAY = "2026-03-20";
let next = 0;
const expense = (over: Partial<Expense> = {}): Expense => ({
  id: `e${++next}`,
  createdAt: next,
  date: "2026-03-10",
  amountCents: 1000,
  category: "Food",
  description: "Lunch",
  ...over,
});
const options = (over: Partial<ExportOptions> = {}): ExportOptions => ({ ...DEFAULT_OPTIONS, ...over });

describe("planExport", () => {
  const jan = expense({ date: "2026-01-31", amountCents: 110, description: "Coffee" });
  const feb = expense({ date: "2026-02-01", amountCents: 220, category: "Bills" });
  const mar = expense({ date: "2026-03-01", amountCents: 330, category: "Other" });
  const all = [feb, mar, jan];

  it("exports everything by default, newest first", () => {
    const plan = planExport(all, options(), TODAY);
    expect(plan.rows).toEqual([mar, feb, jan]);
    expect(plan).toMatchObject({
      totalCents: 660,
      span: { first: "2026-01-31", last: "2026-03-01" },
      problem: null,
    });
  });
  it("combines dates, categories, search and sort", () => {
    const range = options({ from: "2026-01-31", to: "2026-02-01", sort: "oldest" });
    expect(planExport(all, range, TODAY).rows).toEqual([jan, feb]);
    expect(planExport(all, { ...range, categories: ["Bills", "Other"] }, TODAY).rows).toEqual([feb]);
    expect(planExport(all, { ...range, search: "coff" }, TODAY).rows).toEqual([jan]);
  });
  it("counts categories whether or not they are chosen", () => {
    const { categoryCounts } = planExport(all, options({ categories: ["Food"], to: "2026-02-28" }), TODAY);
    expect(categoryCounts).toMatchObject({ Food: 1, Bills: 1, Other: 0 });
  });
  it("explains why nothing can be exported", () => {
    const problem = (o: Partial<ExportOptions>) => planExport(all, options(o), TODAY).problem;
    expect(problem({ from: "2026-03-02", to: "2026-03-01" })).toBe("dates");
    expect(problem({ categories: [] })).toBe("categories");
    expect(problem({ from: "2026-03-02" })).toBe("empty");
  });
});

describe("buildFilename", () => {
  it.each([
    ["", "expenses-2026-03-20.csv"],
    ["  Taxes 2026 ", "Taxes 2026.csv"],
    ["report.CSV", "report.csv"],
    ["report.pdf", "report.pdf.csv"],
    ["Q1/Q2: a*b", "Q1-Q2- a-b.csv"],
    ["../../etc", "-..-etc.csv"],
    ["...", "expenses-2026-03-20.csv"],
    ["con", "_con.csv"],
    ["dépenses 日本", "dépenses 日本.csv"],
  ])("turns %j into %j", (filename, expected) =>
    expect(buildFilename(options({ filename }), TODAY)).toBe(expected),
  );
  it("suggests a name from the dates", () => {
    const name = (from: string, to: string) => buildFilename(options({ from, to, format: "pdf" }), TODAY);
    expect(name("2026-01-01", "2026-01-31")).toBe("expenses-2026-01-01-to-2026-01-31.pdf");
    expect(name("2026-01-01", "")).toBe("expenses-from-2026-01-01.pdf");
    expect(name("", "2026-01-31")).toBe("expenses-to-2026-01-31.pdf");
  });
  it("shortens long names without splitting characters", () => {
    expect(buildFilename(options({ filename: "😀".repeat(150) }), TODAY)).toBe(`${"😀".repeat(100)}.csv`);
  });
});

describe("formats", () => {
  const render = async (format: keyof typeof FORMATS, expenses: Expense[], over = {}) =>
    new Blob(await FORMATS[format].render(planExport(expenses, options({ format, ...over }), TODAY)));

  it("starts CSV with a byte order mark", async () => {
    const bytes = new Uint8Array(await (await render("csv", [expense()])).arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });

  it("writes JSON with exact amounts and no internal fields", async () => {
    const data = JSON.parse(await (await render("json", [expense({ amountCents: 1999 })])).text());
    expect(data).toEqual({
      exportedOn: TODAY,
      currency: "USD",
      filters: { from: null, to: null, categories: [...CATEGORIES], search: null },
      summary: { count: 1, total: "19.99", totalCents: 1999 },
      expenses: [
        { date: "2026-03-10", description: "Lunch", category: "Food", amount: "19.99", amountCents: 1999 },
      ],
    });
  });

  it("writes every row to a PDF, across pages", async () => {
    const rows = Array.from({ length: 120 }, (_, i) => expense({ description: `Row ${i}.` }));
    rows.push(expense({ description: "Café (“big”) \\ €5 – 日本" }));
    const pages = pdfPages(Buffer.from(await (await render("pdf", rows)).arrayBuffer()));
    expect(pages.length).toBeGreaterThan(2);
    const text = pages.join("\n");
    for (let i = 0; i < 120; i++) expect(text).toContain(`(Row ${i}.)`);
    expect(text).toContain("(Café \\(\x93big\x94\\) \\\\ \x805 \x96 ??)");
    expect(text).toContain("($1,210.00)");
    pages.forEach((page, i) => {
      expect(page).toContain("(Description)");
      expect(page).toContain(`(Page ${i + 1} of ${pages.length})`);
    });
  });
});

/** Decompresses the page contents, which hold text as "(text) Tj". */
function pdfPages(pdf: Buffer): string[] {
  const raw = pdf.toString("latin1");
  return [...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
    .map((m) => {
      try {
        return inflateSync(Buffer.from(m[1], "latin1")).toString("latin1");
      } catch {
        return "";
      }
    })
    .filter((s) => s.includes(" Tj"));
}

describe("PDF text", () => {
  it("replaces only what the built-in fonts can't show", () => {
    expect(toPdfText("Crème “brûlée” – €5™")).toBe("Crème “brûlée” – €5™");
    expect(toPdfText("Cre\u0300me")).toBe("Crème");
    expect(toPdfText("Pizza 🍕 ❤️")).toBe("Pizza ? ?");
    expect(hasUnsupportedPdfText("Pizza 🍕")).toBe(true);
    expect(hasUnsupportedPdfText("Pizza")).toBe(false);
  });
});
