"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { UserId } from "@/lib/db";
import { SUPPORTED_CURRENCIES } from "@/lib/money";

export default function SettingsForm({
  names, currency,
}: { names: Record<UserId, string>; currency: string }) {
  const router = useRouter();
  const [mattName, setMattName] = useState(names.matt);
  const [beckyName, setBeckyName] = useState(names.becky);
  const [cur, setCur] = useState(currency);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null); setMsg(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ matt_name: mattName, becky_name: beckyName, currency: cur }),
    });
    setBusy(false);
    if (res.ok) { setMsg("Saved."); router.refresh(); }
    else setErr((await res.json().catch(() => ({}))).error ?? "Failed to save");
  }

  return (
    <form onSubmit={save} className="card p-4 space-y-4">
      <div>
        <label className="label" htmlFor="matt">User 1 name</label>
        <input id="matt" className="input mt-1" value={mattName} onChange={e => setMattName(e.target.value)} required />
      </div>
      <div>
        <label className="label" htmlFor="becky">User 2 name</label>
        <input id="becky" className="input mt-1" value={beckyName} onChange={e => setBeckyName(e.target.value)} required />
      </div>
      <div>
        <label className="label" htmlFor="cur">Currency</label>
        <select id="cur" className="input mt-1" value={cur} onChange={e => setCur(e.target.value)}>
          {SUPPORTED_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      {msg && <div className="text-sm text-owed">{msg}</div>}
      {err && <div className="text-sm text-owe">{err}</div>}
      <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? "Saving…" : "Save"}</button>
      <div className="text-xs text-muted">
        To change the shared password, regenerate <code>AUTH_PASSWORD_HASH</code> and redeploy.
      </div>
    </form>
  );
}
