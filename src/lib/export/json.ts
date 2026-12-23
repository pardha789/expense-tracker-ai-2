import { centsToDecimal } from "../money";
import type { ExportReport } from "./types";

export function expensesToJson({ rows, totalCents, options, today }: ExportReport): string {
  return (
    JSON.stringify(
      {
        exportedOn: today,
        currency: "USD",
        filters: {
          from: options.from || null,
          to: options.to || null,
          categories: options.categories,
          search: options.search.trim() || null,
        },
        summary: { count: rows.length, total: centsToDecimal(totalCents), totalCents },
        expenses: rows.map(({ date, description, category, amountCents }) => ({
          date,
          description,
          category,
          // The string is exact and readable; the integer is safe to do arithmetic on.
          amount: centsToDecimal(amountCents),
          amountCents,
        })),
      },
      null,
      2,
    ) + "\n"
  );
}
