import { NextResponse } from "next/server";
import { sql, USER_IDS } from "@/lib/db";
import { isIsoDate, isPositiveCentsInt, isNonNegativeCentsInt } from "@/lib/validate";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  const { description, amount_cents, date, payer_id, payer_share_cents, category } = body ?? {};
  if (typeof description !== "string" || !description.trim()) return NextResponse.json({ error: "Description required" }, { status: 400 });
  if (!isPositiveCentsInt(amount_cents)) return NextResponse.json({ error: "Amount must be a positive integer of cents under the limit" }, { status: 400 });
  if (!USER_IDS.includes(payer_id)) return NextResponse.json({ error: "Invalid payer" }, { status: 400 });
  if (!isNonNegativeCentsInt(payer_share_cents) || payer_share_cents > amount_cents) return NextResponse.json({ error: "Invalid share" }, { status: 400 });
  if (!isIsoDate(date)) return NextResponse.json({ error: "Invalid date" }, { status: 400 });

  try {
    const { rowCount } = await sql`
      update splitwiser.expenses
      set description = ${description.trim()},
          amount_cents = ${amount_cents},
          date = ${date},
          payer_id = ${payer_id},
          payer_share_cents = ${payer_share_cents},
          category = ${category || null}
      where id = ${params.id}
    `;
    if (!rowCount) return NextResponse.json({ error: "Expense no longer exists. It may have been deleted." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Update failed" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const { rowCount } = await sql`delete from splitwiser.expenses where id = ${params.id}`;
    if (!rowCount) return NextResponse.json({ error: "Already deleted" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Delete failed" }, { status: 500 });
  }
}
