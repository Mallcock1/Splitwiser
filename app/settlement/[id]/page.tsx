import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { sql, getUserNames, getSettings, type Settlement } from "@/lib/db";
import { fmtMoney } from "@/lib/money";
import PageShell from "@/app/components/PageShell";
import EditForm from "./EditForm";

export const dynamic = "force-dynamic";

export default async function SettlementDetail({ params }: { params: { id: string } }) {
  const me = await requireUser();
  const [{ rows }, names, { currency }] = await Promise.all([
    sql<Settlement>`
      select id, from_user, to_user, amount_cents,
             to_char(date, 'YYYY-MM-DD') as date,
             source_hash, created_at
      from splitwiser.settlements where id = ${params.id} limit 1
    `,
    getUserNames(),
    getSettings(),
  ]);
  if (rows.length === 0) notFound();
  const s = rows[0];

  return (
    <PageShell meName={names[me]} title="Payment">
      <div className="card p-4 sm:p-5 mb-4 flex items-center gap-4">
        <div className="w-14 h-14 rounded flex items-center justify-center text-2xl shrink-0" style={{ background: "#e8faf5" }}>
          💸
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-ink text-lg truncate">
            {names[s.from_user]} paid {names[s.to_user]}
          </div>
          <div className="text-sm text-muted mt-0.5">{s.date}</div>
        </div>
        <div className="text-2xl font-bold text-ink shrink-0">{fmtMoney(s.amount_cents, currency)}</div>
      </div>
      <EditForm settlement={s} names={names} currency={currency} />
    </PageShell>
  );
}
