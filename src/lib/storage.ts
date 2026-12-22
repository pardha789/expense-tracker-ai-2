import { isValidISODate } from "./dates";
import { isCategory, type Expense } from "./types";

export const STORAGE_KEY = "expense-tracker:v1";
export const BACKUP_KEY = "expense-tracker:unreadable-backup";

type Store = Pick<Storage, "getItem" | "setItem">;

function isExpense(value: unknown): value is Expense {
  if (typeof value !== "object" || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === "string" &&
    typeof e.createdAt === "number" &&
    typeof e.description === "string" &&
    Number.isSafeInteger(e.amountCents) &&
    (e.amountCents as number) > 0 &&
    isCategory(e.category) &&
    isValidISODate(e.date)
  );
}

export interface LoadResult {
  expenses: Expense[];
  /** True when some saved data could not be read; the original is in BACKUP_KEY. */
  damaged: boolean;
}

/** Throws only if storage itself is unavailable. */
export function loadExpenses(store: Store): LoadResult {
  const raw = store.getItem(STORAGE_KEY);
  if (raw === null) return { expenses: [], damaged: false };

  let rows: unknown;
  try {
    rows = (JSON.parse(raw) as { expenses?: unknown } | null)?.expenses;
  } catch {
    rows = undefined;
  }
  const expenses = Array.isArray(rows) ? rows.filter(isExpense) : [];
  const damaged = !Array.isArray(rows) || expenses.length !== rows.length;
  // The next save overwrites the original, so keep a copy first.
  if (damaged) store.setItem(BACKUP_KEY, raw);
  return { expenses, damaged };
}

/** Throws if storage is full or unavailable. */
export function saveExpenses(store: Store, expenses: Expense[]): void {
  store.setItem(STORAGE_KEY, JSON.stringify({ version: 1, expenses }));
}
