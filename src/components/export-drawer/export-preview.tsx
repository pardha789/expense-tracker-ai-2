"use client";

import { useState, type ReactNode } from "react";
import { formatDate } from "@/lib/dates";
import type { ExportPlan } from "@/lib/export/plan";
import { formatCents } from "@/lib/money";

const PAGE_SIZE = 50;

const PROBLEMS = {
  dates: "The start date is after the end date.",
  categories: "Choose at least one category.",
  empty: "No expenses match these options.",
};

export function ExportPreview({ plan, total }: { plan: ExportPlan; total: number }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { rows, span, problem } = plan;
  const hidden = rows.length - limit;

  return (
    <section aria-label="Preview" className="flex min-h-0 min-w-0 flex-col">
      <dl
        aria-live="polite"
        className="grid grid-cols-2 gap-4 border-b border-line p-5 sm:grid-cols-[1fr_1fr_1.6fr] sm:px-6"
      >
        <Stat label="Records" value={rows.length.toLocaleString("en-US")}>
          of {total.toLocaleString("en-US")}
        </Stat>
        <Stat label="Total" value={formatCents(plan.totalCents)} />
        <Stat
          label="Dates covered"
          value={
            !span
              ? "None"
              : span.first === span.last
                ? formatDate(span.first)
                : `${formatDate(span.first)} to ${formatDate(span.last)}`
          }
        />
      </dl>

      {problem ? (
        <p className="px-5 py-14 text-center text-sm text-muted">{PROBLEMS[problem]}</p>
      ) : (
        // Focusable so the table can be scrolled with the keyboard.
        <div
          tabIndex={0}
          role="region"
          aria-label="Expenses to export"
          className="min-h-0 flex-1 focus-visible:-outline-offset-2 lg:overflow-y-auto"
        >
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-surface text-muted shadow-[0_1px_0_var(--line)]">
              <tr>
                <th scope="col" className="py-2.5 pl-5 pr-3 font-medium sm:pl-6">Date</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Description</th>
                <th scope="col" className="hidden px-3 py-2.5 font-medium sm:table-cell">Category</th>
                <th scope="col" className="py-2.5 pl-3 pr-5 text-right font-medium sm:pr-6">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.slice(0, limit).map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="whitespace-nowrap py-2.5 pl-5 pr-3 tabular-nums sm:pl-6">
                    {formatDate(e.date)}
                  </td>
                  <td className="px-3 py-2.5 [overflow-wrap:anywhere]">
                    {e.description}
                    <span className="block text-muted sm:hidden">{e.category}</span>
                  </td>
                  <td className="hidden px-3 py-2.5 sm:table-cell">{e.category}</td>
                  <td className="whitespace-nowrap py-2.5 pl-3 pr-5 text-right tabular-nums sm:pr-6">
                    {formatCents(e.amountCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {hidden > 0 && (
            <div className="border-t border-line p-3 text-center">
              <button
                type="button"
                className="btn text-brand hover:bg-subtle"
                onClick={() => setLimit((n) => n + PAGE_SIZE)}
              >
                Show more ({hidden.toLocaleString("en-US")} left)
              </button>
              <p className="text-xs text-muted">The file includes every record.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="min-w-0 last:col-span-2 sm:last:col-span-1">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 break-words font-semibold tabular-nums">
        {value} <span className="font-normal text-muted">{children}</span>
      </dd>
    </div>
  );
}
