"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type { Expense, UserId } from "@/lib/db";
import { fromCents, parseCents } from "@/lib/money";
import SplitPicker, { inferMode } from "@/app/components/SplitPicker";
import CategoryPicker from "@/app/components/CategoryPicker";

export default function EditForm({
  expense, names, currency,
}: { expense: Expense; names: Record<UserId, string>; currency: string }) {
  const router = useRouter();
  const [description, setDescription] = useState(expense.description);
  const [amount, setAmount] = useState(fromCents(expense.amount_cents).toFixed(2));
  const [date, setDate] = useState(expense.date);
  const [payer, setPayer] = useState<UserId>(expense.payer_id);
  const [category, setCategory] = useState(expense.category ?? "");
  const [payerShareCents, setPayerShareCents] = useState<number>(expense.payer_share_cents);
  const [splitValid, setSplitValid] = useState<boolean>(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const amountCents = parseCents(amount);
  const amountValid = isFinite(amountCents) && amountCents > 0;

  const handleSplit = useCallback((p: number, v: boolean) => {
    setPayerShareCents(p);
    setSplitValid(v);
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!amountValid) { setErr("Amount must be > 0"); return; }
    if (!splitValid) { setErr("Check the split — shares must match the total."); return; }
    setBusy(true); setErr(null);
    const res = await fetch(`/api/expenses/${expense.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        description, amount_cents: amountCents, date,
        payer_id: payer, payer_share_cents: payerShareCents,
        category: category.trim() || null,
      }),
    });
    setBusy(false);
    if (res.ok) { router.replace("/"); router.refresh(); }
    else setErr((await res.json().catch(() => ({}))).error ?? "Failed to save");
  }

  async function remove() {
    if (!confirm("Delete this expense?")) return;
    setBusy(true); setErr(null);
    const res = await fetch(`/api/expenses/${expense.id}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok || res.status === 404) {
      // 404 means it was already gone — treat as success from the user's perspective.
      router.replace("/"); router.refresh();
    } else {
      const body = await res.json().catch(() => ({} as any));
      setErr(body.error ?? `Failed to delete (status ${res.status})`);
    }
  }

  return (
    <form onSubmit={save} className="card p-4 space-y-4">
      <div>
        <label className="label">Description</label>
        <input className="input mt-1" value={description} onChange={e => setDescription(e.target.value)} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Amount ({currency})</label>
          <input type="number" step="0.01" min="0" inputMode="decimal" className="input mt-1" value={amount} onChange={e => setAmount(e.target.value)} required />
        </div>
        <div>
          <label className="label">Date</label>
          <input type="date" className="input mt-1" value={date} onChange={e => setDate(e.target.value)} required />
        </div>
      </div>
      <div>
        <label className="label">Category</label>
        <div className="mt-1">
          <CategoryPicker value={category} onChange={setCategory} />
        </div>
      </div>
      <div>
        <div className="label mb-2">Paid by</div>
        <div className="grid grid-cols-2 gap-2">
          {(["matt", "becky"] as const).map(u => (
            <button key={u} type="button" onClick={() => setPayer(u)} className={`btn ${payer === u ? "bg-brand text-white" : "btn-outline"}`}>
              {names[u]}
            </button>
          ))}
        </div>
      </div>
      <SplitPicker
        amountCents={amountValid ? amountCents : 0}
        payer={payer}
        names={names}
        currency={currency}
        initialMode={inferMode(expense.amount_cents, expense.payer_share_cents)}
        initialPayerShareCents={expense.payer_share_cents}
        onChange={handleSplit}
      />
      {err && <div className="text-sm text-owe">{err}</div>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !amountValid || !splitValid} className="btn-primary flex-1">
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={remove} disabled={busy} className="btn-danger">Delete</button>
      </div>
    </form>
  );
}
