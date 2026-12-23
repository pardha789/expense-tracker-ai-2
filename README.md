# Expense Tracker

A personal expense tracker built with Next.js 14 (App Router), TypeScript and Tailwind CSS. Expenses are stored in your browser's localStorage. There is no server database or account.

## Run it

Requires Node 18.17 or later (the tests need a current Node release, 22 or later).

```bash
npm install
npm run dev        # http://localhost:3000
```

For a production build, run `npm run build`, then `npm start`.

## Checks

```bash
npm test
npm run typecheck
npm run lint
```

## Good to know

- **Your data lives in one browser.** Clearing site data deletes it, and it doesn't sync between devices. Export a CSV if you want a copy; the app can't import one.
- **Cloud exports are partly a demo.** On the Cloud page, downloads and share links work. Email, Google Sheets, Dropbox, OneDrive and Google Drive are simulated and never contacted.
- **Share links contain the report itself.** Nobody can switch a link off once it is sent, and links made on `localhost` only open on your computer.
- **localStorage is separate for each address.** Expenses added on `localhost:3000` won't appear on another port or domain.
- **Amounts are in US dollars.** To change the currency, edit `src/lib/money.ts` and the "Amount (USD)" label in `src/components/expense-dialog/expense-dialog.tsx`.
- **Next.js 14 has unpatched security advisories.** Run `npm audit` for the list. The image endpoint is turned off in `next.config.mjs`, but upgrade Next.js before hosting this publicly.
