export const toCents = (dollars: number): number => Math.round(dollars * 100);
export const fromCents = (cents: number): number => cents / 100;

// Parse an input string like "12.34" into integer cents. Returns NaN for invalid input.
export const parseCents = (s: string): number => {
  const n = parseFloat(s);
  return isFinite(n) ? Math.round(n * 100) : NaN;
};

// Always format as the configured currency. Locale fixed to en-US for predictable symbol placement.
export const fmtMoney = (cents: number, currency = "USD"): string =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(Math.abs(cents) / 100);

export const SUPPORTED_CURRENCIES = ["USD", "CAD", "GBP", "EUR", "AUD", "NZD", "JPY", "INR"] as const;
