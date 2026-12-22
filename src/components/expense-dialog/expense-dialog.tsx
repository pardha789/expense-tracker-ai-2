"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { formatDate, todayISO } from "@/lib/dates";
import { centsToDecimal, formatCents } from "@/lib/money";
import { CATEGORIES, type Expense } from "@/lib/types";
import { MAX_DESCRIPTION, validateExpense, type FormValues } from "@/lib/validation";
import { useExpenses } from "../expenses-provider";
import { Icon } from "../icons";
import { useUI } from "../ui-provider";

const FIELD_ORDER = ["amount", "description", "category", "date"] as const;

export function ExpenseDialog({ expense, onClose }: { expense?: Expense; onClose: () => void }) {
  const { add, update } = useExpenses();
  const { notify } = useUI();
  const dialog = useRef<HTMLDialogElement>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [values, setValues] = useState<FormValues>(() => ({
    amount: expense ? centsToDecimal(expense.amountCents) : "",
    description: expense?.description ?? "",
    category: expense?.category ?? "",
    date: expense?.date ?? todayISO(),
  }));

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  const today = todayISO();
  const result = validateExpense(values, today);
  // Errors wait for the first submit, then update as the user types.
  const errors = submitted && !result.ok ? result.errors : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (!result.ok) {
      const first = FIELD_ORDER.find((name) => result.errors[name]);
      if (first) (event.currentTarget.elements.namedItem(first) as HTMLElement | null)?.focus();
      return;
    }
    if (!(expense ? update(expense.id, result.value) : add(result.value))) {
      setSaveFailed(true);
      return;
    }
    const { amountCents, date } = result.value;
    notify(
      expense ? "Expense updated" : `Added ${formatCents(amountCents)} on ${formatDate(date)}`,
    );
    dialog.current?.close();
  };

  const field = (name: keyof FormValues) => ({
    id: name,
    name,
    value: values[name],
    onChange: (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="expense-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      <form noValidate onSubmit={submit} className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="expense-dialog-title" className="text-lg font-semibold">
            {expense ? "Edit expense" : "Add expense"}
          </h2>
          <button
            type="button"
            className="icon-btn -mr-2"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="space-y-4">
          <Field name="amount" label="Amount (USD)" error={errors.amount}>
            <input
              {...field("amount")}
              className="field"
              inputMode="decimal"
              placeholder="0.00"
              autoComplete="off"
              autoFocus
            />
          </Field>
          <Field name="description" label="Description" error={errors.description}>
            <input
              {...field("description")}
              className="field"
              maxLength={MAX_DESCRIPTION}
              placeholder="What was it for?"
              autoComplete="off"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="category" label="Category" error={errors.category}>
              <select {...field("category")} className="field">
                <option value="" disabled>
                  Choose one
                </option>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field name="date" label="Date" error={errors.date}>
              <input {...field("date")} className="field" type="date" max={today} />
            </Field>
          </div>
        </div>

        {saveFailed && (
          <p role="alert" className="mt-4 text-sm text-danger">
            Your browser couldn’t save this expense. Its storage may be full or turned off. Nothing
            you typed has been lost, so you can free up space and try again.
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            {expense ? "Save changes" : "Add expense"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function Field(props: { name: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={props.name}>
        {props.label}
      </label>
      {props.children}
      {props.error && (
        <p id={`${props.name}-error`} className="mt-1.5 text-sm text-danger">
          {props.error}
        </p>
      )}
    </div>
  );
}
