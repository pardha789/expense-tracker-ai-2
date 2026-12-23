import { centsToDecimal } from "./money";
import type { Expense } from "./types";

function cell(value: string): string {
  // Spreadsheets run text starting with these characters as a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function expensesToCsv(expenses: Expense[]): string {
  const rows = expenses.map((e) =>
    [e.date, cell(e.description), e.category, centsToDecimal(e.amountCents)].join(","),
  );
  return ["Date,Description,Category,Amount", ...rows].join("\r\n") + "\r\n";
}
