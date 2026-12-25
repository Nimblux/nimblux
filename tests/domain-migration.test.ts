import {describe,expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {PRIMARY_SITE_ORIGIN,LEGACY_SITE_ORIGIN,publicSiteOrigin,resolveGoogleCallbackUri,isNewProductionHost} from "@/lib/site-origin";
import {resolveRequestOrigin,resolveSocialCallbackUri} from "@/lib/social-auth";

describe("Domain transition",()=>{
  it("uses the new primary domain for public links while retaining local test origins",()=>{
    expect(publicSiteOrigin("https://nimblux.xyz")).toBe(PRIMARY_SITE_ORIGIN);
    expect(publicSiteOrigin("https://www.nimblux.xyz/")).toBe(PRIMARY_SITE_ORIGIN);
    expect(publicSiteOrigin("http://127.0.0.1:3000")).toBe("http://127.0.0.1:3000");
    expect(publicSiteOrigin()).toBe(PRIMARY_SITE_ORIGIN);
  });
  it("uses a same-host callback on the exact new production domain, while preserving the configured legacy callback",()=>{
    const legacyCallback="https://nimblux.xyz/api/auth/google/callback";
    expect(resolveGoogleCallbackUri("www.nimblux.in",LEGACY_SITE_ORIGIN,legacyCallback)).toBe(PRIMARY_SITE_ORIGIN+"/api/auth/google/callback");
    expect(resolveGoogleCallbackUri("www.nimblux.xyz",LEGACY_SITE_ORIGIN,legacyCallback)).toBe(legacyCallback);
    expect(isNewProductionHost("www.nimblux.in.evil.example")).toBe(false);
    expect(resolveGoogleCallbackUri("evil.example",LEGACY_SITE_ORIGIN,legacyCallback)).toBe(legacyCallback);
  });
  it("keeps LinkedIn nonce on the same host and retains legacy override",()=>{
    vi.stubEnv("NEXT_PUBLIC_APP_URL","https://nimblux.xyz");
    vi.stubEnv("LINKEDIN_REDIRECT_URI","https://nimblux.xyz/api/auth/linkedin/callback");
    try {
      const newReq=new NextRequest(PRIMARY_SITE_ORIGIN+"/api/auth/linkedin/redirect",{headers:{"x-forwarded-host":"www.nimblux.in"}});
      const oldReq=new NextRequest(LEGACY_SITE_ORIGIN+"/api/auth/linkedin/redirect",{headers:{"x-forwarded-host":"www.nimblux.xyz"}});
      expect(resolveRequestOrigin(newReq)).toBe(PRIMARY_SITE_ORIGIN);
      expect(resolveSocialCallbackUri(newReq,"linkedin")).toBe(PRIMARY_SITE_ORIGIN+"/api/auth/linkedin/callback");
      expect(resolveSocialCallbackUri(oldReq,"linkedin")).toBe("https://nimblux.xyz/api/auth/linkedin/callback");
    } finally {vi.unstubAllEnvs();}
  });
});
