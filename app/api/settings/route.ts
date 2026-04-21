import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { SUPPORTED_CURRENCIES } from "@/lib/money";

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { matt_name, becky_name, currency } = body ?? {};

  if (typeof matt_name !== "string" || !matt_name.trim()) return NextResponse.json({ error: "Matt's name required" }, { status: 400 });
  if (typeof becky_name !== "string" || !becky_name.trim()) return NextResponse.json({ error: "Becky's name required" }, { status: 400 });
  if (typeof currency !== "string" || !(SUPPORTED_CURRENCIES as readonly string[]).includes(currency))
    return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });

  try {
    await sql`update splitwiser.users set name = ${matt_name.trim()} where id = 'matt'`;
    await sql`update splitwiser.users set name = ${becky_name.trim()} where id = 'becky'`;
    await sql`
      insert into splitwiser.settings (key, value) values ('currency', ${currency})
      on conflict (key) do update set value = excluded.value
    `;
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Save failed" }, { status: 500 });
  }
}
