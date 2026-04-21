import { NextResponse } from "next/server";
import { sql, USER_IDS } from "@/lib/db";
import { isIsoDate, isPositiveCentsInt } from "@/lib/validate";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { from_user, to_user, amount_cents, date } = body ?? {};
  if (!USER_IDS.includes(from_user) || !USER_IDS.includes(to_user) || from_user === to_user)
    return NextResponse.json({ error: "Invalid users" }, { status: 400 });
  if (!isPositiveCentsInt(amount_cents)) return NextResponse.json({ error: "Amount must be a positive integer of cents under the limit" }, { status: 400 });
  if (!isIsoDate(date)) return NextResponse.json({ error: "Invalid date" }, { status: 400 });

  try {
    await sql`
      insert into splitwiser.settlements (from_user, to_user, amount_cents, date)
      values (${from_user}, ${to_user}, ${amount_cents}, ${date})
    `;
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Insert failed" }, { status: 500 });
  }
}
