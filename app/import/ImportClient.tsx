"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { UserId } from "@/lib/db";
import { fmtMoney } from "@/lib/money";

type PreviewRow =
  | { kind: "expense"; date: string; description: string; amount_cents: number; payer_id: UserId; payer_share_cents: number; source_hash: string; duplicate: boolean }
  | { kind: "settlement"; date: string; amount_cents: number; from_user: UserId; to_user: UserId; source_hash: string; duplicate: boolean };

type Stats = { total: number; already_imported: number; new: number };

export default function ImportClient({
  names, currency,
}: { names: Record<UserId, string>; currency: string }) {
  const router = useRouter();
  const [rows, setRows] = useState<PreviewRow[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<null | { inserted: number; skipped: number }>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function preview(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setErr(null); setDone(null);
    const text = await file.text();
    const res = await fetch("/api/import?action=preview", {
      method: "POST", headers: { "content-type": "text/csv" }, body: text,
    });
    setBusy(false);
    if (!res.ok) { setErr((await res.json().catch(() => ({}))).error ?? "Parse failed"); return; }
    const data = await res.json();
    setRows(data.rows);
    setWarnings(data.warnings || []);
    setStats(data.stats);
  }

  async function commit() {
    if (!rows) return;
    const toImport = rows.filter(r => !r.duplicate);
    if (toImport.length === 0) { setErr("Nothing new to import."); return; }

    const CHUNK_SIZE = 200;
    setBusy(true); setErr(null); setProgress({ done: 0, total: toImport.length });
    let inserted = 0;
    let skipped = 0;

    for (let i = 0; i < toImport.length; i += CHUNK_SIZE) {
      const chunk = toImport.slice(i, i + CHUNK_SIZE);
      const res = await fetch("/api/import?action=commit", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ rows: chunk }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setErr(`Import failed at row ${i + 1}: ${body.error ?? "unknown error"}. Already imported: ${inserted}. Retry — it'll skip what's already in.`);
        setBusy(false);
        setProgress(null);
        return;
      }
      const body = await res.json();
      inserted += body.inserted ?? 0;
      skipped += body.skipped ?? 0;
      setProgress({ done: i + chunk.length, total: toImport.length });
    }

    setBusy(false);
    setProgress(null);
    setDone({ inserted, skipped });
  }

  return (
    <>
      <div className="card p-4 mb-4">
        <p className="text-sm text-muted mb-3">
          In Splitwise, open your group → Settings → Export as spreadsheet. Upload the CSV here to preview before importing.
        </p>
        <input type="file" accept=".csv,text/csv" onChange={preview} disabled={busy} className="text-sm" />
      </div>

      {warnings.length > 0 && (
        <div className="card p-3 mb-4 text-sm text-owe">
          {warnings.map((w, i) => <div key={i}>• {w}</div>)}
        </div>
      )}

      {done && (
        <div className="card p-4 mb-4">
          <div className="font-bold text-owed">Imported!</div>
          <div className="text-sm text-muted">{done.inserted} added · {done.skipped} skipped</div>
          <button className="btn-primary mt-3 w-full" onClick={() => { router.replace("/"); router.refresh(); }}>Go home</button>
        </div>
      )}

      {rows && stats && !done && (
        <>
          <div className="card p-4 mb-4">
            <div className="text-sm text-muted">Preview</div>
            <div className="font-bold">{stats.new} new to import</div>
            <div className="text-xs text-muted">{stats.already_imported} already in database · {stats.total} total in CSV</div>
            <button disabled={busy || stats.new === 0} onClick={commit} className="btn-primary mt-3 w-full">
              {busy
                ? progress ? `Importing ${progress.done}/${progress.total}…` : "Importing…"
                : `Import ${stats.new} row${stats.new === 1 ? "" : "s"}`}
            </button>
            {progress && (
              <div className="mt-3">
                <div className="h-2 w-full rounded-full bg-line overflow-hidden">
                  <div
                    className="h-full bg-brand transition-all"
                    style={{ width: `${progress.total === 0 ? 0 : Math.round((progress.done / progress.total) * 100)}%` }}
                  />
                </div>
                <div className="text-xs text-muted mt-1">
                  {progress.done} of {progress.total} rows
                  {progress.total > 0 && ` (${Math.round((progress.done / progress.total) * 100)}%)`}
                </div>
              </div>
            )}
            {err && <div className="text-sm text-owe mt-2">{err}</div>}
          </div>
          <div className="card divide-y divide-line">
            {rows.slice(0, 60).map((r, i) => (
              <div key={i} className={`px-4 py-2 text-sm flex justify-between gap-2 ${r.duplicate ? "opacity-50" : ""}`}>
                <div className="min-w-0">
                  <div className="truncate font-medium">
                    {r.kind === "expense" ? r.description : `Payment: ${names[r.from_user]} → ${names[r.to_user]}`}
                  </div>
                  <div className="text-xs text-muted">
                    {r.date}
                    {r.kind === "expense" && ` · ${names[r.payer_id]} paid`}
                    {r.duplicate && " · already imported"}
                  </div>
                </div>
                <div className="font-semibold">{fmtMoney(r.amount_cents, currency)}</div>
              </div>
            ))}
            {rows.length > 60 && <div className="px-4 py-2 text-xs text-muted">…and {rows.length - 60} more</div>}
          </div>
        </>
      )}
    </>
  );
}
