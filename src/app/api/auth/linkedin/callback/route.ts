import { NextRequest } from "next/server";
import {
  OAUTH_NONCE_COOKIE,
  buildAuthErrorRedirect,
  isLinkedInConfigured,
  mapProviderErrorToMessage,
  resolveSocialCallbackUri,
  resolveSocialIdentityResponse,
  verifyOAuthStateToken,
} from "@/lib/social-auth";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const cookieNonce = req.cookies.get(OAUTH_NONCE_COOKIE)?.value;

  const verifiedState = verifyOAuthStateToken(state, "linkedin", cookieNonce);
  if (!verifiedState.ok) {
    const mapped = mapProviderErrorToMessage("linkedin", verifiedState.reason);
    return buildAuthErrorRedirect(req, verifiedState.originPath, mapped.code, mapped.message);
  }

  const { originPath, redirect: redirectTarget } = verifiedState.payload;

  if (error || !code) {
    const mapped = mapProviderErrorToMessage("linkedin", error || "authorization_failed");
    return buildAuthErrorRedirect(req, originPath, mapped.code, mapped.message, redirectTarget);
  }

  if (!isLinkedInConfigured()) {
    return buildAuthErrorRedirect(
      req,
      originPath,
      "linkedin_not_configured",
      "LinkedIn Sign-In credentials are missing on the server. Please use email sign-in or another provider.",
      redirectTarget
    );
  }

  const clientId = process.env.LINKEDIN_CLIENT_ID!.trim();
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET!.trim();
  const redirectUri = resolveSocialCallbackUri(req, "linkedin");

  try {
    const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      return buildAuthErrorRedirect(
        req,
        originPath,
        "provider_exchange_failed",
        "LinkedIn authorization could not be completed (expired or rejected code). Please try again.",
        redirectTarget
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return buildAuthErrorRedirect(
        req,
        originPath,
        "missing_access_token",
        "LinkedIn did not return an access token. Please retry.",
        redirectTarget
      );
    }

    const userRes = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });

    if (!userRes.ok) {
      return buildAuthErrorRedirect(
        req,
        originPath,
        "userinfo_failed",
        "Failed to retrieve your LinkedIn profile. Please retry or use email sign-in.",
        redirectTarget
      );
    }

    const profile = (await userRes.json()) as {
      sub?: string;
      name?: string;
      given_name?: string;
      family_name?: string;
      email?: string;
      email_verified?: boolean | string;
      picture?: string;
    };

    if (!profile.sub) {
      return buildAuthErrorRedirect(
        req,
        originPath,
        "missing_sub",
        "LinkedIn did not provide a stable account identifier. Please retry.",
        redirectTarget
      );
    }

    const composedName =
      profile.name?.trim() ||
      `${profile.given_name?.trim() || ""} ${profile.family_name?.trim() || ""}`.trim() ||
      null;

    return resolveSocialIdentityResponse({
      req,
      originPath,
      redirectTarget,
      identity: {
        provider: "linkedin",
        providerAccountId: profile.sub,
        email: typeof profile.email === "string" ? profile.email.toLowerCase().trim() : null,
        emailVerified: profile.email_verified === true || profile.email_verified === "true",
        displayName: composedName,
        picture: typeof profile.picture === "string" ? profile.picture : null,
      },
    });
  } catch (err) {
    console.error("[linkedin-callback] error:", err instanceof Error ? err.message : "unknown");
    return buildAuthErrorRedirect(
      req,
      originPath,
      "provider_temporarily_unavailable",
      "LinkedIn Sign-In is temporarily unavailable or timed out. Please retry or use email sign-in.",
      redirectTarget
    );
  }
}
