import type { Report } from "@/lib/cloud/reports";
import { formatCents } from "@/lib/money";

/** `sheet` adds the row numbers and column letters of a spreadsheet. */
export function ReportTable({ report, sheet }: { report: Report; sheet?: boolean }) {
  const isNumber = (column: number) =>
    report.rows.some((r) => typeof r.cells[column] !== "string") ||
    ["Expenses", "Share"].includes(report.columns[column]);
  const cell = `px-1 py-2 sm:px-3 ${sheet ? "border-r border-line" : ""}`;
  const align = (column: number) => (isNumber(column) ? "text-right tabular-nums whitespace-nowrap" : "");
  const gutter = "w-10 border-r border-line bg-subtle px-2 py-2 text-center text-xs text-muted";
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={`${report.title} preview`}
      className="max-h-80 overflow-auto rounded-lg border border-line focus-visible:-outline-offset-2"
    >
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="sticky top-0 bg-surface text-muted shadow-[0_1px_0_var(--line)]">
          {sheet && (
            <tr aria-hidden="true" className="border-b border-line bg-subtle text-center text-xs">
              <td className={gutter} />
              {report.columns.map((c, i) => (
                <td key={c} className="border-r border-line py-1">
                  {String.fromCharCode(65 + i)}
                </td>
              ))}
            </tr>
          )}
          <tr>
            {sheet && <td aria-hidden="true" className={gutter}>1</td>}
            {report.columns.map((c, i) => (
              <th key={c} scope="col" className={`${cell} font-medium ${align(i)}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {report.rows.map((row, r) => (
            <tr key={r} className={row.strong ? "font-semibold" : ""}>
              {sheet && <td aria-hidden="true" className={`${gutter} font-normal`}>{r + 2}</td>}
              {row.cells.map((c, i) => (
                <td key={i} className={`${cell} ${align(i)}`}>
                  {typeof c === "string" ? c : formatCents(c.cents)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
