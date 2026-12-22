"use client";

import { formatMonth } from "@/lib/dates";
import { formatCents, formatCentsShort } from "@/lib/money";

interface Props {
  data: { month: string; cents: number }[];
  selected: string;
  onSelect: (month: string) => void;
}

/** Columns are buttons: each one switches the dashboard to its month. */
export function MonthlyChart({ data, selected, onSelect }: Props) {
  const max = Math.max(...data.map((d) => d.cents), 1);
  return (
    <div className="mt-4 flex h-56 gap-1">
      {data.map(({ month, cents }) => {
        const active = month === selected;
        return (
          <button
            key={month}
            type="button"
            aria-pressed={active}
            aria-label={`${formatMonth(month)}: ${formatCents(cents)}`}
            onClick={() => onSelect(month)}
            className="group relative flex min-w-0 flex-1 flex-col rounded-lg pt-2 text-xs hover:bg-subtle"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-surface group-hover:block group-focus-visible:block"
            >
              <strong className="font-semibold">{formatCents(cents)}</strong> {formatMonth(month)}
            </span>
            <span className="flex w-full min-h-0 flex-1 flex-col items-center justify-end border-b border-control">
              <span className={active ? "font-semibold" : "text-muted"}>
                {formatCentsShort(cents)}
              </span>
              {/* 85% leaves room for the label above the tallest column. */}
              <span
                className={`mt-1 w-6 shrink-0 rounded-t transition-[height] ${active ? "bg-chart" : "bg-chart-soft"}`}
                style={{ height: cents ? `max(2px, ${(cents / max) * 85}%)` : 0 }}
              />
            </span>
            <span className={`py-2 ${active ? "font-semibold" : "text-muted"}`}>
              {formatMonth(month, "short")}
            </span>
          </button>
        );
      })}
    </div>
  );
}
