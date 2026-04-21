import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { UserId } from "./db";
import { verifyToken, AUTH_COOKIE_NAME } from "./auth-core";

export { signToken, verifyToken, AUTH_COOKIE_NAME, AUTH_COOKIE_MAX_AGE } from "./auth-core";

export async function getCurrentUser(): Promise<UserId | null> {
  return verifyToken(cookies().get(AUTH_COOKIE_NAME)?.value);
}

export async function requireUser(): Promise<UserId> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}
