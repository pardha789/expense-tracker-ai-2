export const CATEGORIES = [
  "Food",
  "Transportation",
  "Entertainment",
  "Shopping",
  "Bills",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface ExpenseInput {
  /** Calendar date as YYYY-MM-DD, with no time or time zone. */
  date: string;
  /** Integer cents, so sums never pick up floating point error. */
  amountCents: number;
  category: Category;
  description: string;
}

export interface Expense extends ExpenseInput {
  id: string;
  /** Epoch milliseconds; breaks ties between expenses on the same date. */
  createdAt: number;
}

export function isCategory(value: unknown): value is Category {
  return CATEGORIES.includes(value as Category);
}
