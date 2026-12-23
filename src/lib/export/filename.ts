import type { ExportOptions } from "./types";

const MAX_BASE = 100;

/** A name describing the chosen dates, such as "expenses-2026-01-01-to-2026-01-31". */
export function suggestFilename({ from, to }: Pick<ExportOptions, "from" | "to">, today: string): string {
  if (from && to) return `expenses-${from}-to-${to}`;
  if (from) return `expenses-from-${from}`;
  if (to) return `expenses-to-${to}`;
  return `expenses-${today}`;
}

/** The final filename: made safe for Windows, macOS and Linux, with exactly one extension. */
export function buildFilename(options: ExportOptions, today: string): string {
  const extension = `.${options.format}`;
  let base = options.filename.trim();
  if (base.toLowerCase().endsWith(extension)) base = base.slice(0, -extension.length);
  base = [...base.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, "-")]
    .slice(0, MAX_BASE)
    .join("")
    // Leading dots hide a file; Windows drops trailing dots and spaces.
    .replace(/^[.\s]+|[.\s]+$/g, "");
  // Windows reserves these names whatever the extension.
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(base)) base = `_${base}`;
  return (base || suggestFilename(options, today)) + extension;
}
