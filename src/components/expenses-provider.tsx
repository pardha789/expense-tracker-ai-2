"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { todayISO } from "@/lib/dates";
import { createSampleExpenses, isSample } from "@/lib/sample-data";
import { loadExpenses, saveExpenses, STORAGE_KEY } from "@/lib/storage";
import type { Expense, ExpenseInput } from "@/lib/types";

interface ExpensesContextValue {
  /** "loading" during server render and until localStorage has been read. */
  status: "loading" | "ready" | "unavailable";
  expenses: Expense[];
  /** Some saved data could not be read this session. */
  damaged: boolean;
  /** Each change returns false, and changes nothing, if it could not be saved. */
  add: (input: ExpenseInput) => boolean;
  update: (id: string, input: ExpenseInput) => boolean;
  remove: (id: string) => boolean;
  restore: (expense: Expense) => boolean;
  addSamples: () => boolean;
  removeSamples: () => boolean;
}

const ExpensesContext = createContext<ExpensesContextValue | null>(null);

export function useExpenses(): ExpensesContextValue {
  const value = useContext(ExpensesContext);
  if (!value) throw new Error("useExpenses must be used inside ExpensesProvider");
  return value;
}

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function ExpensesProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ExpensesContextValue["status"]>("loading");
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [damaged, setDamaged] = useState(false);

  useEffect(() => {
    const load = () => {
      try {
        const result = loadExpenses(window.localStorage);
        setExpenses(result.expenses);
        if (result.damaged) setDamaged(true);
        setStatus("ready");
      } catch {
        setStatus("unavailable");
      }
    };
    load();
    // Fires only for changes made in other tabs. A null key means storage was cleared.
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Reads storage again before each change so a stale tab can't undo another tab's work.
  const commit = useCallback((change: (current: Expense[]) => Expense[]): boolean => {
    try {
      const next = change(loadExpenses(window.localStorage).expenses);
      saveExpenses(window.localStorage, next);
      setExpenses(next);
      return true;
    } catch {
      return false;
    }
  }, []);

  const value = useMemo<ExpensesContextValue>(
    () => ({
      status,
      expenses,
      damaged,
      add: (input) =>
        commit((all) => [...all, { ...input, id: createId(), createdAt: Date.now() }]),
      // An edited sample gets a new id, so removing the samples won't delete the user's work.
      update: (id, input) =>
        commit((all) =>
          all.map((e) =>
            e.id === id ? { ...e, ...input, id: isSample(e) ? createId() : e.id } : e,
          ),
        ),
      remove: (id) => commit((all) => all.filter((e) => e.id !== id)),
      restore: (expense) =>
        commit((all) => [...all.filter((e) => e.id !== expense.id), expense]),
      addSamples: () =>
        commit((all) => [...all.filter((e) => !isSample(e)), ...createSampleExpenses(todayISO())]),
      removeSamples: () => commit((all) => all.filter((e) => !isSample(e))),
    }),
    [status, expenses, damaged, commit],
  );

  return <ExpensesContext.Provider value={value}>{children}</ExpensesContext.Provider>;
}
