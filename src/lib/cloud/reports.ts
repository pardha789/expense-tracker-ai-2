import { rowsToCsv } from "../csv";
import { formatDate, formatMonth, monthOf } from "../dates";
import { sumCents } from "../expenses";
import { centsToDecimal, formatCents } from "../money";
import { CATEGORIES, type Category, type Expense } from "../types";

export type TemplateId = "tax" | "monthly" | "analysis";

export const TEMPLATES: Record<
  TemplateId,
  { label: string; description: string; span: "month" | "year" }
> = {
  tax: {
    label: "Tax Report",
    description: "Every expense in a year, grouped by category with subtotals",
    span: "year",
  },
  monthly: {
    label: "Monthly Summary",
    description: "One month’s totals and share of spending by category",
    span: "month",
  },
  analysis: {
    label: "Category Analysis",
    description: "Each category across the four quarters of a year",
    span: "year",
  },
};
export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];
export const isTemplateId = (value: unknown): value is TemplateId =>
  TEMPLATE_IDS.includes(value as TemplateId);

/** A cell is text, or money in cents. */
export type Cell = string | { cents: number };

export interface Report {
  template: TemplateId;
  /** YYYY or YYYY-MM, depending on the template. */
  period: string;
  title: string;
  columns: string[];
  rows: { cells: Cell[]; strong?: boolean }[];
  /** The expenses the report covers, oldest first. */
  expenses: Expense[];
  totalCents: number;
  categories: { category: Category; cents: number; count: number }[];
  /** Changes whenever the report's contents would. */
  fingerprint: string;
}

/** The period of this template's kind that contains a date. */
export const periodOf = (template: TemplateId, date: string) =>
  TEMPLATES[template].span === "year" ? date.slice(0, 4) : monthOf(date);

export const formatPeriod = (period: string) =>
  period.length === 4 ? period : formatMonth(period);

/** Periods with expenses, plus the current one, newest first. */
export function availablePeriods(expenses: Expense[], template: TemplateId, today: string): string[] {
  const periods = new Set(expenses.map((e) => periodOf(template, e.date)));
  periods.add(periodOf(template, today));
  return [...periods].sort().reverse();
}

export function buildReport(all: Expense[], template: TemplateId, period: string): Report {
  const expenses = all
    .filter((e) => e.date.startsWith(`${period}-`))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const totalCents = sumCents(expenses);
  const categories = CATEGORIES.map((category) => {
    const matching = expenses.filter((e) => e.category === category);
    return { category, cents: sumCents(matching), count: matching.length };
  })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.cents - a.cents);
  const base = { expenses, totalCents, categories };
  const table = { tax, monthly, analysis }[template](base);
  return {
    template,
    period,
    title: `${TEMPLATES[template].label}, ${formatPeriod(period)}`,
    ...table,
    ...base,
    fingerprint: hash(JSON.stringify(table.rows)),
  };
}

type Base = Pick<Report, "expenses" | "totalCents" | "categories">;
type Table = Pick<Report, "columns" | "rows">;

function tax({ expenses, totalCents, categories }: Base): Table {
  return {
    columns: ["Category", "Date", "Description", "Amount"],
    rows: [
      ...categories.flatMap(({ category, cents }) => [
        ...expenses
          .filter((e) => e.category === category)
          .map((e) => ({ cells: [category, e.date, e.description, { cents: e.amountCents }] })),
        { cells: [`${category} subtotal`, "", "", { cents }], strong: true },
      ]),
      { cells: ["Total", "", "", { cents: totalCents }], strong: true },
    ],
  };
}

function monthly({ expenses, totalCents, categories }: Base): Table {
  return {
    columns: ["Category", "Expenses", "Share", "Amount"],
    rows: [
      ...categories.map(({ category, cents, count }) => ({
        cells: [category, String(count), `${((cents / totalCents) * 100).toFixed(1)}%`, { cents }],
      })),
      {
        cells: ["Total", String(expenses.length), totalCents ? "100.0%" : "", { cents: totalCents }],
        strong: true,
      },
    ],
  };
}

function analysis({ expenses, totalCents, categories }: Base): Table {
  const quarterOf = (e: Expense) => Math.ceil(Number(e.date.slice(5, 7)) / 3);
  const quarters = (rows: Expense[]) =>
    [1, 2, 3, 4].map((q) => ({ cents: sumCents(rows.filter((e) => quarterOf(e) === q)) }));
  return {
    columns: ["Category", "Q1", "Q2", "Q3", "Q4", "Total"],
    rows: [
      ...categories.map(({ category, cents }) => ({
        cells: [category, ...quarters(expenses.filter((e) => e.category === category)), { cents }],
      })),
      { cells: ["Total", ...quarters(expenses), { cents: totalCents }], strong: true },
    ],
  };
}

export const reportToCsv = (report: Report) =>
  rowsToCsv([
    report.columns,
    ...report.rows.map((r) =>
      r.cells.map((c) => (typeof c === "string" ? c : centsToDecimal(c.cents))),
    ),
  ]);

/** For example "monthly-summary-2026-12". */
export const reportFilename = ({ template, period }: Pick<Report, "template" | "period">) =>
  `${TEMPLATES[template].label.toLowerCase().replace(/ /g, "-")}-${period}`;

/** A plain-text summary for an email body. */
export function reportToText(report: Report, today: string): string {
  return [
    report.title,
    `Total: ${formatCents(report.totalCents)} across ${report.expenses.length} ${report.expenses.length === 1 ? "expense" : "expenses"}`,
    "",
    ...report.categories.map((c) => `${c.category}: ${formatCents(c.cents)}`),
    "",
    `Created ${formatDate(today)}`,
  ].join("\n");
}

/** 53-bit string hash (cyrb53). Detects changes; not for security. */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
