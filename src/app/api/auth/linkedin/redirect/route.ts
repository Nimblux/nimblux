import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_NONCE_COOKIE,
  buildAuthErrorRedirect,
  createOAuthStateToken,
  isLinkedInConfigured,
  normalizeAuthOriginPath,
  resolveRequestOrigin,
  resolveSocialCallbackUri,
} from "@/lib/social-auth";
import { sanitizeRedirectPath } from "@/lib/security";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const originPath = normalizeAuthOriginPath(searchParams.get("origin"));
  const redirectTarget = sanitizeRedirectPath(searchParams.get("redirect"), "/dashboard");

  if (!isLinkedInConfigured()) {
    return buildAuthErrorRedirect(
      req,
      originPath,
      "linkedin_not_configured",
      "LinkedIn Sign-In is not configured on this server yet. Please configure LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET, or sign in with email.",
      redirectTarget
    );
  }

  const clientId = process.env.LINKEDIN_CLIENT_ID!.trim();
  const redirectUri = resolveSocialCallbackUri(req, "linkedin");
  const { state, nonce } = createOAuthStateToken({
    provider: "linkedin",
    redirect: redirectTarget,
    originPath,
  });

  const linkedinAuthUrl = new URL("https://www.linkedin.com/oauth/v2/authorization");
  linkedinAuthUrl.searchParams.set("response_type", "code");
  linkedinAuthUrl.searchParams.set("client_id", clientId);
  linkedinAuthUrl.searchParams.set("redirect_uri", redirectUri);
  linkedinAuthUrl.searchParams.set("scope", "openid profile email");
  linkedinAuthUrl.searchParams.set("state", state);

  const isHttps = resolveRequestOrigin(req).startsWith("https://");
  const response = NextResponse.redirect(linkedinAuthUrl.toString());
  response.cookies.set(OAUTH_NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: isHttps || process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 15,
  });
  return response;
}
