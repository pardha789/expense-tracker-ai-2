"use client";

import { useExpenses } from "./expenses-provider";
import { Icon } from "./icons";
import { useUI } from "./ui-provider";

export function LoadingState() {
  return (
    <div role="status" className="animate-pulse space-y-6">
      <span className="sr-only">Loading expenses</span>
      <div className="h-9 w-48 rounded-lg bg-subtle" />
      <div className="h-32 rounded-xl bg-subtle" />
      <div className="h-72 rounded-xl bg-subtle" />
    </div>
  );
}

export function EmptyState() {
  const { addSamples } = useExpenses();
  const { openForm, notify } = useUI();
  return (
    <div className="card px-6 py-16 text-center">
      <h1 className="text-xl font-semibold">Track your first expense</h1>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
        Your spending summary appears here once you add one. Everything stays in this browser.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-primary" onClick={() => openForm()}>
          <Icon name="plus" />
          Add expense
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            if (!addSamples()) notify("Couldn’t save the sample data", { tone: "error" });
          }}
        >
          Try sample data
        </button>
      </div>
    </div>
  );
}
