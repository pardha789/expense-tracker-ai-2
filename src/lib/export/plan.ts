import { filterExpenses, sortExpenses, sumCents } from "../expenses";
import { CATEGORIES, type Category, type Expense } from "../types";
import { buildFilename } from "./filename";
import type { ExportOptions, ExportReport } from "./types";

export const DEFAULT_OPTIONS: ExportOptions = {
  format: "csv",
  from: "",
  to: "",
  categories: [...CATEGORIES],
  search: "",
  sort: "newest",
  filename: "",
};

export interface ExportPlan extends ExportReport {
  filename: string;
  /** Dates of the earliest and latest rows, or null when there are none. */
  span: { first: string; last: string } | null;
  /** Matches per category, ignoring the category choice itself. */
  categoryCounts: Record<Category, number>;
  /** Why nothing can be exported, or null when the export can go ahead. */
  problem: "dates" | "categories" | "empty" | null;
}

/** Works out exactly what an export would contain. The preview and the file both use this. */
export function planExport(expenses: Expense[], options: ExportOptions, today: string): ExportPlan {
  const { from, to, search, categories, sort } = options;
  const matches = filterExpenses(expenses, { from, to, search, category: "" });
  const rows = sortExpenses(
    matches.filter((e) => categories.includes(e.category)),
    sort,
  );
  const categoryCounts = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  for (const e of matches) categoryCounts[e.category]++;

  const dates = rows.map((e) => e.date).sort();
  const span = dates.length > 0 ? { first: dates[0], last: dates[dates.length - 1] } : null;

  let problem: ExportPlan["problem"] = null;
  if (from && to && from > to) problem = "dates";
  else if (categories.length === 0) problem = "categories";
  else if (rows.length === 0) problem = "empty";

  return {
    rows,
    totalCents: sumCents(rows),
    options,
    today,
    filename: buildFilename(options, today),
    span,
    categoryCounts,
    problem,
  };
}
