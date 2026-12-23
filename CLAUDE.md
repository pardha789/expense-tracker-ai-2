# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture

Next.js 14 App Router app with no backend: every route (`/`, `/expenses`, `/cloud`, `/shared`) is a static shell around client components, and all data is in localStorage.

- `src/lib/` is pure, framework-free logic (filtering, summaries, validation, CSV, storage). Unit tests cover only this layer. Functions take `today` as an argument instead of reading the clock.
- `ExpensesProvider` owns the data. Every change goes through its `commit`, which re-reads localStorage, applies the change, saves, and only then updates React state. That order keeps multiple tabs consistent and means a failed save changes nothing. Mutations return `false` on failure, and callers must show it.
- `UIProvider` owns the single add/edit dialog (`openForm(expense?)`) and the toast (`notify`). It sits inside `ExpensesProvider` because the dialog saves expenses.
- `CloudProvider` owns `/cloud` settings and export history under a separate storage key, with the same `commit` pattern. It wraps every page because it also runs due schedules. Downloads and share links are real; email and the connected services are simulated (`isSimulated`), and the UI must keep saying so.
- A job's progress is computed from `startedAt` (`jobStage`), never stored. Its `fingerprint` is compared with a freshly built report to show what is out of date.
- `/shared` shows a report decoded from the URL fragment. That input is untrusted: `decodeShare` checks every field. A changed payload format needs a new version number, or old links break.

## Invariants

- Money is integer cents (`amountCents`). Convert only through `src/lib/money.ts`.
- Dates are local `YYYY-MM-DD` strings, months are `YYYY-MM`, and both are compared as strings. Never call `new Date("YYYY-MM-DD")`, which parses as UTC. Use `src/lib/dates.ts`.
- `status` is `"loading"` during prerender. Anything that depends on today's date or stored data must render only once it is `"ready"`, or hydration will mismatch.
- `loadExpenses` validates every stored row and copies the raw data to a backup key if any row is bad. If the `Expense` shape changes, update `isExpense` in `src/lib/storage.ts` or existing data will be dropped as damaged.
- Sample rows are identified by a `sample-` id prefix. Editing one gives it a new id so "Remove" doesn't delete it.
- Colours are CSS variables in `globals.css` with light and dark values, exposed as Tailwind names. Tailwind opacity modifiers (`bg-brand/50`) don't work on them.
- `images.unoptimized` in `next.config.mjs` is a security measure that disables `/_next/image`. Don't remove it while on Next 14.
