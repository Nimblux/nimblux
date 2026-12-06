# NIMBLUX 2.0 — Initial Codebase & Platform Audit Report

**Audit Date:** 2026-12-06  
**Audited Commit:** `6125f9d` (`main` branch)  
**Working Branch:** `feat/nimblux-2-upgrade`  
**Platform URL:** https://www.nimblux.xyz  
**Independence Check:** Verified 0 references to `careerlense`, `career_lense`, or `career-lense` across tracked repository files (`git grep -i`).

---

## 1. Executive Summary & Live Database Baseline

Before applying changes, read-only diagnostics verified the existing platform health and live PostgreSQL dataset:

- **Build & Static Checks:** `npm run typecheck` (exit 0), `npm run lint` (0 errors, 13 `react-hooks/exhaustive-deps` warnings), `npm test` (6/6 Vitest files, 36/36 tests passing — focused heavily on V3–V5 Certificate Studio, Signature Studio, Gallery, SEO routes, and security utils).
- **Dependency Audit:** `npm audit --omit=dev` reported 4 advisories (3 high, 1 critical) rooted in `next@14.2.35`, `@next/third-parties`, `postcss`, and `source-map-js` (Next.js major version upgrade is a breaking change handled separately via upgrade testing).
- **Environment State:** Configured variables include `DATABASE_URL`, `JWT_SECRET`, `NEXT_PUBLIC_APP_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `CLOUDINARY_*`, and `SMTP_*`. No external AI provider API keys or payment gateway keys are configured.
- **Live PostgreSQL Record Counts (MUST BE PRESERVED):**
  - Users: `236`
  - Opportunities: `159` (all `159` `APPROVED`; `0` have `verified = true`; `28` approved opportunities have passed deadlines; `18` have stipend, `9` have salary, `145` have `isExternal = true`)
  - Opportunities by Category: `hackathons: 59`, `jobs: 32`, `internships: 16`, `scholarships: 12`, `conferences: 10`, `competitions: 10`, `events: 10`, `fellowships: 5`, `workshops: 2`, `campus-opportunities: 2`, `courses: 1`
  - Hackathons: `3` (`PUBLISHED`)
  - Events: `2`
  - Blog Posts: `9`
  - Gallery Albums / Photos: `1` / `46`
  - Issued Certificates / Legacy / Hackathon Certificates: `623` / `1` / `3`
  - Templates / Certificate Assets: `21` / `1`
  - Applications / Registrations / Newsletter Subscribers / Audit Logs: `7` / `2` / `4` / `55`

---

## 2. Detailed Issue Register (P0–P3)

### P0 — Critical Issues

| ID | Issue Description | Affected Module | Evidence | Business Impact | Technical Cause | Recommended Solution | Status |
|---|---|---|---|---|---|---|---|
| AUD-P0-01 | Cross-tenant IDOR in organizer application updates | `src/app/api/organizer/opportunities/[id]/applications/route.ts` | `PATCH` updates `prisma.opportunityApplication.update({ where: { id: applicationId } })` without scoping `opportunityId: params.id` or validating `status` enum. | Any organizer can alter statuses, notes, ratings, or rejection reasons of applications belonging to another organizer's opportunity if they supply another `applicationId`. Also returns `500` on `UNAUTHORIZED`. | Ownership check verifies `opportunity.submittedById === user.id`, then queries `applicationId` directly by primary key without `opportunityId` constraint. | Verify record via `findFirst({ where: { id: applicationId, opportunityId: params.id } })`, return `404` if missing, validate `status` allowlist, record status history, and map auth errors to `401`/`403`. | Planned (Phase 0) |
| AUD-P0-02 | Cross-tenant IDOR in organizer registration updates | `src/app/api/organizer/opportunities/[id]/registrations/route.ts` | `PATCH` updates `prisma.opportunityRegistration.update({ where: { id: registrationId } })` without checking `opportunityId: params.id`. | Organizers can mutate attendance or registration status across unrelated opportunities. Auth failures fall through to `500`. | Same scoping omission as AUD-P0-01. | Verify `findFirst({ where: { id: registrationId, opportunityId: params.id } })` prior to update, validate allowed status values, map `UNAUTHORIZED`/`FORBIDDEN` to `401`/`403`. | Planned (Phase 0) |
| AUD-P0-03 | Cross-hackathon IDOR in winner assignment | `src/app/api/hackathons/[id]/winners/route.ts` | `POST` iterates `winners` and updates `prisma.hackathonSubmission.update({ where: { id: w.submissionId }, data: { status: "WINNER" } })` without verifying `submission.hackathonId === hackathon.id`. | An organizer of Hackathon A can mark submissions from Hackathon B as `WINNER`, corrupting public results and integrity. | Handler deletes existing winners for `hackathon.id` and creates/updates referencing arbitrary `w.submissionId` / `w.teamId`. | Validate inside `prisma.$transaction` that every `submissionId` (and optional `teamId`/`prizeId`) belongs to `hackathon.id` before mutating records. | Planned (Phase 0) |
| AUD-P0-04 | Public hackathon team invite code & member PII exposure | `src/app/api/hackathons/[id]/teams/route.ts`, `src/app/api/hackathons/[id]/teams/[teamId]/route.ts` | `GET .../teams` returns `code` (invite token) publicly, and `GET .../teams/[teamId]` returns member `email`, `leader.email`, and unsubmitted `DRAFT` `submission` data without auth/membership verification. | Unauthorized users can join private teams via leaked invite codes, scrape student email addresses, and view private draft submissions. | Queries return full team model / unrestricted nested user `email` fields on public `GET` routes. | Strip `code` on `GET .../teams` unless requester is team member/leader/organizer/admin; on `GET .../teams/[teamId]`, require membership/organizer/admin to expose `code`, member `email`, or `DRAFT` submissions, and ensure `team.hackathonId === hackathon.id`. | Planned (Phase 0) |
| AUD-P0-05 | Broken email-verification flow in inline auth modal | `src/components/modals/AuthRequiredModal.tsx` | Modal login/register handlers expect `data.user` and immediately call `onAuthenticated(data.user); onClose()`, completely ignoring `{ requiresVerification: true }` returned by `/api/auth/login` (unverified users) and `/api/auth/register`. | Unverified users attempting to apply, bookmark, or save searches via the inline modal are dismissed with broken/unauthenticated session state instead of completing OTP verification. | Auth APIs require OTP verification before issuing session cookie, while `AuthRequiredModal` was not updated alongside `(auth)/login` and `(auth)/register` pages. | Render `OtpVerificationCard` inline inside `AuthRequiredModal` whenever `data.requiresVerification` is true, calling `onAuthenticated` only upon OTP verification success. | Planned (Phase 0) |
| AUD-P0-06 | `Opportunity.verified` mismatch breaks verified filter | `src/app/api/admin/opportunities/[id]/approve/route.ts`, live PostgreSQL DB | Live DB has `159/159` `APPROVED` opportunities, yet `0` have `verified: true`. Approving an opportunity sets `status: "APPROVED"` and `approvedById` but leaves `verified: false` and `lastVerifiedAt: null`. | Users filtering for `?verified=true` receive `0` results despite listings having been admin-approved. | Approval endpoint omitted `verified: true` and `lastVerifiedAt`, and existing records were never backfilled. | Set `verified: true`, `lastVerifiedAt: new Date()` during admin approval; run a safe additive backfill for existing `APPROVED` opportunities with valid safe URLs or native registration. | Planned (Phase 0) |

---

### P1 — High Priority Issues

| ID | Issue Description | Affected Module | Evidence | Business Impact | Technical Cause | Recommended Solution | Status |
|---|---|---|---|---|---|---|---|
| AUD-P1-01 | Missing brute-force rate limiting on password login | `src/app/api/auth/login/route.ts` | `POST /api/auth/login` does not call `checkRateLimit`, unlike OTP/forgot-password endpoints. | Enables credential stuffing and password brute-force attacks. | Rate limit utility exists in `src/lib/security.ts` but was not wired into login route. | Enforce IP-based and email-based rate limiting via `checkRateLimit`. | Planned (Phase 0) |
| AUD-P1-02 | Client-side open redirect on login & register pages | `src/app/(auth)/login/page.tsx`, `src/app/(auth)/register/page.tsx` | Raw `searchParams.get("redirect")` is passed directly to `router.push(redirect)`. | Crafted links like `/login?redirect=https://evil.example` redirect users externally after login. | `sanitizeRedirectPath` is used server-side in Google callback but skipped in React login/register components. | Wrap client `redirect` values with `sanitizeRedirectPath(rawRedirect, "/dashboard")`. | Planned (Phase 0) |
| AUD-P1-03 | Google OAuth canonical `redirect_uri` & unsigned state CSRF | `src/app/api/auth/google/redirect/route.ts`, `callback/route.ts` | Fallback origin uses `"https://nimblux.xyz"` instead of canonical `"https://www.nimblux.xyz"`, causing host mismatch; `state` is base64 JSON without HMAC/nonce cookie validation. | OAuth failures behind proxy/fallback mismatch and CSRF risk on OAuth callback. | Hardcoded non-`www` fallback and unsigned base64 `state`. | Align canonical fallback to `https://www.nimblux.xyz` and bind `state` with an HMAC-signed nonce stored in an `httpOnly` cookie. | Planned (Phase 0) |
| AUD-P1-04 | Unauthenticated Admin Events read & missing audit trail | `src/app/api/admin/events/route.ts`, `admin/users/route.ts`, `admin/reports/route.ts` | `GET /api/admin/events` has no `requireAdmin()` guard; `DELETE /api/admin/users` lacks self-deletion check, pagination, and audit logs; `admin/reports` lacks status allowlist & audit logs. | Unauthorized data exposure and unlogged/unsafe destructive admin actions. | Missing middleware/route guard and audit invocations. | Add `requireAdmin()`, map `UNAUTHORIZED`/`FORBIDDEN` to `401`/`403`, add self-delete guard & pagination, and log via `logAdminAudit`. | Planned (Phase 0) |
| AUD-P1-05 | HTML injection in contact email & unsafe `javascript:` URL persistence | `src/app/api/contact/route.ts`, `users/profile`, `users/profile-image`, `opportunities/[id]`, `organizer/*`, `admin/events`, detail pages | Unescaped `${name}`, `${email}`, `${subject}`, `${message}` interpolated into SMTP HTML; `isSafeUrl()` not enforced on user/organizer profile, image, or event URLs on write/render. | Stored XSS via `javascript:` links and HTML spoofing in support emails. | `escapeHtml()` and `isSafeUrl()` from `src/lib/security.ts` not applied consistently. | Escape contact fields with `escapeHtml()`, rate limit `/api/contact`, validate external URLs with `isSafeUrl()` in Zod/API handlers and React `href` props. | Planned (Phase 0) |
| AUD-P1-06 | Flawed `reports` fallback, `opportunities` filter overwrites & `judging` math | `src/app/api/reports/route.ts`, `hackathons/route.ts`, `hackathons/[id]/register/route.ts`, `hackathons/[id]/judging/route.ts` | `/api/reports` falls back to `prisma.opportunity.findFirst()` on unmatched ID; `hackathons/route.ts` overwrites `where.OR`; `register` ignores `hackathon.status`; `judging` lacks `0..maxScore` validation and scales assuming `maxScore=10`. | Reports attach to wrong opportunity, search filters conflict, draft hackathons accept signups, and scores with `maxScore !== 10` miscalculate. | Imperfect Prisma `where` composition and missing schema range checks. | Return `400/404` instead of arbitrary `findFirst`, compose filters inside `where.AND`, require `PUBLISHED`/`APPROVED` status to register, and normalize scores using `criterion.maxScore`. | Planned (Phase 0) |
| AUD-P1-07 | Compensation vs Registration Fee conflation & deceptive defaults | `src/app/opportunities/page.tsx`, `src/app/api/opportunities/route.ts`, `OpportunityCard.tsx`, `OpportunityDetailClient.tsx` | Missing stipend/salary triggers fallback display of `registrationFee \|\| "Free"` / `"Free Entry"` under compensation, while `comp=unpaid` queries `{ stipend: null, salary: null }`. | Violates data honesty: undisclosed compensation is misrepresented as Unpaid or conflated with Free Registration. | Missing explicit `compensationType` (`PAID`/`UNPAID`/`NOT_DISCLOSED`) and `feeType` (`FREE`/`PAID`/`NOT_DISCLOSED`) fields. | Add additive schema enums + explicit UI badges distinguishing Compensation from Registration Fee; never label undisclosed compensation as Unpaid. | Planned (Phase 0–1) |
| AUD-P1-08 | Incomplete Student Profile UI, broken `/organizer/[slug]`, and client detail bugs | `src/app/dashboard/profile/page.tsx`, `src/app/organizer/[slug]/page.tsx`, `OpportunityDetailClient.tsx` | Profile page lacks UI for `interests`, `preferredModes`, `educationLevel`, `resumeUrl`, notification/digest prefs; `/organizer/[slug]` lacks `safeDecodeURIComponent`, misses `PUBLISHED` hackathons; detail page fires 401 `/api/users/views` for guests, checks nonexistent `attended` field, and never loads saved reminder state. | Broken preferences workflow, 500 crashes on malformed slugs, noisy 401 console errors for guests, and inconsistent reminder button state. | UI didn't keep pace with schema fields added in V2, plus unsafe URI decoding. | Build full profile preference + resume controls, harden `/organizer/[slug]` decoding & queries, gate view tracking to signed-in users, and hydrate initial reminder state. | Planned (Phase 1) |

---

### P2 — Medium Priority Issues

| ID | Issue Description | Affected Module | Evidence | Business Impact | Technical Cause | Recommended Solution | Status |
|---|---|---|---|---|---|---|---|
| AUD-P2-01 | Missing Light/System theme support & invalid Tailwind classes | `src/styles/tokens.css`, `globals.css`, `layout.tsx`, `NimbluxLogo.tsx` | Root HTML hardcodes `class="dark"` with no theme toggle; `NimbluxLogo` uses invalid `h-6.5`, `h-8.5`, `h-13`. | Poor readability in bright environments and inconsistent logo sizing. | Tailwind config defines `darkMode: ["class"]` without CSS-variable light tokens or theme context. | Add Light/Dark/System theme tokens, accessible switcher, and valid Tailwind spacing classes. | Planned (Phase 1) |
| AUD-P2-02 | Navigation hierarchy, global search shortcut, and mobile bottom bar gaps | `src/components/layout/TalentNavbar.tsx`, `FilterSidebar.tsx`, `[category]/page.tsx` | Header lacks `NIMBLUX AI`, `Learn`, `Explore` dropdown, `⌘K` search dialog, and mobile bottom navigation; `FilterSidebar` exits `/[category]` routes; `/events` omits `Event` records. | Harder discovery of core product areas and inconsistent category filtering. | Initial navigation built around single-tier V1 links. | Upgrade `TalentNavbar`, add `⌘K` global search modal, mobile bottom bar, preserve `/[category]` context in filters, and merge `Event` records on `/events`. | Planned (Phase 1) |
| AUD-P2-03 | Case-sensitive admin search & legacy `.com` email copy | `src/app/api/admin/opportunities/route.ts`, `admin/layout.tsx`, `api/auth/google/route.ts` | Admin opportunity query omits `mode: "insensitive"`; support copy references `nimblux.com` instead of `nimblux.xyz`. | Missed search matches and brand domain confusion. | Prisma query defaults to case-sensitive on Postgres; old `.com` strings remained. | Add `mode: "insensitive"` and unify domain references to `nimblux.xyz`. | Planned (Phase 0) |
| AUD-P2-04 | Lack of Calendar view, Custom Application Form Builder, Email Queue Logs, and Feature Flags | Schema & Dashboards | No student calendar/ICS view, no JSON custom form builder for organizers, no `EmailJob` retry/log persistence, and no runtime `FeatureFlag` table. | Limits organizer flexibility, deadline retention, observability, and safe phased rollouts. | Features planned for NIMBLUX 2.0 release. | Add backward-compatible schema models + UI/API modules controlled via feature flags. | Planned (Phase 1–2) |

---

### P3 — Future / Expansion Modules

| ID | Issue Description | Affected Module | Evidence | Business Impact | Technical Cause | Recommended Solution | Status |
|---|---|---|---|---|---|---|---|
| AUD-P3-01 | Independent NIMBLUX AI career suite & explainable matching | New `/ai` hub & APIs | `/api/copilot/analyze` currently only returns static heuristics with no persistent profile/resume integration, no LLM provider abstraction, and no eligibility gates. | Core NIMBLUX 2.0 differentiator is absent. | V1 shipped only a lightweight copilot stub. | Build independent provider-agnostic AI architecture, private resume parser, deterministic explainable matching engine with >= 50 tests, and 8 AI career tools. | Planned (Phase 3) |
| AUD-P3-02 | Community, Ambassadors, Points Ledger, Showcase, Partners & Payment Interface | New ecosystem routes | Platform lacks validated points ledger, referral attribution, ambassador tracker, student project showcase, partner inquiry portal, and gated Razorpay billing interface. | Needed for growth loops and B2B/SaaS monetization. | Net-new NIMBLUX 2.0 modules. | Implement behind feature flags with full RBAC, privacy rules, and documented env configuration (payments disabled until Razorpay credentials exist). | Planned (Phase 4–6) |

---

## 3. Code Coverage & Testing Gaps Identified

Existing tests (`36` passing) cover Certificate Studio rendering, PDF export, signatures, gallery visibility, route/SEO checks, and security helper unit functions, **but do not test**:
- Organizer IDOR isolation (`applications`, `registrations`, `winners`).
- Auth OTP verification in `AuthRequiredModal`, login rate limits, OAuth state/redirect sanitization.
- Opportunity compensation vs fee filtering and deadline accuracy.
- Explainable AI matching eligibility gates and scoring breakdowns.
- Custom application form validation, transactional email job creation, or points ledger integrity.

Closing these test gaps is part of every phase gate before merge.
