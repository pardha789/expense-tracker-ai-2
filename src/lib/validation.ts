import { isValidISODate } from "./dates";
import { parseAmountToCents } from "./money";
import { isCategory, type ExpenseInput } from "./types";

export const MAX_DESCRIPTION = 120;
const MAX_CENTS = 100_000_000;

export interface FormValues {
  amount: string;
  date: string;
  category: string;
  description: string;
}

export type FormErrors = Partial<Record<keyof FormValues, string>>;

export type ValidationResult =
  | { ok: true; value: ExpenseInput }
  | { ok: false; errors: FormErrors };

export function validateExpense(values: FormValues, today: string): ValidationResult {
  const errors: FormErrors = {};
  const amountCents = parseAmountToCents(values.amount);
  const description = values.description.trim();
  const { category, date } = values;

  if (!values.amount.trim()) errors.amount = "Enter an amount.";
  else if (amountCents === null) errors.amount = "Enter a number like 12.50.";
  else if (amountCents === 0) errors.amount = "Amount must be more than zero.";
  else if (amountCents > MAX_CENTS) errors.amount = "Amount can’t be more than $1,000,000.";

  if (!date) errors.date = "Choose a date.";
  else if (!isValidISODate(date) || date < "1900-01-01") errors.date = "Enter a valid date.";
  else if (date > today) errors.date = "Date can’t be in the future.";

  if (!isCategory(category)) errors.category = "Choose a category.";

  if (!description) errors.description = "Enter a description.";
  else if (description.length > MAX_DESCRIPTION)
    errors.description = `Keep it to ${MAX_DESCRIPTION} characters or fewer.`;

  if (Object.keys(errors).length > 0 || amountCents === null || !isCategory(category)) {
    return { ok: false, errors };
  }
  return { ok: true, value: { amountCents, date, category, description } };
}
