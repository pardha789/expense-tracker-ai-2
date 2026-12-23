// Dates are YYYY-MM-DD strings and months are YYYY-MM strings. Both sort and
// compare correctly as plain strings. Never use `new Date("YYYY-MM-DD")`: it
// parses as UTC and shows the previous day west of Greenwich.

const pad = (n: number) => String(n).padStart(2, "0");

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

function parse(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d ?? 1);
}

export function isValidISODate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    toISODate(parse(value)) === value
  );
}

export function addDays(iso: string, days: number): string {
  const d = parse(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** 0 is Sunday. */
export const weekday = (iso: string) => parse(iso).getDay();

export const monthOf = (iso: string) => iso.slice(0, 7);

export function addMonths(month: string, count: number): string {
  const d = parse(month);
  d.setMonth(d.getMonth() + count);
  return monthOf(toISODate(d));
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export function formatDate(iso: string): string {
  return parse(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatMonth(month: string, style: "long" | "short" = "long"): string {
  return parse(month).toLocaleDateString(
    "en-US",
    style === "long" ? { month: "long", year: "numeric" } : { month: "short" },
  );
}
