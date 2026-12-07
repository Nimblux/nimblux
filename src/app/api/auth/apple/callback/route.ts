import { NextRequest } from "next/server";
import {
  OAUTH_NONCE_COOKIE,
  buildAuthErrorRedirect,
  generateAppleClientSecret,
  isAppleConfigured,
  mapProviderErrorToMessage,
  parseAppleUserParam,
  resolveSocialCallbackUri,
  resolveSocialIdentityResponse,
  verifyAppleIdToken,
  verifyOAuthStateToken,
} from "@/lib/social-auth";

async function processAppleCallback(
  req: NextRequest,
  params: {
    code: string | null;
    state: string | null;
    error: string | null;
    userRaw: string | null;
  }
) {
  const cookieNonce = req.cookies.get(OAUTH_NONCE_COOKIE)?.value;
  const verifiedState = verifyOAuthStateToken(params.state, "apple", cookieNonce, {
    allowMissingCookieIfOidcNonceChecked: true,
  });

  if (!verifiedState.ok) {
    const mapped = mapProviderErrorToMessage("apple", verifiedState.reason);
    return buildAuthErrorRedirect(req, verifiedState.originPath, mapped.code, mapped.message);
  }

  const { originPath, redirect: redirectTarget } = verifiedState.payload;

  if (params.error || !params.code) {
    const mapped = mapProviderErrorToMessage("apple", params.error || "authorization_failed");
    return buildAuthErrorRedirect(req, originPath, mapped.code, mapped.message, redirectTarget);
  }

  if (!isAppleConfigured()) {
    return buildAuthErrorRedirect(
      req,
      originPath,
      "apple_not_configured",
      "Apple Sign-In credentials are missing on the server. Please use email sign-in or another provider.",
      redirectTarget
    );
  }

  const clientId = process.env.APPLE_CLIENT_ID!.trim();
  const redirectUri = resolveSocialCallbackUri(req, "apple");

  try {
    const clientSecret = generateAppleClientSecret();
    const tokenRes = await fetch("https://appleid.apple.com/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: params.code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      return buildAuthErrorRedirect(
        req,
        originPath,
        "provider_exchange_failed",
        "Apple authorization could not be verified (expired or rejected code). Please try again.",
        redirectTarget
      );
    }

    const tokenData = (await tokenRes.json()) as { id_token?: string };
    if (!tokenData.id_token) {
      return buildAuthErrorRedirect(
        req,
        originPath,
        "missing_id_token",
        "Apple did not return an identity token. Please try again.",
        redirectTarget
      );
    }

    const claims = await verifyAppleIdToken({
      idToken: tokenData.id_token,
      expectedClientId: clientId,
      expectedOidcNonce: verifiedState.expectedOidcNonce,
    });

    const firstTimeUser = parseAppleUserParam(params.userRaw);

    return resolveSocialIdentityResponse({
      req,
      originPath,
      redirectTarget,
      identity: {
        provider: "apple",
        providerAccountId: claims.sub,
        email: claims.email || firstTimeUser.email,
        emailVerified: claims.emailVerified,
        displayName: firstTimeUser.displayName,
        picture: null,
      },
    });
  } catch (err) {
    console.error("[apple-callback] error:", err instanceof Error ? err.message : "unknown");
    return buildAuthErrorRedirect(
      req,
      originPath,
      "provider_temporarily_unavailable",
      "Apple Sign-In is temporarily unavailable or verification timed out. Please retry or use email sign-in.",
      redirectTarget
    );
  }
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  return processAppleCallback(req, {
    code: form ? (form.get("code")?.toString() ?? null) : null,
    state: form ? (form.get("state")?.toString() ?? null) : null,
    error: form ? (form.get("error")?.toString() ?? null) : null,
    userRaw: form ? (form.get("user")?.toString() ?? null) : null,
  });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  return processAppleCallback(req, {
    code: searchParams.get("code"),
    state: searchParams.get("state"),
    error: searchParams.get("error"),
    userRaw: searchParams.get("user"),
  });
}
