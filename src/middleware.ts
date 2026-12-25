import { NextRequest, NextResponse } from "next/server";
import { CATEGORIES } from "@/lib/constants";
import { PRIMARY_SITE_ORIGIN } from "@/lib/site-origin";

// Redirect only published pages. Auth, account tools, form submissions and
// existing sessions need to keep their original host and cookies.
const publicPages = new Set([
  "/", "/opportunities", "/ai-quiz", "/gallery", "/certificates", "/certificates/verify",
  "/community", "/daily", "/guides", "/learn", "/leaderboard", "/showcase",
  "/ambassador", "/partners", "/blog", "/about", "/contact", "/verification-policy",
  "/privacy", "/terms", "/newsletter", "/remote-internships", "/paid-internships",
  "/software-development-internships", "/ai-ml-internships", "/student-ambassador-programs",
  "/online-hackathons", "/free-hackathons-for-first-and-second-year-students-india",
  "/coding-competitions", "/open-source-programs", "/free-courses-with-certificates",
  "/engineering-scholarships", ...CATEGORIES.map(({ slug }) => `/${slug}`),
]);
const publicDetail = /^\/(opportunity|hackathon|blog|guides|gallery|certificate|certificates\/verify)\/[^/]+$/;

function shouldMovePublicPage(req: NextRequest): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (req.cookies.has("nimblux_session") || req.headers.has("authorization") || req.headers.has("rsc")) return false;
  const { pathname, searchParams } = req.nextUrl;
  if (!publicPages.has(pathname) && !publicDetail.test(pathname)) return false;
  // Only forward public search, campaign and referral parameters.
  return Array.from(searchParams.keys()).every((key) =>
    /^(?:q|category|mode|paid|comp|fee|verified|skills|location|experience|education|deadline|page|sort|status|featured|action|ref|source|utm_[a-z_]+|gclid|fbclid)$/i.test(key)
  );
}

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
    pathname === "/referrals" ||
    pathname.startsWith("/applications") ||
    pathname === "/ai" ||
    pathname.startsWith("/ai/") ||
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
  const host = req.headers.get("host")?.toLowerCase();
  const legacy = host === "www.nimblux.xyz" || host === "nimblux.xyz";
  if (process.env.NODE_ENV === "production" && legacy && shouldMovePublicPage(req)) {
    const target = new URL(PRIMARY_SITE_ORIGIN);
    target.pathname = pathname;
    target.search = search;
    // Session state can change between visits. Do not cache a guest redirect.
    const redirect = NextResponse.redirect(target, 308);
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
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
