import { NextResponse } from "next/server";
import { sql, USER_IDS } from "@/lib/db";
import { isIsoDate, isPositiveCentsInt, isNonNegativeCentsInt } from "@/lib/validate";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { description, amount_cents, date, payer_id, payer_share_cents, category } = body ?? {};
  if (typeof description !== "string" || !description.trim()) return NextResponse.json({ error: "Description required" }, { status: 400 });
  if (!isPositiveCentsInt(amount_cents)) return NextResponse.json({ error: "Amount must be a positive integer of cents under the limit" }, { status: 400 });
  if (!USER_IDS.includes(payer_id)) return NextResponse.json({ error: "Invalid payer" }, { status: 400 });
  if (!isNonNegativeCentsInt(payer_share_cents) || payer_share_cents > amount_cents) return NextResponse.json({ error: "Invalid share" }, { status: 400 });
  if (!isIsoDate(date)) return NextResponse.json({ error: "Invalid date" }, { status: 400 });

  try {
    const { rows } = await sql`
      insert into splitwiser.expenses (description, amount_cents, payer_id, payer_share_cents, date, category)
      values (${description.trim()}, ${amount_cents}, ${payer_id}, ${payer_share_cents}, ${date}, ${category || null})
      returning *
    `;
    return NextResponse.json({ expense: rows[0] });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Insert failed" }, { status: 500 });
  }
}
