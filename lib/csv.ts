import { createHash } from "crypto";
import type { UserId } from "./db";

export type ParsedExpense = {
  kind: "expense";
  date: string;
  description: string;
  category: string | null;
  amount_cents: number;
  payer_id: UserId;
  payer_share_cents: number;
  source_hash: string;
};

export type ParsedSettlement = {
  kind: "settlement";
  date: string;
  amount_cents: number;
  from_user: UserId;
  to_user: UserId;
  source_hash: string;
};

export type ParsedRow = ParsedExpense | ParsedSettlement;

export type ParseResult = {
  rows: ParsedRow[];
  warnings: string[];
  currency: string | null;
};

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = false;
      } else cur += c;
    } else {
      if (c === ",") { out.push(cur); cur = ""; }
      else if (c === '"') inQ = true;
      else cur += c;
    }
  }
  out.push(cur);
  return out.map(s => s.trim());
}

const num = (s: string): number => {
  if (!s) return 0;
  const cleaned = s.replace(/[^0-9.\-]/g, "");
  const n = parseFloat(cleaned);
  return isFinite(n) ? n : 0;
};

const cents = (dollars: number): number => Math.round(dollars * 100);

// Splitwise export columns: Date, Description, Category, Cost, Currency, <Name1>, <Name2>
// Per-user column = (amount paid) - (amount owed). Positive means that user paid more than their share.
// We accept any two user columns (matched to our seeded names, or the first two non-reserved columns).
export function parseSplitwiseCsv(csv: string, userNames: Record<UserId, string>): ParseResult {
  const lines = csv.replace(/\r\n?/g, "\n").split("\n").filter(l => l.trim().length > 0);
  if (lines.length < 2) return { rows: [], warnings: ["CSV is empty"], currency: null };

  const header = splitCsvLine(lines[0]).map(h => h.toLowerCase());
  const idx = (name: string) => header.findIndex(h => h === name.toLowerCase());

  const dateIdx = idx("date");
  const descIdx = idx("description");
  const catIdx = idx("category");
  const costIdx = idx("cost");
  const curIdx = idx("currency");

  const reserved = new Set(["date", "description", "category", "cost", "currency"]);
  const userCols: { userId: UserId; col: number }[] = [];
  for (const [id, name] of Object.entries(userNames) as [UserId, string][]) {
    const c = header.findIndex(h => h === name.toLowerCase());
    if (c >= 0) userCols.push({ userId: id, col: c });
  }
  if (userCols.length < 2) {
    const extra = header.map((h, i) => ({ h, i })).filter(x => !reserved.has(x.h));
    const seeded: UserId[] = ["matt", "becky"];
    userCols.length = 0;
    for (let k = 0; k < Math.min(2, extra.length); k++) {
      userCols.push({ userId: seeded[k], col: extra[k].i });
    }
  }

  const warnings: string[] = [];
  if (dateIdx < 0 || descIdx < 0 || costIdx < 0 || userCols.length < 2) {
    warnings.push("Missing expected columns (Date, Description, Cost, and two user columns).");
    return { rows: [], warnings, currency: null };
  }

  const rows: ParsedRow[] = [];
  let currency: string | null = null;
  // Disambiguates legit duplicate rows (e.g. two identical expenses on the same day).
  // First occurrence uses the plain hash; subsequent ones append "|N" before hashing again.
  const seenCount = new Map<string, number>();

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const date = cols[dateIdx];
    const description = cols[descIdx] ?? "";
    const category = catIdx >= 0 ? (cols[catIdx] || null) : null;
    const cost = num(cols[costIdx]);
    const rowCur = curIdx >= 0 ? cols[curIdx] : null;
    if (rowCur) {
      if (!currency) currency = rowCur;
      else if (currency !== rowCur) {
        warnings.push(`Row ${i + 1}: currency ${rowCur} differs from ${currency}, skipping.`);
        continue;
      }
    }
    const u0 = { userId: userCols[0].userId, net: num(cols[userCols[0].col]) };
    const u1 = { userId: userCols[1].userId, net: num(cols[userCols[1].col]) };

    const baseHash = createHash("sha256")
      .update(`${date}|${description}|${cost.toFixed(2)}|${u0.net.toFixed(2)}|${u1.net.toFixed(2)}`)
      .digest("hex")
      .slice(0, 32);
    const seen = seenCount.get(baseHash) ?? 0;
    seenCount.set(baseHash, seen + 1);
    const hash = seen === 0
      ? baseHash
      : createHash("sha256").update(`${baseHash}|${seen}`).digest("hex").slice(0, 32);

    // Splitwise exports payments two ways:
    //   (a) "Settle-up" row: category = "Payment", cost = the payment amount,
    //       sender's user-column = +amount, receiver's = -amount.
    //   (b) Legacy/edge case: cost = 0 with "payment" in the description.
    // In both, the SENDER (from_user) is the one with POSITIVE net (their debt shrank),
    // the RECEIVER (to_user) has NEGATIVE net.
    const isPayment =
      (category ?? "").toLowerCase() === "payment" ||
      (description.toLowerCase().includes("payment") && cost === 0);
    if (isPayment) {
      // Sender has positive net, receiver has negative net.
      const sender = u0.net > 0 ? u0 : u1;
      const receiver = u0.net < 0 ? u0 : u1;
      const amt_cents = cost > 0 ? cents(cost) : Math.abs(cents(sender.net));
      if (amt_cents === 0) continue;
      if (sender.userId === receiver.userId) {
        warnings.push(`Row ${i + 1}: payment could not determine sender/receiver, skipped.`);
        continue;
      }
      rows.push({
        kind: "settlement",
        date,
        amount_cents: amt_cents,
        from_user: sender.userId,
        to_user: receiver.userId,
        source_hash: hash,
      });
      continue;
    }

    if (cost <= 0) {
      warnings.push(`Row ${i + 1}: non-positive cost, skipped.`);
      continue;
    }

    let payer: typeof u0;
    if (u0.net > 0 && u1.net <= 0) payer = u0;
    else if (u1.net > 0 && u0.net <= 0) payer = u1;
    else if (u0.net === 0 && u1.net === 0) {
      warnings.push(`Row ${i + 1}: cannot determine payer, skipped.`);
      continue;
    } else payer = u0.net > u1.net ? u0 : u1;

    const other = payer === u0 ? u1 : u0;
    const amount_cents = cents(cost);
    const payer_share_cents = Math.max(0, amount_cents - Math.abs(cents(other.net)));

    rows.push({
      kind: "expense",
      date,
      description,
      category,
      amount_cents,
      payer_id: payer.userId,
      payer_share_cents: Math.min(amount_cents, payer_share_cents),
      source_hash: hash,
    });
  }

  return { rows, warnings, currency };
}
