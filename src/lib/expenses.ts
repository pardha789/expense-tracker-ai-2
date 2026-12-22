import { addMonths, daysInMonth, monthOf } from "./dates";
import { CATEGORIES, type Category, type Expense } from "./types";

export interface Filters {
  search: string;
  category: Category | "";
  from: string;
  to: string;
}

export const NO_FILTERS: Filters = { search: "", category: "", from: "", to: "" };

export type Sort = "newest" | "oldest" | "highest" | "lowest";

export const sumCents = (expenses: Expense[]) =>
  expenses.reduce((total, e) => total + e.amountCents, 0);

export function filterExpenses(expenses: Expense[], f: Filters): Expense[] {
  const query = f.search.trim().toLowerCase();
  return expenses.filter(
    (e) =>
      (!f.category || e.category === f.category) &&
      (!f.from || e.date >= f.from) &&
      (!f.to || e.date <= f.to) &&
      (!query ||
        e.description.toLowerCase().includes(query) ||
        e.category.toLowerCase().includes(query)),
  );
}

const byNewest = (a: Expense, b: Expense) =>
  b.date.localeCompare(a.date) || b.createdAt - a.createdAt;

export function sortExpenses(expenses: Expense[], sort: Sort): Expense[] {
  const compare: Record<Sort, (a: Expense, b: Expense) => number> = {
    newest: byNewest,
    oldest: (a, b) => byNewest(b, a),
    highest: (a, b) => b.amountCents - a.amountCents || byNewest(a, b),
    lowest: (a, b) => a.amountCents - b.amountCents || byNewest(a, b),
  };
  return [...expenses].sort(compare[sort]);
}

export interface CategoryTotal {
  category: Category;
  cents: number;
  share: number;
}

export interface MonthSummary {
  cents: number;
  count: number;
  dailyAverageCents: number;
  /** For the current month, last month up to the same day, so the two compare fairly. */
  previousCents: number;
  /** Highest first; categories without spending are left out. */
  categories: CategoryTotal[];
}

export function summarizeMonth(expenses: Expense[], month: string, today: string): MonthSummary {
  const isCurrent = month === monthOf(today);
  const inMonth = expenses.filter((e) => monthOf(e.date) === month);
  const cents = sumCents(inMonth);
  const previousMonth = addMonths(month, -1);
  const cutoffDay = isCurrent ? today.slice(8) : "31";
  const daysElapsed = isCurrent ? Number(today.slice(8)) : daysInMonth(month);

  return {
    cents,
    count: inMonth.length,
    dailyAverageCents: Math.round(cents / daysElapsed),
    previousCents: sumCents(
      expenses.filter((e) => monthOf(e.date) === previousMonth && e.date.slice(8) <= cutoffDay),
    ),
    categories: CATEGORIES.map((category) => {
      const total = sumCents(inMonth.filter((e) => e.category === category));
      return { category, cents: total, share: cents ? total / cents : 0 };
    })
      .filter((c) => c.cents > 0)
      .sort((a, b) => b.cents - a.cents),
  };
}

/** Totals for the `count` months ending with `lastMonth`, oldest first. */
export function monthlyTotals(expenses: Expense[], lastMonth: string, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const month = addMonths(lastMonth, i - count + 1);
    return { month, cents: sumCents(expenses.filter((e) => monthOf(e.date) === month)) };
  });
}
