import { readFileSync } from "node:fs";
import { sql } from "@vercel/postgres";
import { parseSplitwiseCsv } from "../lib/csv";

async function main() {
  const csv = readFileSync(process.argv[2] ?? "C:/Users/matth/Downloads/milano_2026-04-21_export.csv", "utf8");
  const parsed = parseSplitwiseCsv(csv, { matt: "Matthew", becky: "Rebecca" });
  console.log(`Parsed ${parsed.rows.length} rows, ${parsed.warnings.length} warnings`);
  if (parsed.warnings.length) console.log("Warnings:", parsed.warnings.slice(0, 5));

  let parserNetMatt = 0;
  let parserSettlementNet = 0;
  let negativeShare = 0;
  let shareGtAmount = 0;
  const examplesWeird: any[] = [];
  for (const r of parsed.rows) {
    if (r.kind === "expense") {
      if (r.payer_share_cents < 0) negativeShare++;
      if (r.payer_share_cents > r.amount_cents) {
        shareGtAmount++;
        if (examplesWeird.length < 5) examplesWeird.push(r);
      }
      const lent = r.amount_cents - r.payer_share_cents;
      if (r.payer_id === "matt") parserNetMatt += lent;
      else parserNetMatt -= lent;
    } else {
      if (r.from_user === "matt") parserSettlementNet += r.amount_cents;
      else parserSettlementNet -= r.amount_cents;
    }
  }
  console.log(`Parser-computed Matt net from expenses: £${(parserNetMatt/100).toFixed(2)}`);
  console.log(`Parser-computed Matt net from settlements: £${(parserSettlementNet/100).toFixed(2)}`);
  console.log(`Parser TOTAL Matt balance: £${((parserNetMatt + parserSettlementNet)/100).toFixed(2)}`);
  if (negativeShare) console.log(`  ⚠ ${negativeShare} rows had negative payer_share_cents`);
  if (shareGtAmount) {
    console.log(`  ⚠ ${shareGtAmount} rows had payer_share > amount`);
    console.log("  Examples:", JSON.stringify(examplesWeird, null, 2));
  }

  const dbExp = await sql`
    select coalesce(sum(case when payer_id = 'matt'
      then amount_cents - payer_share_cents
      else -(amount_cents - payer_share_cents) end), 0)::bigint as net,
    count(*) as n
    from splitwiser.expenses
  `;
  const dbSet = await sql`
    select coalesce(sum(case
      when from_user = 'matt' then amount_cents
      when to_user = 'matt' then -amount_cents
      else 0 end), 0)::bigint as net,
    count(*) as n
    from splitwiser.settlements
  `;
  const dbExpNet = Number(dbExp.rows[0].net);
  const dbSetNet = Number(dbSet.rows[0].net);
  console.log(`\nDB: ${dbExp.rows[0].n} expenses, ${dbSet.rows[0].n} settlements`);
  console.log(`DB Matt net from expenses: £${(dbExpNet/100).toFixed(2)}`);
  console.log(`DB Matt net from settlements: £${(dbSetNet/100).toFixed(2)}`);
  console.log(`DB TOTAL Matt balance: £${((dbExpNet + dbSetNet)/100).toFixed(2)}`);

  const byHash = new Map<string, any>();
  for (const r of parsed.rows) byHash.set(r.source_hash, r);
  const dbRows = await sql<{ source_hash: string; payer_id: string; amount_cents: number; payer_share_cents: number }>`
    select source_hash, payer_id, amount_cents, payer_share_cents
    from splitwiser.expenses
  `;
  let missMatches = 0;
  const examples: any[] = [];
  for (const d of dbRows.rows) {
    const p = byHash.get(d.source_hash);
    if (!p || p.kind !== "expense") continue;
    if (p.amount_cents !== d.amount_cents || p.payer_share_cents !== d.payer_share_cents || p.payer_id !== d.payer_id) {
      missMatches++;
      if (examples.length < 5) examples.push({ parser: p, db: d });
    }
  }
  console.log(`\n${missMatches} DB rows differ from what the parser would produce now.`);
  if (examples.length) console.log("First few mismatches:", JSON.stringify(examples, null, 2));
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
