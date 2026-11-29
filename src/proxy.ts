import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

const noStore = "private, no-store";
const readOnly = new Set(["GET", "HEAD", "OPTIONS"]);

export function proxy(request: NextRequest) {
  const { pathname, origin } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    if (!readOnly.has(request.method)) {
      const sender = request.headers.get("origin");
      const expected = process.env.APP_URL ? new URL(process.env.APP_URL).origin : origin;
      const fetchSite = request.headers.get("sec-fetch-site");
      if ((sender && sender !== expected) || fetchSite === "cross-site" || fetchSite === "same-site") {
        return NextResponse.json({ error: "مبدأ درخواست مجاز نیست." }, { status: 403, headers: { "Cache-Control": noStore } });
      }
    }
    const response = NextResponse.next();
    response.headers.set("Cache-Control", noStore);
    return response;
  }

  const nonce = randomBytes(18).toString("base64");
  const development = process.env.NODE_ENV !== "production";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${development ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", noStore);
  return response;
}

export const config = {
  matcher: ["/api/:path*", "/((?!api/|_next/|favicon.ico|apple-icon|app-icon-|brand-logo|manifest.webmanifest|pd-growth-family-hero.jpg).*)"],
};
