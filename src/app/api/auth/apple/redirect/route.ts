import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_NONCE_COOKIE,
  buildAuthErrorRedirect,
  createOAuthStateToken,
  isAppleConfigured,
  normalizeAuthOriginPath,
  resolveRequestOrigin,
  resolveSocialCallbackUri,
} from "@/lib/social-auth";
import { sanitizeRedirectPath } from "@/lib/security";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const originPath = normalizeAuthOriginPath(searchParams.get("origin"));
  const redirectTarget = sanitizeRedirectPath(searchParams.get("redirect"), "/dashboard");

  if (!isAppleConfigured()) {
    return buildAuthErrorRedirect(
      req,
      originPath,
      "apple_not_configured",
      "Apple Sign-In is not configured on this server yet. Please configure APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, and APPLE_PRIVATE_KEY, or sign in with email.",
      redirectTarget
    );
  }

  const clientId = process.env.APPLE_CLIENT_ID!.trim();
  const redirectUri = resolveSocialCallbackUri(req, "apple");
  const { state, nonce, oidcNonce } = createOAuthStateToken({
    provider: "apple",
    redirect: redirectTarget,
    originPath,
  });

  const appleAuthUrl = new URL("https://appleid.apple.com/auth/authorize");
  appleAuthUrl.searchParams.set("response_type", "code");
  appleAuthUrl.searchParams.set("response_mode", "form_post");
  appleAuthUrl.searchParams.set("client_id", clientId);
  appleAuthUrl.searchParams.set("redirect_uri", redirectUri);
  appleAuthUrl.searchParams.set("scope", "name email");
  appleAuthUrl.searchParams.set("state", state);
  appleAuthUrl.searchParams.set("nonce", oidcNonce);

  const isHttps = resolveRequestOrigin(req).startsWith("https://");
  const response = NextResponse.redirect(appleAuthUrl.toString());
  response.cookies.set(OAUTH_NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: isHttps || process.env.NODE_ENV === "production",
    sameSite: isHttps ? "none" : "lax",
    path: "/",
    maxAge: 60 * 15,
  });
  return response;
}
