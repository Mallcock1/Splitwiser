// Shared input validation for money-handling endpoints.

// Upper bound: 10 billion cents ≈ £100M. Anything beyond is almost certainly a mistype.
export const MAX_CENTS = 10_000_000_000;

export const isPositiveCentsInt = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) > 0 && (n as number) < MAX_CENTS;

export const isNonNegativeCentsInt = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) < MAX_CENTS;

export const isIsoDate = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
