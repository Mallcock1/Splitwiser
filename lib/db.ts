import { cache } from "react";
import { sql } from "@vercel/postgres";
export { sql };
export { USER_IDS, otherUser, type UserId } from "./users";
import type { UserId } from "./users";

export type Expense = {
  id: string;
  payer_id: UserId;
  amount_cents: number;
  description: string;
  payer_share_cents: number;
  date: string;
  category: string | null;
  source_hash: string | null;
  created_at: string;
};

export type Settlement = {
  id: string;
  from_user: UserId;
  to_user: UserId;
  amount_cents: number;
  date: string;
  source_hash: string | null;
  created_at: string;
};

// Cached per React request — a single SELECT is reused across the tree.
export const getUserNames = cache(async (): Promise<Record<UserId, string>> => {
  const { rows } = await sql<{ id: UserId; name: string }>`
    select id, name from splitwiser.users
  `;
  const out: Record<UserId, string> = { matt: "Matt", becky: "Becky" };
  for (const r of rows) out[r.id] = r.name;
  return out;
});

export const getSettings = cache(async (): Promise<{ currency: string }> => {
  const { rows } = await sql<{ key: string; value: string }>`
    select key, value from splitwiser.settings
  `;
  const map = new Map(rows.map(r => [r.key, r.value]));
  return { currency: map.get("currency") || "USD" };
});
