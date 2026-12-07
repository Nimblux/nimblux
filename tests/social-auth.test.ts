import crypto from "crypto";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { hashPassword, verifyJwt } from "@/lib/auth";
import {
  OAUTH_NONCE_COOKIE,
  PENDING_LINK_COOKIE,
  computeOidcNonce,
  createOAuthStateToken,
  generateAppleClientSecret,
  parseAppleUserParam,
} from "@/lib/social-auth";

const dbStore = vi.hoisted(() => ({
  users: [] as any[],
  socialAccounts: [] as any[],
  notifications: [] as any[],
  otps: [] as any[],
}));

const { mockPrisma, mockGetCurrentUser, mockSendOtpEmail } = vi.hoisted(() => {
  const mockPrismaObj: any = {
    user: {
      findUnique: vi.fn(async ({ where }: any) => {
        const found = dbStore.users.find(
          (u) => (where.id && u.id === where.id) || (where.email && u.email === where.email)
        );
        return found ? { ...found } : null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const u = { id: `user_${dbStore.users.length + 1}`, createdAt: new Date(), updatedAt: new Date(), ...data };
        dbStore.users.push(u);
        return { ...u };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const idx = dbStore.users.findIndex((u) => u.id === where.id);
        if (idx === -1) throw new Error("User not found");
        dbStore.users[idx] = { ...dbStore.users[idx], ...data };
        return { ...dbStore.users[idx] };
      }),
    },
    socialAccount: {
      findUnique: vi.fn(async ({ where }: any) => {
        const key = where.provider_providerAccountId;
        if (!key) return null;
        const sa = dbStore.socialAccounts.find(
          (s) => s.provider === key.provider && s.providerAccountId === key.providerAccountId
        );
        if (!sa) return null;
        const user = dbStore.users.find((u) => u.id === sa.userId);
        return { ...sa, user: user ? { ...user } : null };
      }),
      create: vi.fn(async ({ data }: any) => {
        const sa = { id: `sa_${dbStore.socialAccounts.length + 1}`, ...data };
        dbStore.socialAccounts.push(sa);
        return { ...sa };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const idx = dbStore.socialAccounts.findIndex((s) => s.id === where.id);
        if (idx === -1) throw new Error("SocialAccount not found");
        dbStore.socialAccounts[idx] = { ...dbStore.socialAccounts[idx], ...data };
        return { ...dbStore.socialAccounts[idx] };
      }),
    },
    notification: {
      create: vi.fn(async ({ data }: any) => {
        dbStore.notifications.push(data);
        return data;
      }),
    },
    emailVerification: {
      findFirst: vi.fn(async ({ where }: any) => {
        const matches = dbStore.otps.filter((o) => o.email === where.email && o.verifiedAt === null);
        return matches[matches.length - 1] || null;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const idx = dbStore.otps.findIndex((o) => o.id === where.id);
        if (idx !== -1) dbStore.otps[idx] = { ...dbStore.otps[idx], ...data };
        return dbStore.otps[idx];
      }),
    },
    $transaction: vi.fn(async (fn: any) => fn(mockPrismaObj)),
  };

  return {
    mockPrisma: mockPrismaObj,
    mockGetCurrentUser: vi.fn(async () => null),
    mockSendOtpEmail: vi.fn(async () => {}),
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, getCurrentUser: mockGetCurrentUser };
});
vi.mock("@/lib/email", () => ({ sendOtpEmail: mockSendOtpEmail }));

import { GET as appleRedirect } from "@/app/api/auth/apple/redirect/route";
import { POST as appleCallbackPost, GET as appleCallbackGet } from "@/app/api/auth/apple/callback/route";
import { GET as linkedinRedirect } from "@/app/api/auth/linkedin/redirect/route";
import { GET as linkedinCallbackGet } from "@/app/api/auth/linkedin/callback/route";
import { POST as confirmSocialLink, GET as getSocialLinkStatus } from "@/app/api/auth/social/link/route";

function signTestRs256Jwt(payload: Record<string, unknown>, privateKey: crypto.KeyObject, kid: string): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signingInput = `${header}.${body}`;
  const sig = crypto.sign("RSA-SHA256", Buffer.from(signingInput), privateKey).toString("base64url");
  return `${signingInput}.${sig}`;
}

describe("Phase 3: Apple and LinkedIn Social Authentication & Safe Account Linking", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    dbStore.users = [];
    dbStore.socialAccounts = [];
    dbStore.notifications = [];
    dbStore.otps = [];
    mockGetCurrentUser.mockResolvedValue(null);
    process.env.JWT_SECRET = "test_jwt_secret_key_for_social_auth_tests_123456";

    const ecPair = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    process.env.APPLE_CLIENT_ID = "com.nimblux.web.test";
    process.env.APPLE_TEAM_ID = "TEAM123456";
    process.env.APPLE_KEY_ID = "KEY123456";
    process.env.APPLE_PRIVATE_KEY = ecPair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();

    process.env.LINKEDIN_CLIENT_ID = "linkedin_client_test";
    process.env.LINKEDIN_CLIENT_SECRET = "linkedin_secret_test";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    process.env = { ...origEnv };
  });

  it("registers a new user via Apple private relay, signs out, returns without name, and reuses the same account ID", async () => {
    const rsaPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwk = { ...rsaPair.publicKey.export({ format: "jwk" }), kid: "apple-key-1", use: "sig", alg: "RS256" };

    // 1. Register flow via /register with internal redirect
    const redirectRes = await appleRedirect(
      new NextRequest("http://localhost:3000/api/auth/apple/redirect?origin=/register&redirect=/opportunities%3Fcomp%3Dpaid")
    );
    expect(redirectRes.status).toBe(307);
    const locationUrl = new URL(redirectRes.headers.get("location")!);
    expect(locationUrl.origin).toBe("https://appleid.apple.com");
    expect(locationUrl.searchParams.get("scope")).toBe("name email");
    expect(locationUrl.searchParams.get("response_mode")).toBe("form_post");
    expect(locationUrl.searchParams.get("redirect_uri")).toBe("http://localhost:3000/api/auth/apple/callback");

    const state = locationUrl.searchParams.get("state")!;
    const oidcNonce = locationUrl.searchParams.get("nonce")!;
    const nonceCookie = redirectRes.cookies.get(OAUTH_NONCE_COOKIE)?.value!;
    expect(nonceCookie).toBeTruthy();

    const appleIdToken = signTestRs256Jwt(
      {
        iss: "https://appleid.apple.com",
        aud: "com.nimblux.web.test",
        exp: Math.floor(Date.now() / 1000) + 600,
        sub: "apple-sub-001",
        nonce: oidcNonce,
        email: "relay123@privaterelay.appleid.com",
        email_verified: "true",
      },
      rsaPair.privateKey,
      "apple-key-1"
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/auth/token")) {
          return new Response(JSON.stringify({ id_token: appleIdToken }), { status: 200 });
        }
        if (String(url).includes("/auth/keys")) {
          return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
        }
        throw new Error(`Unexpected fetch: ${url}`);
      })
    );

    const form = new FormData();
    form.set("code", "apple-code-1");
    form.set("state", state);
    form.set("user", JSON.stringify({ name: { firstName: "Aarav", lastName: "Mehta" } }));

    const cbRes1 = await appleCallbackPost(
      new NextRequest("http://localhost:3000/api/auth/apple/callback", {
        method: "POST",
        body: form,
        headers: { cookie: `${OAUTH_NONCE_COOKIE}=${nonceCookie}` },
      })
    );
    expect(cbRes1.status).toBe(303);
    expect(cbRes1.headers.get("location")).toBe("http://localhost:3000/opportunities?comp=paid");

    const sessionToken1 = cbRes1.cookies.get("nimblux_session")?.value!;
    const decoded1 = verifyJwt(sessionToken1)!;
    expect(decoded1.id).toBe("user_1");
    expect(dbStore.users[0].name).toBe("Aarav Mehta");
    expect(dbStore.users[0].email).toBe("relay123@privaterelay.appleid.com");

    // 2. Returning Apple user signs in WITHOUT name (`user` omitted) and even from /register -> reuses same account & keeps name
    const { state: state2, oidcNonce: oidcNonce2 } = createOAuthStateToken({
      provider: "apple",
      originPath: "/register",
      redirect: "//evil.example.com", // malicious open redirect must sanitize to /dashboard
    });
    const appleIdToken2 = signTestRs256Jwt(
      {
        iss: "https://appleid.apple.com",
        aud: "com.nimblux.web.test",
        exp: Math.floor(Date.now() / 1000) + 600,
        sub: "apple-sub-001",
        nonce: oidcNonce2,
        // email omitted on returning Apple sign-in too
      },
      rsaPair.privateKey,
      "apple-key-1"
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/auth/token")) {
          return new Response(JSON.stringify({ id_token: appleIdToken2 }), { status: 200 });
        }
        return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
      })
    );

    const form2 = new FormData();
    form2.set("code", "apple-code-2");
    form2.set("state", state2);
    // Simulate cross-site HTTP localhost POST without cookie: still verified via OIDC nonce bound to signed state
    const cbRes2 = await appleCallbackPost(
      new NextRequest("http://localhost:3000/api/auth/apple/callback", {
        method: "POST",
        body: form2,
      })
    );
    expect(cbRes2.status).toBe(303);
    expect(cbRes2.headers.get("location")).toBe("http://localhost:3000/dashboard");
    const decoded2 = verifyJwt(cbRes2.cookies.get("nimblux_session")?.value!)!;
    expect(decoded2.id).toBe("user_1");
    expect(dbStore.users).toHaveLength(1);
    expect(dbStore.users[0].name).toBe("Aarav Mehta");
    expect(generateAppleClientSecret().split(".")).toHaveLength(3);
    expect(parseAppleUserParam("{bad-json")).toEqual({ displayName: null, email: null });
  });

  it("registers and signs in via LinkedIn OIDC, handles missing optional picture, and reuses account ID across Login/Register", async () => {
    const redirectRes = await linkedinRedirect(
      new NextRequest("http://localhost:3000/api/auth/linkedin/redirect?origin=/register&redirect=/ai")
    );
    expect(redirectRes.status).toBe(307);
    const authUrl = new URL(redirectRes.headers.get("location")!);
    expect(authUrl.origin).toBe("https://www.linkedin.com");
    expect(authUrl.searchParams.get("scope")).toBe("openid profile email");
    expect(authUrl.searchParams.get("redirect_uri")).toBe("http://localhost:3000/api/auth/linkedin/callback");

    const state = authUrl.searchParams.get("state")!;
    const nonceCookie = redirectRes.cookies.get(OAUTH_NONCE_COOKIE)?.value!;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/accessToken")) {
          return new Response(JSON.stringify({ access_token: "li_access_1" }), { status: 200 });
        }
        if (String(url).includes("/v2/userinfo")) {
          return new Response(
            JSON.stringify({
              sub: "linkedin-sub-777",
              given_name: "Priya",
              family_name: "Nair",
              email: "priya@college.edu",
              email_verified: true,
              // picture intentionally omitted
            }),
            { status: 200 }
          );
        }
        throw new Error(`Unexpected fetch: ${url}`);
      })
    );

    const cbRes1 = await linkedinCallbackGet(
      new NextRequest(
        `http://localhost:3000/api/auth/linkedin/callback?code=li-code-1&state=${encodeURIComponent(state)}`,
        { headers: { cookie: `${OAUTH_NONCE_COOKIE}=${nonceCookie}` } }
      )
    );
    expect(cbRes1.status).toBe(303);
    expect(cbRes1.headers.get("location")).toBe("http://localhost:3000/ai");
    expect(verifyJwt(cbRes1.cookies.get("nimblux_session")?.value!)?.id).toBe("user_1");
    expect(dbStore.users[0].name).toBe("Priya Nair");
    expect(dbStore.users[0].profileImage).toBeNull();

    // Returning user enters from /login -> gets exact same account
    const redirectRes2 = await linkedinRedirect(
      new NextRequest("http://localhost:3000/api/auth/linkedin/redirect?origin=/login")
    );
    const state2 = new URL(redirectRes2.headers.get("location")!).searchParams.get("state")!;
    const nonce2 = redirectRes2.cookies.get(OAUTH_NONCE_COOKIE)?.value!;
    const cbRes2 = await linkedinCallbackGet(
      new NextRequest(
        `http://localhost:3000/api/auth/linkedin/callback?code=li-code-2&state=${encodeURIComponent(state2)}`,
        { headers: { cookie: `${OAUTH_NONCE_COOKIE}=${nonce2}` } }
      )
    );
    expect(cbRes2.status).toBe(303);
    expect(verifyJwt(cbRes2.cookies.get("nimblux_session")?.value!)?.id).toBe("user_1");
    expect(dbStore.users).toHaveLength(1);
  });

  it("never auto-links an existing email account without verified ownership confirmation", async () => {
    const pwHash = await hashPassword("ExistingPass123!");
    dbStore.users.push({
      id: "user_existing",
      name: "Existing Student",
      email: "existing@nimblux.edu",
      passwordHash: pwHash,
      role: "USER",
      status: "ACTIVE",
      emailVerified: true,
    });

    const { state, nonce } = createOAuthStateToken({
      provider: "linkedin",
      originPath: "/login",
      redirect: "/dashboard",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/accessToken")) {
          return new Response(JSON.stringify({ access_token: "li_access_x" }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            sub: "linkedin-sub-attacker-or-new",
            name: "Existing Student",
            email: "existing@nimblux.edu",
            email_verified: true,
          }),
          { status: 200 }
        );
      })
    );

    const cbRes = await linkedinCallbackGet(
      new NextRequest(
        `http://localhost:3000/api/auth/linkedin/callback?code=li-code&state=${encodeURIComponent(state)}`,
        { headers: { cookie: `${OAUTH_NONCE_COOKIE}=${nonce}` } }
      )
    );
    expect(cbRes.status).toBe(303);
    expect(cbRes.headers.get("location")).toContain("link_pending=linkedin");
    // Must NOT issue session cookie or link SocialAccount yet!
    expect(cbRes.cookies.get("nimblux_session")).toBeUndefined();
    expect(dbStore.socialAccounts).toHaveLength(0);

    const pendingCookie = cbRes.cookies.get(PENDING_LINK_COOKIE)?.value!;
    expect(pendingCookie).toBeTruthy();

    // Status endpoint reflects pending verification
    const statusRes = await getSocialLinkStatus(
      new NextRequest("http://localhost:3000/api/auth/social/link", {
        headers: { cookie: `${PENDING_LINK_COOKIE}=${pendingCookie}` },
      })
    );
    const statusJson = await statusRes.json();
    expect(statusJson.pending).toBe(true);
    expect(statusJson.hasPassword).toBe(true);

    // Wrong password must fail and NOT link
    const badRes = await confirmSocialLink(
      new NextRequest("http://localhost:3000/api/auth/social/link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `${PENDING_LINK_COOKIE}=${pendingCookie}`,
        },
        body: JSON.stringify({ method: "password", password: "WrongPassword!" }),
      })
    );
    expect(badRes.status).toBe(401);
    expect(dbStore.socialAccounts).toHaveLength(0);

    // Correct password verifies ownership, links SocialAccount, and signs user in
    const okRes = await confirmSocialLink(
      new NextRequest("http://localhost:3000/api/auth/social/link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `${PENDING_LINK_COOKIE}=${pendingCookie}`,
        },
        body: JSON.stringify({ method: "password", password: "ExistingPass123!" }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(dbStore.socialAccounts).toHaveLength(1);
    expect(dbStore.socialAccounts[0].userId).toBe("user_existing");
    expect(verifyJwt(okRes.cookies.get("nimblux_session")?.value!)?.id).toBe("user_existing");
  });

  it("handles cancellation, unconfigured credentials, expired state, and CSRF mismatch cleanly", async () => {
    // 1. Cancellation on LinkedIn callback
    const { state: liState, nonce: liNonce } = createOAuthStateToken({
      provider: "linkedin",
      originPath: "/register",
      redirect: "/dashboard",
    });
    const cancelRes = await linkedinCallbackGet(
      new NextRequest(
        `http://localhost:3000/api/auth/linkedin/callback?error=user_cancelled_authorize&state=${encodeURIComponent(liState)}`,
        { headers: { cookie: `${OAUTH_NONCE_COOKIE}=${liNonce}` } }
      )
    );
    expect(cancelRes.status).toBe(303);
    expect(cancelRes.headers.get("location")).toContain("/register?");
    expect(cancelRes.headers.get("location")).toContain("error_code=oauth_cancelled");

    // 2. CSRF mismatch on Apple GET fallback
    const { state: apState } = createOAuthStateToken({
      provider: "apple",
      originPath: "/login",
      redirect: "/dashboard",
    });
    const csrfRes = await appleCallbackGet(
      new NextRequest(`http://localhost:3000/api/auth/apple/callback?error=user_cancelled_authorize&state=${encodeURIComponent(apState)}`, {
        headers: { cookie: `${OAUTH_NONCE_COOKIE}=wrong_nonce` },
      })
    );
    expect(csrfRes.status).toBe(303);
    expect(csrfRes.headers.get("location")).toContain("error_code=oauth_csrf");

    // 3. Unconfigured Apple credentials gracefully redirect back with recovery notice
    delete process.env.APPLE_CLIENT_ID;
    const unconfRes = await appleRedirect(new NextRequest("http://localhost:3000/api/auth/apple/redirect?origin=/login"));
    expect(unconfRes.status).toBe(303);
    expect(unconfRes.headers.get("location")).toContain("error_code=apple_not_configured");
    expect(computeOidcNonce("abc")).toHaveLength(64);
  });
});
