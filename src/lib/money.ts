const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const compact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const formatCents = (cents: number) => currency.format(cents / 100);

/** Short form for chart labels: $842, $12.9K. */
export const formatCentsShort = (cents: number) =>
  (Math.abs(cents) < 1_000_000 ? whole : compact).format(cents / 100);

/** Cents as a plain decimal string: 1250 -> "12.50". */
export const centsToDecimal = (cents: number) => (cents / 100).toFixed(2);

/**
 * Parses typed amounts such as "12.5", "$1,234.50". Returns null for anything
 * ambiguous, including "12,50", rather than guessing.
 */
export function parseAmountToCents(input: string): number | null {
  const text = input.trim().replace(/^\$\s*/, "");
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(text)) return null;
  const [units, fraction = ""] = text.replace(/,/g, "").split(".");
  return Number(units) * 100 + Number(fraction.padEnd(2, "0"));
}
