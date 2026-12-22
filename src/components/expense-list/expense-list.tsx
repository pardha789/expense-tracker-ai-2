"use client";

import { useState } from "react";
import { downloadCsv, expensesToCsv } from "@/lib/csv";
import { addDays, addMonths, formatDate, monthOf, todayISO } from "@/lib/dates";
import {
  filterExpenses,
  NO_FILTERS,
  sortExpenses,
  sumCents,
  type Filters,
  type Sort,
} from "@/lib/expenses";
import { formatCents } from "@/lib/money";
import { CATEGORIES, type Expense } from "@/lib/types";
import { useExpenses } from "../expenses-provider";
import { Icon } from "../icons";
import { EmptyState, LoadingState } from "../states";
import { useUI } from "../ui-provider";

const PAGE_SIZE = 50;

function datePresets(today: string) {
  const month = monthOf(today);
  return [
    { label: "All time", from: "", to: "" },
    { label: "This month", from: `${month}-01`, to: today },
    {
      label: "Last month",
      from: `${addMonths(month, -1)}-01`,
      to: addDays(`${month}-01`, -1),
    },
    { label: "Last 30 days", from: addDays(today, -29), to: today },
    { label: "Last 90 days", from: addDays(today, -89), to: today },
    { label: "This year", from: `${today.slice(0, 4)}-01-01`, to: today },
  ];
}

export function ExpenseList() {
  const { status, expenses } = useExpenses();
  if (status === "loading") return <LoadingState />;
  if (status === "unavailable") return null;
  return expenses.length === 0 ? <EmptyState /> : <ExpenseListContent />;
}

function ExpenseListContent() {
  const { expenses, remove, restore } = useExpenses();
  const { openForm, notify } = useUI();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>("newest");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const today = todayISO();
  const presets = datePresets(today);
  const preset = presets.find((p) => p.from === filters.from && p.to === filters.to);
  const backwards = Boolean(filters.from && filters.to && filters.from > filters.to);
  const isFiltered = Object.values(filters).some(Boolean);
  const visible = sortExpenses(filterExpenses(expenses, filters), sort);

  const change = (update: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...update }));
    setLimit(PAGE_SIZE);
  };

  const handleDelete = (expense: Expense) => {
    if (!remove(expense.id)) {
      notify("Couldn’t delete the expense", { tone: "error" });
      return;
    }
    notify(`Deleted “${expense.description}”`, {
      action: {
        label: "Undo",
        run: () =>
          restore(expense)
            ? notify("Expense restored")
            : notify("Couldn’t restore the expense", { tone: "error" }),
      },
    });
  };

  const handleExport = () => {
    downloadCsv(`expenses-${today}.csv`, expensesToCsv(visible));
    notify(`Exported ${visible.length} ${visible.length === 1 ? "expense" : "expenses"}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Expenses</h1>
        <button
          type="button"
          className="btn-secondary"
          disabled={visible.length === 0}
          onClick={handleExport}
        >
          <Icon name="download" />
          Export CSV
        </button>
      </div>

      <section
        aria-label="Filters"
        className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]"
      >
        <div className="col-span-2 md:col-span-4 lg:col-span-1">
          <label className="label" htmlFor="search">
            Search
          </label>
          <input
            id="search"
            type="search"
            className="field"
            placeholder="Description or category"
            value={filters.search}
            onChange={(e) => change({ search: e.target.value })}
          />
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="filter-category">
            Category
          </label>
          <select
            id="filter-category"
            className="field"
            value={filters.category}
            onChange={(e) => change({ category: e.target.value as Filters["category"] })}
          >
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="period">
            Period
          </label>
          <select
            id="period"
            className="field"
            value={preset?.label ?? "custom"}
            onChange={(e) => {
              const next = presets.find((p) => p.label === e.target.value);
              if (next) change({ from: next.from, to: next.to });
            }}
          >
            {presets.map((p) => (
              <option key={p.label}>{p.label}</option>
            ))}
            {!preset && <option value="custom">Custom dates</option>}
          </select>
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="from">
            From
          </label>
          <input
            id="from"
            type="date"
            className="field"
            value={filters.from}
            aria-invalid={backwards}
            onChange={(e) => change({ from: e.target.value })}
          />
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="to">
            To
          </label>
          <input
            id="to"
            type="date"
            className="field"
            value={filters.to}
            aria-invalid={backwards}
            onChange={(e) => change({ to: e.target.value })}
          />
        </div>
      </section>

      <section aria-label="Expense list" className="card">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 text-sm sm:px-5">
          <p aria-live="polite">
            <strong className="font-semibold">{formatCents(sumCents(visible))}</strong>{" "}
            <span className="text-muted">
              in {visible.length} {visible.length === 1 ? "expense" : "expenses"}
            </span>
          </p>
          {isFiltered && (
            <button
              type="button"
              className="font-medium text-brand hover:underline"
              onClick={() => change(NO_FILTERS)}
            >
              Clear filters
            </button>
          )}
          <label className="ml-auto flex items-center gap-2">
            <span className="text-muted">Sort</span>
            <select
              className="field w-auto"
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="highest">Highest amount</option>
              <option value="lowest">Lowest amount</option>
            </select>
          </label>
        </div>

        {visible.length === 0 ? (
          <p className="px-5 py-14 text-center text-sm text-muted">
            {backwards
              ? "The From date is after the To date."
              : "No expenses match these filters."}
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {visible.slice(0, limit).map((e) => (
              <ExpenseRow
                key={e.id}
                expense={e}
                onEdit={() => openForm(e)}
                onDelete={() => handleDelete(e)}
              />
            ))}
          </ul>
        )}
        {visible.length > limit && (
          <div className="border-t border-line p-3 text-center">
            <button
              type="button"
              className="btn text-brand hover:bg-subtle"
              onClick={() => setLimit((n) => n + PAGE_SIZE)}
            >
              Show more ({visible.length - limit} left)
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function ExpenseRow(props: { expense: Expense; onEdit: () => void; onDelete: () => void }) {
  const { description, category, date, amountCents } = props.expense;
  return (
    <li className="flex items-center gap-3 py-2 pl-4 pr-2 sm:pl-5 sm:pr-3">
      <span className="text-muted">
        <Icon name={category} />
      </span>
      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
        <p className="break-words text-sm font-medium sm:min-w-0 sm:flex-1">{description}</p>
        <p className="text-sm text-muted sm:contents">
          <span className="sm:w-28">{category}</span>
          <span className="sm:hidden">, </span>
          <span className="sm:w-28 sm:tabular-nums">{formatDate(date)}</span>
        </p>
      </div>
      <span className="text-right text-sm font-medium tabular-nums sm:w-28">
        {formatCents(amountCents)}
      </span>
      <div className="flex">
        <button
          type="button"
          className="icon-btn"
          aria-label={`Edit ${description}`}
          title="Edit"
          onClick={props.onEdit}
        >
          <Icon name="edit" />
        </button>
        <button
          type="button"
          className="icon-btn enabled:hover:text-danger"
          aria-label={`Delete ${description}`}
          title="Delete"
          onClick={props.onDelete}
        >
          <Icon name="trash" />
        </button>
      </div>
    </li>
  );
}
