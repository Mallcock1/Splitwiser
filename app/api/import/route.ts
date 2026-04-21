import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { getUserNames } from "@/lib/db";
import { parseSplitwiseCsv, type ParsedRow } from "@/lib/csv";

export async function POST(req: Request) {
  const action = new URL(req.url).searchParams.get("action");

  if (action === "preview") {
    const csv = await req.text();
    const names = await getUserNames();
    const parsed = parseSplitwiseCsv(csv, names);

    const expenseHashes = parsed.rows.filter(r => r.kind === "expense").map(r => r.source_hash);
    const settlementHashes = parsed.rows.filter(r => r.kind === "settlement").map(r => r.source_hash);

    const existing = new Set<string>();
    if (expenseHashes.length) {
      const { rows } = await sql.query<{ source_hash: string }>(
        "select source_hash from splitwiser.expenses where source_hash = any($1::text[])",
        [expenseHashes],
      );
      rows.forEach(r => existing.add(r.source_hash));
    }
    if (settlementHashes.length) {
      const { rows } = await sql.query<{ source_hash: string }>(
        "select source_hash from splitwiser.settlements where source_hash = any($1::text[])",
        [settlementHashes],
      );
      rows.forEach(r => existing.add(r.source_hash));
    }

    // Within a single date, Splitwise's UI shows the most-recently-added entry at the top,
    // which is the REVERSE of the CSV export order (the CSV is oldest-first within a day).
    const csvIndex = new Map(parsed.rows.map((r, i) => [r.source_hash, i]));
    const rowsWithDup = parsed.rows
      .map(r => ({ ...r, duplicate: existing.has(r.source_hash) }))
      .sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return (csvIndex.get(b.source_hash) ?? 0) - (csvIndex.get(a.source_hash) ?? 0);
      });
    const newCount = rowsWithDup.filter(r => !r.duplicate).length;
    return NextResponse.json({
      rows: rowsWithDup,
      warnings: parsed.warnings,
      currency: parsed.currency,
      stats: { total: rowsWithDup.length, already_imported: existing.size, new: newCount },
    });
  }

  if (action === "commit") {
    const body = await req.json().catch(() => ({}));
    const rows: ParsedRow[] = body?.rows;
    if (!Array.isArray(rows) || rows.length === 0)
      return NextResponse.json({ error: "rows required" }, { status: 400 });

    const expenses = rows.filter((r): r is Extract<ParsedRow, { kind: "expense" }> => r.kind === "expense");
    const settlements = rows.filter((r): r is Extract<ParsedRow, { kind: "settlement" }> => r.kind === "settlement");

    let inserted = 0;
    let skipped = 0;

    try {
      if (expenses.length) {
        const cols = 7; // description, amount_cents, payer_id, payer_share_cents, date, category, source_hash
        const params: (string | number | null)[] = [];
        const placeholders = expenses.map((r, i) => {
          params.push(r.description, r.amount_cents, r.payer_id, r.payer_share_cents, r.date, r.category, r.source_hash);
          const b = i * cols;
          return `($${b+1}, $${b+2}, $${b+3}, $${b+4}, $${b+5}, $${b+6}, $${b+7})`;
        }).join(",");
        const { rowCount } = await sql.query(
          `insert into splitwiser.expenses
             (description, amount_cents, payer_id, payer_share_cents, date, category, source_hash)
           values ${placeholders}
           on conflict (source_hash) do nothing`,
          params,
        );
        inserted += rowCount ?? 0;
        skipped += expenses.length - (rowCount ?? 0);
      }

      if (settlements.length) {
        const cols = 5; // from_user, to_user, amount_cents, date, source_hash
        const params: (string | number | null)[] = [];
        const placeholders = settlements.map((r, i) => {
          params.push(r.from_user, r.to_user, r.amount_cents, r.date, r.source_hash);
          const b = i * cols;
          return `($${b+1}, $${b+2}, $${b+3}, $${b+4}, $${b+5})`;
        }).join(",");
        const { rowCount } = await sql.query(
          `insert into splitwiser.settlements
             (from_user, to_user, amount_cents, date, source_hash)
           values ${placeholders}
           on conflict (source_hash) do nothing`,
          params,
        );
        inserted += rowCount ?? 0;
        skipped += settlements.length - (rowCount ?? 0);
      }
    } catch (e: any) {
      return NextResponse.json({ error: e.message ?? "Import failed", inserted, skipped }, { status: 500 });
    }

    return NextResponse.json({ inserted, skipped });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
