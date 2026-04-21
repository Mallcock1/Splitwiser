// Today's date in the local timezone, formatted YYYY-MM-DD.
// Using toISOString() here is a bug — it's UTC, so after ~4pm Pacific the default is tomorrow.
export function todayLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
