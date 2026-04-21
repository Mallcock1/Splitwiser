"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type { UserId } from "@/lib/db";
import { parseCents } from "@/lib/money";
import { todayLocal } from "@/lib/date";
import SplitPicker from "@/app/components/SplitPicker";
import CategoryPicker from "@/app/components/CategoryPicker";

export default function AddForm({
  names, currency,
}: { names: Record<UserId, string>; currency: string }) {
  const router = useRouter();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayLocal());
  const [payer, setPayer] = useState<UserId>("matt");
  const [payerShareCents, setPayerShareCents] = useState<number>(0);
  const [splitValid, setSplitValid] = useState<boolean>(false);
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const amountCents = parseCents(amount);
  const amountValid = isFinite(amountCents) && amountCents > 0;

  const handleSplit = useCallback((p: number, v: boolean) => {
    setPayerShareCents(p);
    setSplitValid(v);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!amountValid) { setErr("Amount must be greater than 0"); return; }
    if (!splitValid) { setErr("Check the split — shares must match the total."); return; }
    setBusy(true); setErr(null);
    const res = await fetch("/api/expenses", {
      method: "POST",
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

  return (
    <>
      <form onSubmit={submit} className="card p-4 space-y-4">
        <div>
          <label className="label" htmlFor="d">Description</label>
          <input id="d" autoFocus className="input mt-1" value={description} onChange={e => setDescription(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="a">Amount ({currency})</label>
            <input id="a" type="number" step="0.01" min="0" inputMode="decimal" className="input mt-1" value={amount} onChange={e => setAmount(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="dt">Date</label>
            <input id="dt" type="date" className="input mt-1" value={date} onChange={e => setDate(e.target.value)} required />
          </div>
        </div>
        <div>
          <label className="label">Category (optional)</label>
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
          onChange={handleSplit}
        />
        {err && <div className="text-sm text-owe">{err}</div>}
        <button type="submit" disabled={busy || !amountValid || !splitValid} className="btn-primary w-full">
          {busy ? "Saving…" : "Save expense"}
        </button>
      </form>
    </>
  );
}
