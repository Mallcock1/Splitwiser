"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Settlement, UserId } from "@/lib/db";
import { fromCents, parseCents } from "@/lib/money";

export default function EditForm({
  settlement, names, currency,
}: { settlement: Settlement; names: Record<UserId, string>; currency: string }) {
  const router = useRouter();
  const [from, setFrom] = useState<UserId>(settlement.from_user);
  const [amount, setAmount] = useState(fromCents(settlement.amount_cents).toFixed(2));
  const [date, setDate] = useState(settlement.date);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const to: UserId = from === "matt" ? "becky" : "matt";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const amount_cents = parseCents(amount);
    if (!(amount_cents > 0)) { setErr("Amount must be > 0"); return; }
    setBusy(true); setErr(null);
    const res = await fetch(`/api/settlements/${settlement.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ from_user: from, to_user: to, amount_cents, date }),
    });
    setBusy(false);
    if (res.ok) { router.replace("/"); router.refresh(); }
    else setErr((await res.json().catch(() => ({}))).error ?? "Failed to save");
  }

  async function remove() {
    if (!confirm("Delete this payment?")) return;
    setBusy(true); setErr(null);
    const res = await fetch(`/api/settlements/${settlement.id}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok || res.status === 404) {
      router.replace("/"); router.refresh();
    } else {
      const body = await res.json().catch(() => ({} as any));
      setErr(body.error ?? `Failed to delete (status ${res.status})`);
    }
  }

  return (
    <form onSubmit={save} className="card p-4 space-y-4">
      <div>
        <div className="label mb-2">Paid by</div>
        <div className="grid grid-cols-2 gap-2">
          {(["matt", "becky"] as const).map(u => (
            <button key={u} type="button" onClick={() => setFrom(u)} className={`btn ${from === u ? "bg-brand text-white" : "btn-outline"}`}>
              {names[u]}
            </button>
          ))}
        </div>
        <div className="text-xs text-muted mt-2">Paid to {names[to]}.</div>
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
      {err && <div className="text-sm text-owe">{err}</div>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn-primary flex-1">{busy ? "Saving…" : "Save"}</button>
        <button type="button" onClick={remove} disabled={busy} className="btn-danger">Delete</button>
      </div>
    </form>
  );
}
