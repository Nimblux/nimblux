import crypto from "crypto";
import { PRIMARY_SITE_ORIGIN, PUBLIC_CONTACT_EMAIL, isNewProductionHost } from "./site-origin";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./prisma";
import { AUTH_COOKIE_NAME, SESSION_HINT_COOKIE_NAME, getCurrentUser, signJwt } from "./auth";
import { getJwtSecret, sanitizeRedirectPath } from "./security";
import { applyReferralCookieForSignup, clearReferralCookie } from "./referrals";

export type SocialProvider = "apple" | "linkedin";

export const OAUTH_NONCE_COOKIE = "nimblux_oauth_nonce";
export const PENDING_LINK_COOKIE = "nimblux_pending_social_link";

const STATE_TTL_MS = 15 * 60 * 1000;
const LINK_TTL_MS = 10 * 60 * 1000;

export interface OAuthStatePayload {
  provider: SocialProvider;
  redirect: string;
  originPath: "/login" | "/register";
  nonce: string;
  timestamp: number;
}

export interface PendingSocialLinkPayload {
  existingUserId: string;
  provider: SocialProvider;
  providerAccountId: string;
  email: string;
  displayName?: string | null;
  picture?: string | null;
  redirectTarget: string;
  originPath: "/login" | "/register";
  exp: number;
}

export interface VerifiedSocialIdentity {
  provider: SocialProvider;
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  displayName?: string | null;
  picture?: string | null;
}

export function getProviderDisplayName(provider: SocialProvider): string {
  return provider === "apple" ? "Apple" : "LinkedIn";
}

export function normalizeAuthOriginPath(input?: string | null): "/login" | "/register" {
  return input === "/register" ? "/register" : "/login";
}

export function resolveRequestOrigin(req: NextRequest): string {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  if (isNewProductionHost(host)) return PRIMARY_SITE_ORIGIN;
  const isLocal = host.includes("localhost") || host.includes("127.0.0.1");
  const proto = req.headers.get("x-forwarded-proto") || (isLocal ? "http" : "https");
  if (isLocal || host.endsWith(".vercel.app")) {
    return `${proto}://${host}`;
  }
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  return configured || `${proto}://${host}`;
}

export function resolveSocialCallbackUri(req: NextRequest, provider: SocialProvider): string {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  if (isNewProductionHost(host)) return `${PRIMARY_SITE_ORIGIN}/api/auth/${provider}/callback`;
  const override =
    provider === "apple"
      ? process.env.APPLE_REDIRECT_URI?.trim()
      : process.env.LINKEDIN_REDIRECT_URI?.trim();
  if (override) return override;
  return `${resolveRequestOrigin(req)}/api/auth/${provider}/callback`;
}

export function buildAuthErrorRedirect(
  req: NextRequest,
  originPath: "/login" | "/register",
  errorCode: string,
  errorMessage: string,
  redirectTarget?: string
): NextResponse {
  const base = resolveRequestOrigin(req);
  const url = new URL(originPath, base);
  url.searchParams.set("error", errorMessage);
  url.searchParams.set("error_code", errorCode);
  if (redirectTarget && redirectTarget !== "/dashboard") {
    url.searchParams.set("redirect", sanitizeRedirectPath(redirectTarget, "/dashboard"));
  }
  const res = NextResponse.redirect(url, 303);
  res.cookies.delete(OAUTH_NONCE_COOKIE);
  return res;
}

export function signPayload<T extends object>(payload: T): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const sig = crypto.createHmac("sha256", getJwtSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySignedPayload<T>(token: string | null | undefined): T | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", getJwtSecret()).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8")) as T;
  } catch {
    return null;
  }
}

export function createOAuthStateToken(params: {
  provider: SocialProvider;
  redirect?: string | null;
  originPath?: string | null;
}): { state: string; nonce: string; oidcNonce: string } {
  const nonce = crypto.randomBytes(16).toString("hex");
  const oidcNonce = computeOidcNonce(nonce);
  const payload: OAuthStatePayload = {
    provider: params.provider,
    redirect: sanitizeRedirectPath(params.redirect, "/dashboard"),
    originPath: normalizeAuthOriginPath(params.originPath),
    nonce,
    timestamp: Date.now(),
  };
  return {
    state: signPayload(payload),
    nonce,
    oidcNonce,
  };
}

export function computeOidcNonce(rawNonce: string): string {
  return crypto.createHmac("sha256", getJwtSecret()).update(`oidc:${rawNonce}`).digest("hex");
}

export function verifyOAuthStateToken(
  state: string | null | undefined,
  expectedProvider: SocialProvider,
  cookieNonce: string | null | undefined,
  options?: { allowMissingCookieIfOidcNonceChecked?: boolean }
):
  | { ok: true; payload: OAuthStatePayload; expectedOidcNonce: string }
  | { ok: false; reason: "oauth_invalid_state" | "oauth_csrf" | "oauth_expired"; originPath: "/login" | "/register" } {
  const decoded = verifySignedPayload<OAuthStatePayload>(state);
  if (!decoded || decoded.provider !== expectedProvider || !decoded.nonce || !decoded.timestamp) {
    return { ok: false, reason: "oauth_invalid_state", originPath: "/login" };
  }
  const originPath = normalizeAuthOriginPath(decoded.originPath);
  if (Date.now() - decoded.timestamp > STATE_TTL_MS) {
    return { ok: false, reason: "oauth_expired", originPath };
  }
  if (cookieNonce) {
    const a = Buffer.from(cookieNonce);
    const b = Buffer.from(decoded.nonce);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, reason: "oauth_csrf", originPath };
    }
  } else if (!options?.allowMissingCookieIfOidcNonceChecked) {
    return { ok: false, reason: "oauth_csrf", originPath };
  }

  return {
    ok: true,
    payload: {
      ...decoded,
      redirect: sanitizeRedirectPath(decoded.redirect, "/dashboard"),
      originPath,
    },
    expectedOidcNonce: computeOidcNonce(decoded.nonce),
  };
}

export function isAppleConfigured(): boolean {
  return Boolean(
    process.env.APPLE_CLIENT_ID?.trim() &&
      process.env.APPLE_TEAM_ID?.trim() &&
      process.env.APPLE_KEY_ID?.trim() &&
      process.env.APPLE_PRIVATE_KEY?.trim()
  );
}

export function isLinkedInConfigured(): boolean {
  return Boolean(
    process.env.LINKEDIN_CLIENT_ID?.trim() &&
      process.env.LINKEDIN_CLIENT_SECRET?.trim()
  );
}

export function generateAppleClientSecret(): string {
  const clientId = process.env.APPLE_CLIENT_ID?.trim();
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const keyId = process.env.APPLE_KEY_ID?.trim();
  const rawPrivateKey = process.env.APPLE_PRIVATE_KEY?.trim();

  if (!clientId || !teamId || !keyId || !rawPrivateKey) {
    throw new Error("APPLE_NOT_CONFIGURED");
  }

  const privateKeyPem = rawPrivateKey.replace(/\\n/g, "\n");
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" })).toString("base64url");
  const claims = Buffer.from(
    JSON.stringify({
      iss: teamId,
      iat: now,
      exp: now + 300,
      aud: "https://appleid.apple.com",
      sub: clientId,
    })
  ).toString("base64url");

  const signingInput = `${header}.${claims}`;
  const signature = crypto
    .sign("sha256", Buffer.from(signingInput), {
      key: privateKeyPem,
      dsaEncoding: "ieee-p1363",
    })
    .toString("base64url");

  return `${signingInput}.${signature}`;
}

let cachedAppleJwks: { keys: Array<Record<string, unknown>>; expiresAt: number } | null = null;

async function fetchAppleJwks(fetchImpl: typeof fetch = fetch): Promise<Array<Record<string, unknown>>> {
  if (cachedAppleJwks && Date.now() < cachedAppleJwks.expiresAt && !process.env.VITEST) {
    return cachedAppleJwks.keys;
  }
  const res = await fetchImpl("https://appleid.apple.com/auth/keys", {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error("APPLE_JWKS_UNAVAILABLE");
  }
  const data = (await res.json()) as { keys?: Array<Record<string, unknown>> };
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new Error("APPLE_JWKS_INVALID");
  }
  cachedAppleJwks = { keys: data.keys, expiresAt: Date.now() + 60 * 60 * 1000 };
  return data.keys;
}

export async function verifyAppleIdToken(params: {
  idToken: string;
  expectedClientId: string;
  expectedOidcNonce: string;
  fetchImpl?: typeof fetch;
}): Promise<{ sub: string; email: string | null; emailVerified: boolean }> {
  const parts = params.idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("APPLE_ID_TOKEN_MALFORMED");
  }
  const [encodedHeader, encodedPayload, encodedSig] = parts;
  const header = JSON.parse(Buffer.from(encodedHeader, "base64url").toString("utf-8")) as {
    kid?: string;
    alg?: string;
  };
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("APPLE_ID_TOKEN_ALG_INVALID");
  }

  const keys = await fetchAppleJwks(params.fetchImpl);
  const matchingKey = keys.find((k) => k.kid === header.kid);
  if (!matchingKey) {
    throw new Error("APPLE_JWK_NOT_FOUND");
  }

  const publicKey = crypto.createPublicKey({
    key: matchingKey as crypto.JsonWebKey,
    format: "jwk",
  });

  const verified = crypto.verify(
    "RSA-SHA256",
    Buffer.from(`${encodedHeader}.${encodedPayload}`),
    publicKey,
    Buffer.from(encodedSig, "base64url")
  );
  if (!verified) {
    throw new Error("APPLE_ID_TOKEN_SIGNATURE_INVALID");
  }

  const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf-8")) as {
    iss?: string;
    aud?: string;
    exp?: number;
    sub?: string;
    nonce?: string;
    email?: string;
    email_verified?: boolean | string;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.iss !== "https://appleid.apple.com") {
    throw new Error("APPLE_ID_TOKEN_ISS_INVALID");
  }
  if (payload.aud !== params.expectedClientId) {
    throw new Error("APPLE_ID_TOKEN_AUD_INVALID");
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error("APPLE_ID_TOKEN_EXPIRED");
  }
  if (!payload.sub) {
    throw new Error("APPLE_ID_TOKEN_SUB_MISSING");
  }
  if (!payload.nonce || payload.nonce !== params.expectedOidcNonce) {
    throw new Error("APPLE_ID_TOKEN_NONCE_MISMATCH");
  }

  const email = typeof payload.email === "string" ? payload.email.toLowerCase().trim() : null;
  const emailVerified = payload.email_verified === true || payload.email_verified === "true";

  return {
    sub: payload.sub,
    email,
    emailVerified,
  };
}

export function parseAppleUserParam(rawUser: string | null | undefined): {
  displayName: string | null;
  email: string | null;
} {
  if (!rawUser || typeof rawUser !== "string") return { displayName: null, email: null };
  try {
    const parsed = JSON.parse(rawUser) as {
      name?: { firstName?: string; lastName?: string };
      email?: string;
    };
    const first = parsed.name?.firstName?.trim() || "";
    const last = parsed.name?.lastName?.trim() || "";
    const fullName = `${first} ${last}`.trim();
    return {
      displayName: fullName || null,
      email: typeof parsed.email === "string" ? parsed.email.toLowerCase().trim() : null,
    };
  } catch {
    return { displayName: null, email: null };
  }
}

export function mapProviderErrorToMessage(provider: SocialProvider, rawError: string | null | undefined): {
  code: string;
  message: string;
} {
  const label = getProviderDisplayName(provider);
  const code = (rawError || "").trim().toLowerCase();
  if (code === "user_cancelled_authorize" || code === "access_denied" || code === "user_cancelled_login") {
    return {
      code: "oauth_cancelled",
      message: `${label} sign-in was cancelled. You can retry ${label} or sign in with email below.`,
    };
  }
  if (code === "oauth_expired") {
    return {
      code: "oauth_expired",
      message: `Your ${label} sign-in session expired. Please try again.`,
    };
  }
  if (code === "oauth_csrf" || code === "oauth_invalid_state") {
    return {
      code: code,
      message: `Could not verify ${label} callback security state. Please retry from NIMBLUX.`,
    };
  }
  return {
    code: "provider_error",
    message: `${label} authorization could not be completed. Please retry or use email sign-in.`,
  };
}

export function maskEmailForDisplay(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export async function finalizeSocialSessionResponse(params: {
  req: NextRequest;
  user: { id: string; email: string; role: string };
  redirectTarget: string;
}): Promise<NextResponse> {
  const token = signJwt({
    id: params.user.id,
    email: params.user.email,
    role: params.user.role,
  });

  const destination =
    params.user.role === "ADMIN" && params.redirectTarget === "/dashboard"
      ? "/admin"
      : sanitizeRedirectPath(params.redirectTarget, "/dashboard");

  const response = NextResponse.redirect(new URL(destination, resolveRequestOrigin(params.req)), 303);
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
    response.cookies.set(SESSION_HINT_COOKIE_NAME, "1", {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
  response.cookies.delete(OAUTH_NONCE_COOKIE);
  response.cookies.delete(PENDING_LINK_COOKIE);
  clearReferralCookie(response);
  return response;
}

export async function resolveSocialIdentityResponse(params: {
  req: NextRequest;
  identity: VerifiedSocialIdentity;
  originPath: "/login" | "/register";
  redirectTarget: string;
}): Promise<NextResponse> {
  const { req, identity, originPath, redirectTarget } = params;
  const label = getProviderDisplayName(identity.provider);

  try {
    // 1. Always check stable provider identity first (works even when returning Apple login omits name/email)
    const existingSocial = await prisma.socialAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: identity.provider,
          providerAccountId: identity.providerAccountId,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            status: true,
            profileImage: true,
            profileImageUrl: true,
          },
        },
      },
    });

    if (existingSocial) {
      if (existingSocial.user.status === "SUSPENDED") {
        return buildAuthErrorRedirect(
          req,
          originPath,
          "account_suspended",
          `Your account has been suspended. Contact ${PUBLIC_CONTACT_EMAIL}.`,
          redirectTarget
        );
      }

      // Preserve existing user profile fields; only backfill empty profileImage or sync verified email on SocialAccount
      await prisma.$transaction(async (tx) => {
        if (identity.email && identity.email !== existingSocial.email) {
          await tx.socialAccount.update({
            where: { id: existingSocial.id },
            data: { email: identity.email, emailVerified: identity.emailVerified },
          });
        }
        if (
          identity.picture &&
          !existingSocial.user.profileImage &&
          !existingSocial.user.profileImageUrl
        ) {
          await tx.user.update({
            where: { id: existingSocial.user.id },
            data: {
              profileImage: identity.picture,
              profileImageUrl: identity.picture,
            },
          });
        }
      });

      return finalizeSocialSessionResponse({
        req,
        user: existingSocial.user,
        redirectTarget,
      });
    }

    // 2. New provider identity: require a verified email from provider
    const normalizedEmail = identity.email?.toLowerCase().trim() || null;
    if (!normalizedEmail || !identity.emailVerified) {
      return buildAuthErrorRedirect(
        req,
        originPath,
        "unverified_email",
        `Your ${label} account did not return a verified email address. Please verify your email or use email sign-in.`,
        redirectTarget
      );
    }

    // 3. Check if a NIMBLUX account already exists with this email
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        profileImage: true,
        profileImageUrl: true,
      },
    });

    if (existingUser) {
      if (existingUser.status === "SUSPENDED") {
        return buildAuthErrorRedirect(
          req,
          originPath,
          "account_suspended",
          `Your account has been suspended. Contact ${PUBLIC_CONTACT_EMAIL}.`,
          redirectTarget
        );
      }

      // If the user already holds an active authenticated session for this exact account, attach directly
      const currentSession = await getCurrentUser();
      if (currentSession && currentSession.id === existingUser.id) {
        await prisma.socialAccount.create({
          data: {
            userId: existingUser.id,
            provider: identity.provider,
            providerAccountId: identity.providerAccountId,
            email: normalizedEmail,
            emailVerified: true,
          },
        });
        return finalizeSocialSessionResponse({
          req,
          user: existingUser,
          redirectTarget,
        });
      }

      // NEVER auto-link on email match alone when logged out: require verified account-linking flow
      const pendingPayload: PendingSocialLinkPayload = {
        existingUserId: existingUser.id,
        provider: identity.provider,
        providerAccountId: identity.providerAccountId,
        email: normalizedEmail,
        displayName: identity.displayName || null,
        picture: identity.picture || null,
        redirectTarget: sanitizeRedirectPath(redirectTarget, "/dashboard"),
        originPath,
        exp: Date.now() + LINK_TTL_MS,
      };
      const signedPending = signPayload(pendingPayload);
      const url = new URL(originPath, resolveRequestOrigin(req));
      url.searchParams.set("link_pending", identity.provider);
      url.searchParams.set("email_hint", maskEmailForDisplay(normalizedEmail));
      if (redirectTarget !== "/dashboard") {
        url.searchParams.set("redirect", sanitizeRedirectPath(redirectTarget, "/dashboard"));
      }
      const res = NextResponse.redirect(url, 303);
      res.cookies.delete(OAUTH_NONCE_COOKIE);
      res.cookies.set(PENDING_LINK_COOKIE, signedPending, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: Math.floor(LINK_TTL_MS / 1000),
        path: "/",
      });
      return res;
    }

    // 4. Brand-new user: create User + SocialAccount + welcome notification cleanly
    const fallbackName =
      identity.displayName?.trim() ||
      (normalizedEmail.endsWith("@privaterelay.appleid.com")
        ? "NIMBLUX Builder"
        : normalizedEmail.split("@")[0]) ||
      "NIMBLUX Builder";

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: fallbackName.slice(0, 100),
          email: normalizedEmail,
          authProvider: identity.provider,
          profileImage: identity.picture || null,
          profileImageUrl: identity.picture || null,
          role: "USER",
          status: "ACTIVE",
          emailVerified: true,
          emailVerifiedAt: new Date(),
        },
        select: { id: true, email: true, role: true },
      });

      await tx.socialAccount.create({
        data: {
          userId: user.id,
          provider: identity.provider,
          providerAccountId: identity.providerAccountId,
          email: normalizedEmail,
          emailVerified: true,
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Welcome to NIMBLUX! 🎉",
          message: `Your account is active via ${label}. Complete your profile or explore opportunities.`,
          type: "SYSTEM",
          link: "/dashboard/profile",
        },
      });

      return user;
    });

    // Brand-new account via social signup: count the ?ref= cookie.
    await applyReferralCookieForSignup({ req, userId: createdUser.id });

    return finalizeSocialSessionResponse({
      req,
      user: createdUser,
      redirectTarget,
    });
  } catch (error) {
    console.error(`[social-auth:${identity.provider}] resolution error:`, error instanceof Error ? error.message : "unknown");
    return buildAuthErrorRedirect(
      req,
      originPath,
      "provider_error",
      `Could not complete ${label} sign-in. Please retry or use email sign-in.`,
      redirectTarget
    );
  }
}
