# NIMBLUX 2.0 — Phased Implementation Plan

**Branch:** `feat/nimblux-2-upgrade`  
**Brand Positioning:** Independent AI-powered student ecosystem (`https://www.nimblux.xyz`) — *Discover. Learn. Build. Get Hired.*  
**Independence Guarantee:** Zero shared auth, DB, APIs, redirects, or dependencies with CareerLense.

---

## Guiding Execution Rules

1. **Zero Data Loss:** Preserve all `236` users, `159` opportunities, `623` `IssuedCertificate`, `1` `Certificate`, `3` `HackathonCertificate`, `3` hackathons, `2` events, `9` blog posts, `46` gallery photos, `21` templates, and `55` audit logs. Never execute destructive database resets.
2. **Preserve Public URLs:** Maintain `/certificates/verify/[credentialId]`, `/certificate/[code]`, `/opportunity/[slug]`, `/[category]`, `/organizer/[slug]`, `/passport/[id]`, and `/blog/[slug]`.
3. **Truthfulness:** Never mark undisclosed compensation as Unpaid, never convert outbound clicks into Completed Applications, never auto-reject candidates on passed decision dates, and never fabricate statistics, match numbers, or partner logos.
4. **Feature-Flagged Phasing:** Ship schema extensions and UI/API capabilities behind a `FeatureFlag` + environment configuration layer so external services without configured secrets (external LLMs, payment gateways) stay cleanly disabled while interfaces remain production-ready.

---

## Phase Breakdown & Gates

### Phase 0 — Security, Data Integrity & Audit Foundation
- Create branch `feat/nimblux-2-upgrade` and commit baseline audit & architectural documentation.
- Patch all **P0** vulnerabilities:
  - Scope organizer `PATCH` mutations on `applications` and `registrations` to `opportunityId: params.id`.
  - Scope hackathon `winners` mutations to `hackathon.id` inside a Prisma transaction.
  - Hide team invite `code`, member `email`, and `DRAFT` submissions from unauthorized public `GET` requests.
  - Fix `AuthRequiredModal.tsx` to support `OtpVerificationCard` inline on `requiresVerification`.
  - Fix `admin/opportunities/[id]/approve` to set `verified: true, lastVerifiedAt: new Date()`, and safely backfill existing `APPROVED` opportunities that pass URL safety checks.
- Patch **P1** security & logic bugs:
  - Rate limit `POST /api/auth/login` and `/api/contact` and `/api/reports`.
  - Sanitize client `redirect` parameters on `(auth)/login` and `(auth)/register`; sign Google OAuth `state` with HMAC + HTTP-only nonce cookie and fix canonical `www.nimblux.xyz` fallback.
  - Guard `GET /api/admin/events`, prevent admin self-deletion, paginate admin users, enforce `isSafeUrl()` and `escapeHtml()`, record `logAdminAudit` across admin endpoints, fix `/api/reports` arbitrary fallback, fix hackathon search `OR` overwrite, require `PUBLISHED`/`APPROVED` for hackathon registration, and fix `judging` score normalization using `criterion.maxScore`.
- **Gate:** `npm run typecheck`, `npm run lint`, `npm test`, and new security/IDOR Vitest tests pass.

### Phase 1 — Schema Foundation, Design System & Trusted Discovery UX
- Run backward-compatible additive database schema extensions (`prisma/schema.prisma` + additive SQL migration) adding:
  - `FeatureFlag`
  - `Opportunity` clarity fields (`compensationType`, `feeType`, `decisionDate`, `teamMin`, `teamMax`, `customFormSchema`, `organizationId`, `lastVerifiedAt`)
  - `OpportunityApplication` status provenance (`statusSource`, `externalAppliedAt`, `decisionExpectedAt`, `formAnswers`, `ApplicationStatusHistory`)
  - `Organization` & `OrganizationMember` (backwards-compatible alongside existing `User.organization*`)
  - `StudentResume`, `ResumeAnalysis`, `AiConversation`, `AiUsageLog`, `CareerRoadmap`
  - `EmailJob`, `PointTransaction`, `ReferralAttribution`, `AmbassadorApplication`, `StudentProject`, `PartnerInquiry`, `PaymentOrder`, `Subscription`
- Redesign Design System & Navigation:
  - Light / Dark / System theme support via semantic CSS variables in `src/styles/tokens.css` & `globals.css`.
  - Fix `NimbluxLogo.tsx` invalid Tailwind height utilities.
  - Upgrade `TalentNavbar.tsx`: `Explore` dropdown, `Events`, `NIMBLUX AI`, `Learn`, `Community`, authenticated dropdown, mobile bottom navigation bar, and global `⌘K` / `Ctrl+K` Search Command Dialog.
  - Redesign Homepage (`/`) to feature authentic DB statistics, conversion-focused hero (`Your Future Starts With the Right Opportunity.`), returning-user personalized section, smart search, category shortcuts, paid internships, free hackathons, scholarships, closing soon, events, AI showcase, learning preview, achievements, newsletter, and FAQ.
  - Separate **Compensation** (`Paid` / `Unpaid` / `Not disclosed`) vs **Registration Fee** (`Free registration` / `Paid registration` / `Not disclosed`) in DB filters, APIs, `OpportunityCard`, `FilterSidebar`, and `OpportunityDetailClient`.
  - Merge `prisma.event` records with `events` opportunities on `/events`, harden `/organizer/[slug]`, finish `/dashboard/profile` preferences & resume URL controls, add `/dashboard/calendar` (month/agenda + `.ics` + Google Calendar export) and `/dashboard/settings` (privacy, consents, JSON export).
- **Gate:** All existing + new discovery/theme/route tests pass, `npm run build` succeeds.

### Phase 2 — Native Applications, Organizer Workbench & Email Pipeline
- Upgrade `/dashboard/applications` with visual milestone timeline, explicit Native vs External-Redirect provenance badges, decision-delay reassurance (never auto-rejecting), and external status self-update (`Applied Externally`, `Shortlisted`, `Interview`, `Selected`, `Rejected`).
- Build Organizer Multi-Step Opportunity Wizard, visual **Custom Application Form Builder** (`TEXT`, `TEXTAREA`, `SELECT`, `MULTISELECT`, `URL`, `NUMBER`, `CHECKBOX`, `FILE` rendered dynamically in native apply modal + validated server-side), applicant review drawer, CSV export, and bulk decision preview modal before notification dispatch.
- Upgrade `src/lib/email.ts` + `EmailJob` queue/log system with clean responsive transactional HTML templates (`escapeHtml` enforced), idempotency keys, preference checks, and admin `/admin/emails` visibility.
- **Gate:** End-to-end native + external application & custom form validation tests pass.

### Phase 3 — Independent NIMBLUX AI Platform & Explainable Matching
- Implement `src/lib/ai/provider.ts` supporting strict schema validation, timeout/retry handling, prompt-injection stripping, PII redaction, per-user daily quota enforcement via `AiUsageLog`, optional `GEMINI_API_KEY` / `OPENAI_API_KEY` adapters, and deterministic offline structured engines (never inventing fake claims).
- Implement **Deterministic Explainable Matching Engine** (`src/lib/ai/matching.ts`) with category-specific weight profiles and hard mandatory eligibility gates (education, graduation year, experience, required skills, deadlines). Validate with **>= 50 labeled unit tests** asserting **0 eligibility-gate violations**.
- Build Private Resume Upload (`POST /api/ai/resumes`), text parser (PDF/DOCX/TXT via safe server parsing), structured Resume Analyzer, and Career Assistant + AI Tools hub at `/ai` (Resume Analyzer, Resume Builder, Cover Letter Generator, Skill Gap Analyzer, Career Roadmap, Interview Coach, Project Idea Generator, Hackathon Assistant, Application Answer Assistant).
- **Gate:** AI unit/matching test suite (>= 50 tests, 0 gate failures), privacy consent & ownership verification pass.

### Phases 4–6 — Events, Community, Growth, Partners & Billing Architecture
- **Community & Growth:** `/leaderboard` (authentic verified activity & points ledger), `/referrals` (attribution without self-referral loops), `/ambassador` (application & review workflow), `/showcase` (student projects), `/learn` (initial curated tracks & guides).
- **Partners & Governance:** `/partners` onboarding inquiry form, `/admin/audit-logs`, `/admin/flags`, `/admin/ai`, `/admin/partners`, `/admin/referrals`, `/admin/emails`, and authentic `/admin/analytics`.
- **Billing Interface:** Clean `PaymentProvider` interface + `PaymentOrder`/`Subscription` models keeping live payment UI disabled under `PAYMENTS_ENABLED` flag until Razorpay credentials are configured.

### Phase 7 — Final Documentation & Production Readiness Verification
- Author/update all Part U reports (`ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `SECURITY.md`, `AI_ARCHITECTURE.md`, `SEO_REPORT.md`, `PERFORMANCE_REPORT.md`, `TEST_REPORT.md`, `DEPLOYMENT_GUIDE.md`, `ENVIRONMENT_VARIABLES.md`, `CHANGELOG.md`, `README.md`).
- Run full automated checks (`typecheck`, `lint`, `test`, `build`) plus live HTTP route, RBAC, and DB integrity checks across public, student, organizer, and admin flows.
