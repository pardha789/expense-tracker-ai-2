import { expensesToCsv } from "../csv";
import { expensesToJson } from "./json";
import { renderPdf } from "./pdf";
import type { ExportFormat, FormatId } from "./types";

/** To add a format, add its id to FormatId and an entry here. The id is the file extension. */
export const FORMATS: Record<FormatId, ExportFormat> = {
  csv: {
    label: "CSV",
    description: "For spreadsheets",
    mimeType: "text/csv;charset=utf-8",
    // The byte order mark makes Excel read the file as UTF-8.
    render: async ({ rows }) => ["\uFEFF", expensesToCsv(rows)],
  },
  json: {
    label: "JSON",
    description: "For other software",
    mimeType: "application/json",
    render: async (report) => [expensesToJson(report)],
  },
  pdf: {
    label: "PDF",
    description: "For printing or sharing",
    mimeType: "application/pdf",
    render: async (report) => [await renderPdf(report)],
  },
};

export const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];
