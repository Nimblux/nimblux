import { NextRequest, NextResponse } from "next/server";

const PRIVATE_ORGANIZER_PREFIXES = [
  "/organizer/opportunities",
  "/organizer/applications",
  "/organizer/registrations",
  "/organizer/participants",
  "/organizer/hackathons",
  "/organizer/events",
  "/organizer/analytics",
  "/organizer/organization",
  "/organizer/onboarding",
  "/organizer/certificates",
];

function isNoIndexPath(pathname: string): boolean {
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/saved") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/applications") ||
    pathname.startsWith("/ai") && pathname !== "/ai-quiz" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/organizer" ||
    pathname === "/submit-opportunity" ||
    pathname === "/organize-hackathon"
  ) {
    return true;
  }

  return PRIVATE_ORGANIZER_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const host = req.headers.get("host") || "";

  // Canonicalize apex domain nimblux.xyz -> www.nimblux.xyz in production
  if (process.env.NODE_ENV === "production" && host === "nimblux.xyz") {
    const url = new URL(`https://www.nimblux.xyz${pathname}${search}`);
    return NextResponse.redirect(url, 308);
  }

  const response = NextResponse.next();

  // Prevent indexing of private dashboards, admin tools, and API routes
  if (isNoIndexPath(pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  // Backfill/clear the readable session hint cookie (see src/lib/auth.ts) so
  // sessions created before the hint existed still trigger /api/auth/me once,
  // and expired sessions stop triggering it.
  const hasSession = req.cookies.has("nimblux_session");
  const hasHint = req.cookies.get("nimblux_has_session")?.value === "1";
  if (hasSession && !hasHint) {
    response.cookies.set("nimblux_has_session", "1", {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
  } else if (!hasSession && hasHint) {
    response.cookies.delete("nimblux_has_session");
  }

  return response;
}

export const config = {
  // Pages only: skip API routes, Next internals, and any file with an
  // extension (robots.txt, sitemap.xml, images, fonts, verification files).
  // Security headers/CSP live in next.config.mjs headers() instead, so they
  // are applied by the CDN without a middleware invocation per request.
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
