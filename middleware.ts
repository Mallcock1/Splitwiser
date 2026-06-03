import { NextResponse, type NextRequest } from "next/server";
import { verifyToken } from "@/lib/auth-core";

const PUBLIC = ["/login", "/api/login"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some(p => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.next();
  }

  const token = req.cookies.get("sw_auth")?.value;
  const user = await verifyToken(token);

  if (!user) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Skip auth for Next internals, the manifest, and static image assets (icons/screenshots)
  // so the browser can load PWA install resources without a session cookie.
  matcher: ["/((?!_next/|favicon.ico|manifest.json|.*\\.(?:svg|png|ico|jpg|jpeg|webp|gif)$).*)"],
};
