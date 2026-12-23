"use client";

import { useEffect, useState } from "react";
import { formatPeriod, TEMPLATES } from "@/lib/cloud/reports";
import { decodeShare, type SharedReport } from "@/lib/cloud/share";
import { formatDate } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { Icon } from "../icons";
import { LoadingState } from "../states";

/** Shows the report carried in the page's own URL. It never reads the visitor's expenses. */
export function SharedReportPage() {
  const [report, setReport] = useState<SharedReport | null | "loading">("loading");
  useEffect(() => {
    const read = () => setReport(decodeShare(window.location.hash.slice(1)));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  if (report === "loading") return <LoadingState />;
  if (!report) {
    return (
      <div className="card px-6 py-16 text-center">
        <h1 className="text-xl font-semibold">This link doesn’t work</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
          Part of it may be missing. Ask the person who sent it for the full link.
        </p>
      </div>
    );
  }
  const largest = Math.max(...report.categories.map((c) => c.cents));
  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <header className="card p-5 sm:p-6">
        <h1 className="font-semibold">
          {TEMPLATES[report.template].label}, {formatPeriod(report.period)}
        </h1>
        <p className="mt-3 break-words text-4xl font-semibold tracking-tight sm:text-5xl">
          {formatCents(report.totalCents)}
        </p>
        <p className="mt-2 text-sm text-muted">
          {report.count} {report.count === 1 ? "expense" : "expenses"}. Shared copy from{" "}
          {formatDate(report.createdOn)}.
        </p>
      </header>
      <section className="card p-5 sm:p-6">
        <h2 className="font-semibold">Spending by category</h2>
        <ul className="mt-4 space-y-3.5">
          {report.categories.map(({ category, cents }) => (
            <li key={category}>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted">
                  <Icon name={category} size={16} />
                </span>
                <span className="flex-1">{category}</span>
                <span className="font-medium tabular-nums">{formatCents(cents)}</span>
              </div>
              <div
                className="mt-1.5 h-2 rounded-r bg-chart"
                style={{ width: `max(2px, ${(cents / largest) * 100}%)` }}
              />
            </li>
          ))}
        </ul>
      </section>
      {report.expenses.length > 0 && (
        <section className="card p-5 sm:p-6">
          <h2 className="font-semibold">Expenses</h2>
          <ul className="mt-2 divide-y divide-line">
            {report.expenses.map((e, i) => (
              <li key={i} className="flex items-center gap-3 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium [overflow-wrap:anywhere]">{e.description}</p>
                  <p className="text-muted">
                    {e.category}, {formatDate(e.date)}
                  </p>
                </div>
                <span className="font-medium tabular-nums">{formatCents(e.amountCents)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
