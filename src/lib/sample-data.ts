import { addMonths, monthOf } from "./dates";
import type { Category, Expense } from "./types";

const SAMPLE_PREFIX = "sample-";
export const isSample = (e: Expense) => e.id.startsWith(SAMPLE_PREFIX);

// [day of month, dollars, category, description]
const TEMPLATE: [number, number, Category, string][] = [
  [1, 84.2, "Bills", "Electricity"],
  [1, 62.35, "Food", "Weekly groceries"],
  [2, 45, "Transportation", "Transit pass"],
  [4, 18.5, "Food", "Lunch with Sam"],
  [6, 15.99, "Entertainment", "Streaming subscription"],
  [8, 71.8, "Food", "Weekly groceries"],
  [11, 59.95, "Shopping", "Running shirt"],
  [13, 38.4, "Transportation", "Gas"],
  [15, 55, "Bills", "Internet"],
  [18, 42.75, "Food", "Dinner out"],
  [20, 32, "Entertainment", "Movie tickets"],
  [23, 24.1, "Other", "Dry cleaning"],
  [26, 89.99, "Shopping", "Household supplies"],
];
const MONTH_SCALE = [1, 1.12, 0.86, 1.05, 0.78, 0.94];

/** Six months of made-up expenses, none later than today. */
export function createSampleExpenses(today: string): Expense[] {
  return MONTH_SCALE.flatMap((scale, monthsAgo) =>
    TEMPLATE.map(([day, dollars, category, description], i) => ({
      id: `${SAMPLE_PREFIX}${monthsAgo}-${i}`,
      date: `${addMonths(monthOf(today), -monthsAgo)}-${String(day).padStart(2, "0")}`,
      amountCents: Math.round(dollars * scale * 100),
      category,
      description,
      createdAt: i,
    })),
  ).filter((e) => e.date <= today);
}
