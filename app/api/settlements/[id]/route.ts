import { NextResponse } from "next/server";
import { sql, USER_IDS } from "@/lib/db";
import { isIsoDate, isPositiveCentsInt } from "@/lib/validate";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  const { from_user, to_user, amount_cents, date } = body ?? {};
  if (!USER_IDS.includes(from_user) || !USER_IDS.includes(to_user) || from_user === to_user)
    return NextResponse.json({ error: "Invalid users" }, { status: 400 });
  if (!isPositiveCentsInt(amount_cents)) return NextResponse.json({ error: "Amount must be a positive integer of cents under the limit" }, { status: 400 });
  if (!isIsoDate(date)) return NextResponse.json({ error: "Invalid date" }, { status: 400 });

  try {
    const { rowCount } = await sql`
      update splitwiser.settlements
      set from_user = ${from_user}, to_user = ${to_user}, amount_cents = ${amount_cents}, date = ${date}
      where id = ${params.id}
    `;
    if (!rowCount) return NextResponse.json({ error: "Payment no longer exists. It may have been deleted." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Update failed" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const { rowCount } = await sql`delete from splitwiser.settlements where id = ${params.id}`;
    if (!rowCount) return NextResponse.json({ error: "Already deleted" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Delete failed" }, { status: 500 });
  }
}
