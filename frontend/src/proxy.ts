import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/constants";

// Pages that need a logged-in user. The real check happens on the server
// (getMe); this is only a fast redirect when there is no cookie at all.
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/onboarding",
  "/settings",
  "/health",
  "/tasks",
  "/habits",
  "/mood",
  "/gym",
  "/cycle",
  "/diary",
  "/library",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    // Requests forwarded to FastAPI by the /api rewrite. Overwrite anything the
    // browser sent in these headers so they can't be spoofed.
    const headers = new Headers(request.headers);
    headers.delete("x-lifeos-proxy");
    const secret = process.env.LIFEOS_PROXY_SECRET;
    if (secret) {
      headers.set("x-lifeos-proxy", secret);
      // On Vercel, x-forwarded-for is set by the platform to the client's address.
      const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
      if (clientIp) headers.set("x-forwarded-for", clientIp);
    }
    return NextResponse.next({ request: { headers } });
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (isProtected && !request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/:path*",
    "/dashboard/:path*",
    "/onboarding/:path*",
    "/settings/:path*",
    "/health/:path*",
    "/tasks/:path*",
    "/habits/:path*",
    "/mood/:path*",
    "/gym/:path*",
    "/cycle/:path*",
    "/diary/:path*",
    "/library/:path*",
  ],
};
