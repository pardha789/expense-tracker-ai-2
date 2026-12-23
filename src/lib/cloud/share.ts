import { isValidISODate } from "../dates";
import { sumCents } from "../expenses";
import { CATEGORIES, type Category, type ExpenseInput } from "../types";
import { isTemplateId, periodOf, type Report, type TemplateId } from "./reports";

/** Longer links get cut off by some chat and email apps. */
export const MAX_LINK_LENGTH = 8000;
/** Denser QR codes are hard for phones to scan. */
export const MAX_QR_LENGTH = 1000;

export interface SharedReport {
  template: TemplateId;
  period: string;
  createdOn: string;
  count: number;
  totalCents: number;
  categories: { category: Category; cents: number }[];
  /** Empty when the sender shared totals only. */
  expenses: ExpenseInput[];
}

// Short arrays and category numbers keep links small. The first item is the format version.
type Payload = [
  1,
  TemplateId,
  string,
  string,
  number,
  [number, number][],
  [string, number, number, string][],
];

/** Packs a report into text for a URL fragment, which browsers never send to a server. */
export function encodeShare(report: Report, today: string, includeExpenses: boolean): string {
  const payload: Payload = [
    1,
    report.template,
    report.period,
    today,
    report.expenses.length,
    report.categories.map((c) => [CATEGORIES.indexOf(c.category), c.cents]),
    includeExpenses
      ? report.expenses.map((e) => [
          e.date,
          CATEGORIES.indexOf(e.category),
          e.amountCents,
          e.description,
        ])
      : [],
  ];
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const isCents = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0;

/** Anyone can write a link, so every field is checked. Returns null if anything is wrong. */
export function decodeShare(text: string): SharedReport | null {
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!Array.isArray(data) || data.length !== 7 || data[0] !== 1) return null;
    const [, template, period, createdOn, count, totals, rows] = data as unknown[];
    if (!isTemplateId(template) || typeof period !== "string" || !isValidISODate(createdOn)) return null;
    const firstDay = period.length === 4 ? `${period}-01-01` : `${period}-01`;
    if (!isValidISODate(firstDay) || periodOf(template, firstDay) !== period) return null;
    if (!Number.isSafeInteger(count) || Number(count) < 0) return null;
    if (!Array.isArray(totals) || !Array.isArray(rows)) return null;

    const categories = totals.map(([index, cents]) => {
      if (!CATEGORIES[index] || !isCents(cents)) throw new Error("bad total");
      return { category: CATEGORIES[index], cents };
    });
    const expenses = rows.map(([date, index, amountCents, description]): ExpenseInput => {
      const valid =
        isValidISODate(date) &&
        date.startsWith(`${period}-`) &&
        CATEGORIES[index] &&
        isCents(amountCents) &&
        typeof description === "string";
      if (!valid) throw new Error("bad expense");
      return { date, category: CATEGORIES[index], amountCents, description };
    });
    const totalCents = categories.reduce((sum, c) => sum + c.cents, 0);
    if (new Set(categories.map((c) => c.category)).size !== categories.length) return null;
    // Listed expenses must add up to what the summary says.
    if (expenses.length > 0) {
      const listed = expenses.map((e) => ({ ...e, id: "", createdAt: 0 }));
      if (expenses.length !== count || sumCents(listed) !== totalCents) return null;
    }
    return { template, period, createdOn, count: Number(count), totalCents, categories, expenses };
  } catch {
    return null;
  }
}
