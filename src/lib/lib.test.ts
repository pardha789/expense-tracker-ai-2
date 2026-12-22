import { describe, expect, it } from "vitest";
import { expensesToCsv } from "./csv";
import { addDays, addMonths, daysInMonth, isValidISODate } from "./dates";
import { filterExpenses, monthlyTotals, NO_FILTERS, sortExpenses, summarizeMonth } from "./expenses";
import { formatCents, formatCentsShort, parseAmountToCents } from "./money";
import { createSampleExpenses } from "./sample-data";
import { BACKUP_KEY, loadExpenses, saveExpenses, STORAGE_KEY } from "./storage";
import type { Expense } from "./types";
import { validateExpense } from "./validation";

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

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("money", () => {
  it.each([
    ["12", 1200],
    ["12.5", 1250],
    ["$1,234.56", 123456],
    ["0.07", 7],
    ["1.15", 115],
  ])("parses %s", (text, cents) => expect(parseAmountToCents(text)).toBe(cents));

  it.each(["", "abc", "-5", "1.234", "12,50", "1e3", "."])("rejects %j", (text) =>
    expect(parseAmountToCents(text)).toBeNull(),
  );

  it("formats", () => {
    expect(formatCents(123456)).toBe("$1,234.56");
    expect(formatCentsShort(84250)).toBe("$843");
    expect(formatCentsShort(1_290_000)).toBe("$12.9K");
  });
});

describe("dates", () => {
  it("rejects impossible dates", () => {
    expect(isValidISODate("2026-02-29")).toBe(false);
    expect(isValidISODate("2028-02-29")).toBe(true);
  });
  it("crosses year and month boundaries", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysInMonth("2028-02")).toBe(29);
  });
});

describe("validateExpense", () => {
  const valid = { amount: "9.99", date: "2026-03-10", category: "Food", description: " Tea " };

  it("returns a trimmed expense", () => {
    expect(validateExpense(valid, "2026-03-10")).toEqual({
      ok: true,
      value: { amountCents: 999, date: "2026-03-10", category: "Food", description: "Tea" },
    });
  });
  it("reports every empty field", () => {
    const r = validateExpense({ amount: "", date: "", category: "", description: " " }, "2026-03-10");
    expect(r.ok ? [] : Object.keys(r.errors).sort()).toEqual([
      "amount",
      "category",
      "date",
      "description",
    ]);
  });
  it.each([{ amount: "0" }, { amount: "1000000.01" }, { date: "2026-03-11" }])(
    "rejects %j",
    (over) => expect(validateExpense({ ...valid, ...over }, "2026-03-10").ok).toBe(false),
  );
});

describe("filter and sort", () => {
  const a = expense({ date: "2026-03-01", amountCents: 500 });
  const b = expense({ date: "2026-03-15", category: "Bills", description: "Power" });
  const c = expense({ date: "2026-03-15", amountCents: 100 });

  it("includes both ends of a date range", () => {
    const f = { ...NO_FILTERS, from: "2026-03-01", to: "2026-03-15" };
    expect(filterExpenses([a, b, c], f)).toHaveLength(3);
  });
  it("combines search and category", () => {
    expect(filterExpenses([a, b, c], { ...NO_FILTERS, search: "POW", category: "Bills" })).toEqual([b]);
    expect(filterExpenses([a, b, c], { ...NO_FILTERS, search: "pow", category: "Food" })).toEqual([]);
  });
  it("puts the latest entry first within a day", () => {
    expect(sortExpenses([a, b, c], "newest")).toEqual([c, b, a]);
    expect(sortExpenses([a, b, c], "highest")).toEqual([b, a, c]);
  });
});

describe("summaries", () => {
  const data = [
    expense({ date: "2026-02-05", amountCents: 300 }),
    expense({ date: "2026-02-20", amountCents: 9000 }),
    expense({ date: "2026-03-10", amountCents: 750 }),
    expense({ date: "2026-03-02", amountCents: 250, category: "Bills" }),
  ];
  it("compares the current month with the same days last month", () => {
    const s = summarizeMonth(data, "2026-03", "2026-03-10");
    expect(s).toMatchObject({ cents: 1000, previousCents: 300, dailyAverageCents: 100, count: 2 });
    expect(s.categories.map((c) => [c.category, c.share])).toEqual([["Food", 0.75], ["Bills", 0.25]]);
  });
  it("compares a finished month with the whole previous month", () => {
    expect(summarizeMonth(data, "2026-03", "2026-05-01").previousCents).toBe(9300);
  });
  it("includes months with no spending", () => {
    expect(monthlyTotals(data, "2026-03", 3).map((m) => m.cents)).toEqual([0, 9300, 1000]);
  });
});

describe("csv", () => {
  it("escapes quotes and commas and defuses formulas", () => {
    const csv = expensesToCsv([
      expense({ description: 'Tea, "large"' }),
      expense({ description: "=1+1" }),
    ]);
    expect(csv).toBe(
      "Date,Category,Amount,Description\r\n" +
        '2026-03-10,Food,10.00,"Tea, ""large"""\r\n' +
        "2026-03-10,Food,10.00,'=1+1\r\n",
    );
  });
});

describe("storage", () => {
  it("round-trips", () => {
    const store = memoryStore();
    const items = [expense()];
    saveExpenses(store, items);
    expect(loadExpenses(store)).toEqual({ expenses: items, damaged: false });
  });
  it.each(["{oops", "null", '{"expenses":5}'])("backs up unreadable data %j", (raw) => {
    const store = memoryStore({ [STORAGE_KEY]: raw });
    expect(loadExpenses(store)).toEqual({ expenses: [], damaged: true });
    expect(store.getItem(BACKUP_KEY)).toBe(raw);
  });
  it("keeps good rows when one is bad", () => {
    const good = expense();
    const raw = JSON.stringify({ expenses: [good, { ...good, amountCents: "x" }] });
    expect(loadExpenses(memoryStore({ [STORAGE_KEY]: raw }))).toEqual({ expenses: [good], damaged: true });
  });
});

it("sample data is never in the future", () => {
  const sample = createSampleExpenses("2026-03-03");
  expect(sample.length).toBeGreaterThan(50);
  expect(sample.every((e) => e.date <= "2026-03-03")).toBe(true);
});
