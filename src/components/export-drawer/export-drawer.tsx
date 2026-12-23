"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { todayISO } from "@/lib/dates";
import { downloadBlob } from "@/lib/export/download";
import { FORMATS } from "@/lib/export/formats";
import { hasUnsupportedPdfText } from "@/lib/export/pdf";
import { DEFAULT_OPTIONS, planExport } from "@/lib/export/plan";
import type { ExportOptions } from "@/lib/export/types";
import { useExpenses } from "../expenses-provider";
import { Icon } from "../icons";
import { useUI } from "../ui-provider";
import { ExportOptionsForm } from "./export-options-form";
import { ExportPreview } from "./export-preview";

const count = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "expense" : "expenses"}`;

/** Lets the browser draw the loading state before work that blocks the page. */
const nextPaint = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

export function ExportDrawer(props: { initial?: Partial<ExportOptions>; onClose: () => void }) {
  const { expenses } = useExpenses();
  const { notify } = useUI();
  const dialog = useRef<HTMLDialogElement>(null);
  const closed = useRef(false);
  const [today] = useState(todayISO);
  const [options, setOptions] = useState<ExportOptions>({ ...DEFAULT_OPTIONS, ...props.initial });
  const [state, setState] = useState<"idle" | "exporting" | "failed">("idle");

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  const plan = useMemo(() => planExport(expenses, options, today), [expenses, options, today]);
  const unsupported = useMemo(
    () =>
      options.format === "pdf"
        ? plan.rows.filter((e) => hasUnsupportedPdfText(e.description)).length
        : 0,
    [options.format, plan],
  );
  const exporting = state === "exporting";
  const close = () => dialog.current?.close();

  const change = (update: Partial<ExportOptions>) => {
    setOptions((o) => ({ ...o, ...update }));
    setState("idle");
  };

  const runExport = async () => {
    setState("exporting");
    await nextPaint();
    try {
      const { render, mimeType } = FORMATS[options.format];
      const blob = new Blob(await render(plan), { type: mimeType });
      // Closing the drawer while the file is being made cancels the export.
      if (closed.current) return;
      downloadBlob(plan.filename, blob);
      notify(`Exported ${count(plan.rows.length)} to ${plan.filename}`);
      close();
    } catch {
      if (!closed.current) setState("failed");
    }
  };

  return (
    <dialog
      ref={dialog}
      onClose={() => {
        closed.current = true;
        props.onClose();
      }}
      aria-labelledby="export-title"
      className="export-drawer m-0 ml-auto h-dvh max-h-none w-full max-w-5xl border-l border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 sm:px-6">
          <h2 id="export-title" className="text-lg font-semibold">
            Export expenses
          </h2>
          <button type="button" className="icon-btn -mr-2" aria-label="Close" onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:overflow-hidden">
          <fieldset
            disabled={exporting}
            className="min-w-0 border-b border-line p-5 sm:p-6 lg:overflow-y-auto lg:border-b-0 lg:border-r"
          >
            <legend className="sr-only">Export options</legend>
            <ExportOptionsForm options={options} plan={plan} onChange={change} />
          </fieldset>
          <ExportPreview plan={plan} total={expenses.length} />
        </div>

        <footer className="border-t border-line px-5 py-4 sm:px-6">
          {state === "failed" && (
            <p role="alert" className="mb-3 text-sm text-danger">
              The file couldn’t be created. Check your connection and try again, or choose another
              format.
            </p>
          )}
          {unsupported > 0 && (
            <p className="mb-3 text-sm text-muted">
              {count(unsupported)} {unsupported === 1 ? "has" : "have"} characters a PDF can’t show,
              such as emoji. They’ll appear as “?”. CSV and JSON keep them.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
            <p className="min-w-0 flex-1 basis-60 break-words text-sm">
              <span className="text-muted">Saves as </span>
              <span className="font-medium">{plan.filename}</span>
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={close}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={exporting || plan.problem !== null}
                onClick={runExport}
              >
                {exporting ? (
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  />
                ) : (
                  <Icon name="download" />
                )}
                {exporting ? "Exporting…" : `Export ${count(plan.rows.length)}`}
              </button>
            </div>
          </div>
          <p role="status" className="sr-only">
            {exporting ? `Creating ${plan.filename}` : ""}
          </p>
        </footer>
      </div>
    </dialog>
  );
}
