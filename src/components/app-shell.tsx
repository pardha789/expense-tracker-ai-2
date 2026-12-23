"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isSample } from "@/lib/sample-data";
import { useCloud } from "./cloud/cloud-provider";
import { useExpenses } from "./expenses-provider";
import { Icon } from "./icons";
import { useUI } from "./ui-provider";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/expenses", label: "Expenses" },
  { href: "/cloud", label: "Cloud" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status } = useExpenses();
  const { busy } = useCloud();
  const { openForm } = useUI();
  // Shared reports open for people who may not use the app, so they get no app controls.
  const isShared = pathname === "/shared";

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
          <div className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-on-brand">
              <Icon name="logo" />
            </span>
            <span className={isShared ? "" : "hidden sm:inline"}>Expense Tracker</span>
          </div>
          {!isShared && (
            <>
              <nav aria-label="Main" className="flex gap-1">
                {NAV.map(({ href, label }) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={pathname === href ? "page" : undefined}
                    className="flex h-10 items-center rounded-lg px-2 text-sm font-medium text-muted transition-colors sm:px-3 hover:text-ink aria-[current=page]:bg-subtle aria-[current=page]:text-ink"
                  >
                    {label}
                    {href === "/cloud" && busy && (
                      <span className="ml-1.5 h-2 w-2 animate-pulse rounded-full bg-brand">
                        <span className="sr-only">Export in progress</span>
                      </span>
                    )}
                  </Link>
                ))}
              </nav>
              <button
                type="button"
                className="btn-primary ml-auto px-3 sm:px-4"
                disabled={status !== "ready"}
                aria-label="Add expense"
                onClick={() => openForm()}
              >
                <Icon name="plus" />
                <span className="hidden sm:inline">Add expense</span>
              </button>
            </>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
        {!isShared && <Notices />}
        {children}
      </main>
    </>
  );
}

function Notices() {
  const { status, expenses, damaged, removeSamples } = useExpenses();
  const { notify } = useUI();

  if (status === "unavailable") {
    return (
      <p role="alert" className="card flex gap-3 p-4 text-sm">
        <span className="text-danger">
          <Icon name="alert" />
        </span>
        This browser is blocking storage, so expenses can’t be loaded or saved. Allow site data for
        this page, then reload.
      </p>
    );
  }
  return (
    <>
      {damaged && (
        <p role="alert" className="card mb-6 flex gap-3 p-4 text-sm">
          <span className="text-danger">
            <Icon name="alert" />
          </span>
          Some saved expenses couldn’t be read and aren’t shown. A copy of the original data was kept
          in this browser’s storage.
        </p>
      )}
      {expenses.some(isSample) && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-xl bg-subtle py-2 pl-4 pr-2 text-sm">
          <span>You’re looking at sample data.</span>
          <button
            type="button"
            className="btn px-3 text-brand hover:bg-surface"
            aria-label="Remove sample data"
            onClick={() =>
              removeSamples()
                ? notify("Sample data removed")
                : notify("Couldn’t remove the sample data", { tone: "error" })
            }
          >
            Remove
          </button>
        </div>
      )}
    </>
  );
}
