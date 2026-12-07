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
    pathname.startsWith("/api") ||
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

  // Content Security Policy (compatible with Next.js, Cloudinary, Google Analytics & OAuth)
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://accounts.google.com https://apis.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "img-src 'self' data: blob: https://res.cloudinary.com https://lh3.googleusercontent.com https://avatars.githubusercontent.com https://media.licdn.com https://www.google-analytics.com https://www.googletagmanager.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://api.cloudinary.com https://res.cloudinary.com https://accounts.google.com https://oauth2.googleapis.com",
    "frame-src 'self' https://accounts.google.com https://res.cloudinary.com blob:",
    "object-src 'self' https://res.cloudinary.com blob:",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|icon.png|logo.png|logo.svg|nimblux-logo).*)",
  ],
};
