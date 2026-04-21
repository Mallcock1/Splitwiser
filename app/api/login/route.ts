import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { AUTH_COOKIE_MAX_AGE, AUTH_COOKIE_NAME, signToken } from "@/lib/auth";
import { USER_IDS, type UserId } from "@/lib/db";

export async function POST(req: Request) {
  const { user, password } = await req.json().catch(() => ({}));
  if (!USER_IDS.includes(user)) return NextResponse.json({ error: "Unknown user" }, { status: 400 });
  if (typeof password !== "string" || !password) return NextResponse.json({ error: "Password required" }, { status: 400 });

  const hash = process.env.AUTH_PASSWORD_HASH;
  if (!hash) return NextResponse.json({ error: "Server missing AUTH_PASSWORD_HASH" }, { status: 500 });

  const ok = await bcrypt.compare(password, hash);
  if (!ok) return NextResponse.json({ error: "Incorrect password" }, { status: 401 });

  const token = await signToken(user as UserId);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: AUTH_COOKIE_MAX_AGE,
  });
  return res;
}
