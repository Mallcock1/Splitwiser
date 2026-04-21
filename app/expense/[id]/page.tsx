import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { sql, getUserNames, getSettings, type Expense } from "@/lib/db";
import { fmtMoney } from "@/lib/money";
import { categoryStyle } from "@/lib/categories";
import PageShell from "@/app/components/PageShell";
import EditForm from "./EditForm";

export const dynamic = "force-dynamic";

export default async function ExpenseDetail({ params }: { params: { id: string } }) {
  const me = await requireUser();
  const [{ rows }, names, { currency }] = await Promise.all([
    sql<Expense>`
      select id, payer_id, amount_cents, description, payer_share_cents,
             to_char(date, 'YYYY-MM-DD') as date,
             category, source_hash, created_at
      from splitwiser.expenses where id = ${params.id} limit 1
    `,
    getUserNames(),
    getSettings(),
  ]);
  if (rows.length === 0) notFound();
  const e = rows[0];
  const style = categoryStyle(e.category);

  return (
    <PageShell meName={names[me]} title="Expense">
      <div className="card p-4 sm:p-5 mb-4 flex items-center gap-4">
        <div
          className="w-14 h-14 rounded flex items-center justify-center text-2xl shrink-0"
          style={{ background: style.bg }}
        >
          {style.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-ink text-lg truncate">{e.description}</div>
          <div className="text-sm text-muted mt-0.5">
            {names[e.payer_id]} paid {fmtMoney(e.amount_cents, currency)} ·
            share {fmtMoney(e.payer_share_cents, currency)}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-2xl font-bold text-ink">{fmtMoney(e.amount_cents, currency)}</div>
          <div className="text-xs text-muted">{e.date}</div>
        </div>
      </div>
      <EditForm expense={e} names={names} currency={currency} />
    </PageShell>
  );
}
