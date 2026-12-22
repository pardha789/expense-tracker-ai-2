import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { ExpensesProvider } from "@/components/expenses-provider";
import { UIProvider } from "@/components/ui-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Dashboard | Expense Tracker", template: "%s | Expense Tracker" },
  description: "Track your spending, see where it goes, and export it.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ExpensesProvider>
          <UIProvider>
            <AppShell>{children}</AppShell>
          </UIProvider>
        </ExpensesProvider>
      </body>
    </html>
  );
}
