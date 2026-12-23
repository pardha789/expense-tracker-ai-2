import { centsToDecimal } from "./money";
import type { Expense } from "./types";

function cell(value: string): string {
  // Spreadsheets run text starting with these characters as a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const rowsToCsv = (rows: string[][]): string =>
  rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";

export function expensesToCsv(expenses: Expense[]): string {
  return rowsToCsv([
    ["Date", "Description", "Category", "Amount"],
    ...expenses.map((e) => [e.date, e.description, e.category, centsToDecimal(e.amountCents)]),
  ]);
}

export function downloadCsv(filename: string, csv: string): void {
  // The byte order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
