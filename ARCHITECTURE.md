# NIMBLUX 2.0 — System Architecture

**Platform:** Independent Student Opportunity, EdTech, Innovation & Career Ecosystem  
**Canonical Web Origin:** `https://www.nimblux.xyz`  
**Stack:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Prisma 5, PostgreSQL, Vitest, Nodemailer, Cloudinary

---

## 1. High-Level Component Architecture

```
+-------------------------------------------------------------------------+
|                       Next.js App Router (Frontend)                     |
|  - Public Discovery: /, /opportunities, /[category], /events, /learn    |
|  - Details & Verification: /opportunity/[slug], /certificates/verify/*  |
|  - Student Workspace: /dashboard/*, /ai, /saved, /leaderboard           |
|  - Organizer Portal: /organizer/*, /submit-opportunity                  |
|  - Admin Operations: /admin/* (Moderation, Flags, Audit, AI, Analytics) |
+------------------------------------+------------------------------------+
                                     |
+------------------------------------v------------------------------------+
|                  Middleware & Edge Request Security                     |
|  - Canonical domain redirect (nimblux.xyz -> www.nimblux.xyz)           |
|  - Security headers (CSP, HSTS, X-Frame-Options, Referrer-Policy)       |
|  - X-Robots-Tag: noindex on /admin, /dashboard, /organizer, /api, /ai   |
+------------------------------------+------------------------------------+
                                     |
+------------------------------------v------------------------------------+
|                    Backend Route Handlers (/api/*)                      |
|  - Auth & Identity: JWT (HTTP-only cookie), OTP email, Google OAuth     |
|  - Feature Flags & RBAC: requireAuth, requireOrganizer, requireAdmin     |
|  - Opportunity & Event Engine: Search, Compensation/Fee separation      |
|  - Native Application Engine: Custom JSON Forms + Status Timeline       |
|  - Hackathon Engine: Registration, Teams, Submissions, Weighted Judging |
|  - Certificate Studio: PDF generation, QR/hash verification, batch jobs |
|  - Independent AI Engine (/api/ai/*): Provider abstraction + Matching   |
|  - Notification & Email Queue: Nodemailer SMTP + EmailJob persistence   |
+------------------------------------+------------------------------------+
                                     |
+------------------------------------v------------------------------------+
|                         Data & Infrastructure Layer                      |
|  - PostgreSQL + Prisma ORM (backward-compatible additive migrations)    |
|  - Cloudinary (authenticated uploads, signed client upload signatures)  |
|  - Optional External Adapters (env-gated, cleanly disabled if unset):   |
|    * LLM Provider (Gemini / OpenAI) w/ deterministic local fallback      |
|    * Payment Gateway (Razorpay interface behind PAYMENTS_ENABLED flag)   |
+-------------------------------------------------------------------------+
```

---

## 2. Core Architectural Principles

1. **Strict Independence:** All user identity, resume storage, AI inference, opportunity matching, analytics, and email delivery execute strictly inside NIMBLUX infrastructure with zero CareerLense coupling.
2. **Server-Authoritative Security:** Every protected route verifies JWT signatures and live PostgreSQL user status server-side via `getCurrentUser()` / `requireAuth()` / `requireAdmin()`. Child mutations verify parent ownership inside queries/transactions.
3. **Deterministic + Optional External AI:**
   - Core **Opportunity Matching Engine** runs deterministically on server-side structured profile/opportunity attributes so match explanations and mandatory eligibility gates are transparent, auditable, fast, and immune to LLM hallucinations.
   - **AI Career Tools & Chat** route through `AiProvider` (`src/lib/ai/provider.ts`), enforcing quota limits, PII stripping, prompt injection defense, structured JSON validation, and offline structured fallback when external LLM API keys are absent.
4. **Honest Data Provenance:**
   - Compensation (`PAID`, `UNPAID`, `NOT_DISCLOSED`) and Registration Fees (`FREE`, `PAID`, `NOT_DISCLOSED`) are modeled and rendered independently.
   - Native Applications vs External Redirects (`statusSource`) maintain distinct timelines and never claim outbound clicks equal completed submissions.
5. **Runtime Feature Flags:** Controlled via PostgreSQL `FeatureFlag` records merged with safe environment defaults (`src/lib/feature-flags.ts`), enabling incremental activation without risky big-bang releases.
