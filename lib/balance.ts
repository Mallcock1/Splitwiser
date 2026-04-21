import { sql, type UserId, otherUser } from "./db";

export type Balance = {
  me: UserId;
  other: UserId;
  net_cents: number;  // positive = other owes me; negative = I owe other
};

export async function computeBalance(me: UserId): Promise<Balance> {
  const [exp, set] = await Promise.all([
    sql<{ net: string }>`
      select coalesce(sum(
        case when payer_id = ${me}
          then amount_cents - payer_share_cents
          else -(amount_cents - payer_share_cents)
        end
      ), 0)::bigint as net
      from splitwiser.expenses
    `,
    sql<{ net: string }>`
      select coalesce(sum(
        case
          when from_user = ${me} then amount_cents
          when to_user   = ${me} then -amount_cents
          else 0
        end
      ), 0)::bigint as net
      from splitwiser.settlements
    `,
  ]);

  const net_cents = Number(exp.rows[0]?.net ?? 0) + Number(set.rows[0]?.net ?? 0);
  return { me, other: otherUser(me), net_cents };
}
