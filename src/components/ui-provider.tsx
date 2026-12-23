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
import type { ExportOptions } from "@/lib/export/types";
import type { Expense } from "@/lib/types";
import { ExpenseDialog } from "./expense-dialog/expense-dialog";
import { ExportDrawer } from "./export-drawer/export-drawer";
import { Icon } from "./icons";

interface Toast {
  id: number;
  message: string;
  tone: "success" | "error";
  action?: { label: string; run: () => void };
}

interface UIContextValue {
  /** Opens the form: empty to add, or filled in to edit the given expense. */
  openForm: (expense?: Expense) => void;
  /** Opens the export drawer, optionally with some options already chosen. */
  openExport: (initial?: Partial<ExportOptions>) => void;
  /** Shows one message at a time; a new one replaces the last. */
  notify: (message: string, options?: Partial<Pick<Toast, "tone" | "action">>) => void;
}

const UIContext = createContext<UIContextValue | null>(null);

export function useUI(): UIContextValue {
  const value = useContext(UIContext);
  if (!value) throw new Error("useUI must be used inside UIProvider");
  return value;
}

export function UIProvider({ children }: { children: ReactNode }) {
  const [form, setForm] = useState<{ expense?: Expense } | null>(null);
  const [exporter, setExporter] = useState<{ initial?: Partial<ExportOptions> } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const openForm = useCallback((expense?: Expense) => setForm({ expense }), []);
  const closeForm = useCallback(() => setForm(null), []);
  const openExport = useCallback(
    (initial?: Partial<ExportOptions>) => setExporter({ initial }),
    [],
  );
  const closeExport = useCallback(() => setExporter(null), []);
  const notify = useCallback<UIContextValue["notify"]>(
    (message, options) => setToast({ id: Date.now(), message, tone: "success", ...options }),
    [],
  );
  const value = useMemo(() => ({ openForm, openExport, notify }), [openForm, openExport, notify]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.action ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <UIContext.Provider value={value}>
      {children}
      {form && <ExpenseDialog expense={form.expense} onClose={closeForm} />}
      {exporter && <ExportDrawer initial={exporter.initial} onClose={closeExport} />}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-30 flex justify-center"
      >
        {toast && (
          <div
            key={toast.id}
            className="card pointer-events-auto flex min-h-12 max-w-md items-center gap-3 py-1 pl-4 pr-1 text-sm shadow-lg"
          >
            <span className={toast.tone === "error" ? "text-danger" : "text-good"}>
              <Icon name={toast.tone === "error" ? "alert" : "check"} />
            </span>
            <span className="min-w-0 break-words">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="btn px-3 text-brand hover:bg-subtle"
                onClick={() => {
                  setToast(null);
                  toast.action?.run();
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label="Dismiss"
              onClick={() => setToast(null)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
      </div>
    </UIContext.Provider>
  );
}
