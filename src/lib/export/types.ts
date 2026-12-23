import type { Sort } from "../expenses";
import type { Category, Expense } from "../types";

export type FormatId = "csv" | "json" | "pdf";

/** Everything the user can choose in the export drawer. */
export interface ExportOptions {
  format: FormatId;
  /** Inclusive YYYY-MM-DD bounds; empty means no limit. */
  from: string;
  to: string;
  categories: Category[];
  search: string;
  sort: Sort;
  /** As typed, without an extension. Blank uses the suggested name. */
  filename: string;
}

/** What a format needs to write a file. */
export interface ExportReport {
  rows: Expense[];
  totalCents: number;
  options: ExportOptions;
  today: string;
}

export interface ExportFormat {
  label: string;
  description: string;
  mimeType: string;
  render: (report: ExportReport) => Promise<BlobPart[]>;
}
