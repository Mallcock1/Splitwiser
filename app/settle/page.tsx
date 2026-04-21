import { requireUser } from "@/lib/auth";
import { computeBalance } from "@/lib/balance";
import { getUserNames, getSettings, type UserId } from "@/lib/db";
import { fmtMoney } from "@/lib/money";
import PageShell from "@/app/components/PageShell";
import SettleForm from "./SettleForm";

export const dynamic = "force-dynamic";

export default async function SettlePage() {
  const me = await requireUser();
  const [bal, names, { currency }] = await Promise.all([
    computeBalance(me),
    getUserNames(),
    getSettings(),
  ]);

  let from: UserId;
  let to: UserId;
  if (bal.net_cents >= 0) { from = bal.other; to = me; }
  else { from = me; to = bal.other; }

  const suggested_cents = Math.abs(bal.net_cents);

  return (
    <PageShell meName={names[me]} title="Settle up">
      <div className="card p-4 sm:p-5 mb-4">
        <div className="label">Current balance</div>
        <div className="text-xl font-bold mt-1">
          {suggested_cents === 0
            ? "You are settled up"
            : bal.net_cents > 0
            ? <span className="text-owed">{names[bal.other]} owes you {fmtMoney(suggested_cents, currency)}</span>
            : <span className="text-owe">You owe {names[bal.other]} {fmtMoney(suggested_cents, currency)}</span>}
        </div>
      </div>
      {suggested_cents > 0 && <SettleForm from={from} to={to} suggestedCents={suggested_cents} names={names} currency={currency} />}
    </PageShell>
  );
}
