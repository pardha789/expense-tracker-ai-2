"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { downloadCsv, expensesToCsv } from "@/lib/csv";
import { addMonths, formatDate, formatMonth, monthOf, todayISO } from "@/lib/dates";
import {
  monthlyTotals,
  sortExpenses,
  sumCents,
  summarizeMonth,
  type MonthSummary,
} from "@/lib/expenses";
import { formatCents } from "@/lib/money";
import { useExpenses } from "../expenses-provider";
import { Icon } from "../icons";
import { MonthlyChart } from "../monthly-chart/monthly-chart";
import { EmptyState, LoadingState } from "../states";

export function Dashboard() {
  const { status, expenses } = useExpenses();
  if (status === "loading") return <LoadingState />;
  if (status === "unavailable") return null;
  return expenses.length === 0 ? <EmptyState /> : <DashboardContent />;
}

function DashboardContent() {
  const { expenses } = useExpenses();
  const today = todayISO();
  const currentMonth = monthOf(today);
  const [selected, setSelected] = useState(currentMonth);
  const isCurrent = selected === currentMonth;
  const summary = summarizeMonth(expenses, selected, today);
  const top = summary.categories[0];
  const recent = sortExpenses(
    expenses.filter((e) => monthOf(e.date) === selected),
    "newest",
  ).slice(0, 5);

  const handleExport = () => {
    downloadCsv(`expenses-${today}.csv`, expensesToCsv(sortExpenses(expenses, "newest")));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{formatMonth(selected)}</h1>
        <div className="flex flex-wrap items-center gap-1">
          {!isCurrent && (
            <button
              type="button"
              className="btn px-3 text-brand hover:bg-subtle"
              onClick={() => setSelected(currentMonth)}
            >
              This month
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous month"
            onClick={() => setSelected(addMonths(selected, -1))}
          >
            <Icon name="left" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next month"
            disabled={isCurrent}
            onClick={() => setSelected(addMonths(selected, 1))}
          >
            <Icon name="right" />
          </button>
          <button type="button" className="btn-secondary sm:ml-2" onClick={handleExport}>
            <Icon name="download" />
            Export Data
          </button>
        </div>
      </div>

      <dl className="card grid grid-cols-2 gap-x-4 gap-y-6 p-5 sm:p-6 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 min-w-0 lg:col-span-1">
          <dt className="text-sm text-muted">{isCurrent ? "Spent this month" : `Spent in ${formatMonth(selected)}`}</dt>
          <dd className="mt-1 break-words text-4xl font-semibold tracking-tight sm:text-5xl">
            {formatCents(summary.cents)}
          </dd>
          <dd className="mt-2 text-sm text-muted">
            <Comparison summary={summary} month={selected} isCurrent={isCurrent} />
          </dd>
        </div>
        <Stat label="Top category" value={top?.category ?? "None"}>
          {top && `${formatCents(top.cents)}, ${Math.round(top.share * 100)}%`}
        </Stat>
        <Stat label="Daily average" value={formatCents(summary.dailyAverageCents)}>
          {isCurrent ? "So far this month" : "Across the month"}
        </Stat>
        <Stat label="Total, all time" value={formatCents(sumCents(expenses))}>
          {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}
        </Stat>
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="font-semibold">Spending by month</h2>
          <MonthlyChart
            data={monthlyTotals(
              expenses,
              // Keep the latest six months in place until the user steps past them.
              selected > addMonths(currentMonth, -6) ? currentMonth : selected,
              6,
            )}
            selected={selected}
            onSelect={setSelected}
          />
        </section>
        <section className="card p-5 sm:p-6">
          <h2 className="font-semibold">Spending by category</h2>
          <CategoryBreakdown summary={summary} />
        </section>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Latest in {formatMonth(selected)}</h2>
          <Link href="/expenses" className="text-sm font-medium text-brand hover:underline">
            All expenses
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="py-6 text-sm text-muted">No expenses this month.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {recent.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-3">
                <span className="text-muted" title={e.category}>
                  <Icon name={e.category} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{e.description}</p>
                  <p className="text-sm text-muted">
                    {e.category}, {formatDate(e.date)}
                  </p>
                </div>
                <span className="text-sm font-medium tabular-nums">
                  {formatCents(e.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="min-w-0 last:col-span-2 lg:last:col-span-1">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 break-words text-xl font-semibold">{value}</dd>
      <dd className="mt-1 text-sm text-muted">{children}</dd>
    </div>
  );
}

function Comparison(props: { summary: MonthSummary; month: string; isCurrent: boolean }) {
  const { cents, previousCents } = props.summary;
  const period = props.isCurrent
    ? "the same days last month"
    : formatMonth(addMonths(props.month, -1));
  if (previousCents === 0) return <>Nothing to compare in {period}</>;
  const difference = cents - previousCents;
  if (difference === 0) return <>Same as {period}</>;
  return (
    <>
      <span className={`font-medium ${difference > 0 ? "text-danger" : "text-good"}`}>
        {formatCents(Math.abs(difference))} {difference > 0 ? "more" : "less"}
      </span>{" "}
      than {period}
    </>
  );
}

function CategoryBreakdown({ summary }: { summary: MonthSummary }) {
  if (summary.categories.length === 0) {
    return <p className="py-6 text-sm text-muted">No expenses this month.</p>;
  }
  const largest = summary.categories[0].cents;
  return (
    <ul className="mt-4 space-y-3.5">
      {summary.categories.map(({ category, cents, share }) => (
        <li key={category}>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted">
              <Icon name={category} size={16} />
            </span>
            <span className="flex-1">{category}</span>
            <span className="font-medium tabular-nums">{formatCents(cents)}</span>
            <span className="w-10 text-right tabular-nums text-muted">
              {share < 0.01 ? "<1" : Math.round(share * 100)}%
            </span>
          </div>
          <div
            className="mt-1.5 h-2 rounded-r bg-chart"
            style={{ width: `max(2px, ${(cents / largest) * 100}%)` }}
          />
        </li>
      ))}
    </ul>
  );
}
