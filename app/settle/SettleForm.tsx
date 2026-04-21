"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { UserId } from "@/lib/db";
import { fromCents, parseCents } from "@/lib/money";
import { todayLocal } from "@/lib/date";

export default function SettleForm({
  from, to, suggestedCents, names, currency,
}: {
  from: UserId; to: UserId; suggestedCents: number;
  names: Record<UserId, string>; currency: string;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(fromCents(suggestedCents).toFixed(2));
  const [date, setDate] = useState(todayLocal());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount_cents = parseCents(amount);
    if (!(amount_cents > 0)) { setErr("Amount must be > 0"); return; }
    setBusy(true); setErr(null);
    const res = await fetch("/api/settle", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ from_user: from, to_user: to, amount_cents, date }),
    });
    setBusy(false);
    if (res.ok) { router.replace("/"); router.refresh(); }
    else setErr((await res.json().catch(() => ({}))).error ?? "Failed to save");
  }

  return (
    <form onSubmit={submit} className="card p-4 space-y-4">
      <div className="text-sm">
        <span className="font-semibold">{names[from]}</span>
        <span className="text-muted"> pays </span>
        <span className="font-semibold">{names[to]}</span>
      </div>
      <div>
        <label className="label">Amount ({currency})</label>
        <input type="number" step="0.01" min="0" inputMode="decimal" className="input mt-1" value={amount} onChange={e => setAmount(e.target.value)} required />
      </div>
      <div>
        <label className="label">Date</label>
        <input type="date" className="input mt-1" value={date} onChange={e => setDate(e.target.value)} required />
      </div>
      {err && <div className="text-sm text-owe">{err}</div>}
      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? "Saving…" : "Record payment"}
      </button>
    </form>
  );
}
