# Changelog

All notable changes for **NIMBLUX 2.0** are documented in this file.

## [2.0.0] - 2026-12-06 (`feat/nimblux-2-upgrade`)

### Security & Bug Fixes (Phase 0)
- Fixed cross-tenant IDORs in `PATCH /api/organizer/opportunities/[id]/applications` and `registrations` by scoping queries to `opportunityId: params.id`.
- Fixed cross-hackathon winner assignment IDOR in `POST /api/hackathons/[id]/winners` inside a DB transaction.
- Removed unauthenticated public leaks of team join invite `code`, member `email` addresses, and `DRAFT` hackathon submissions across `/api/hackathons/[id]/teams*`.
- Fixed `AuthRequiredModal.tsx` to display inline `OtpVerificationCard` when `/api/auth/login` or `/api/auth/register` returns `requiresVerification: true`.
- Fixed `admin/opportunities/[id]/approve` and backfilled `verified: true` / `lastVerifiedAt` for existing approved listings with valid URLs or native intake.
- Added login brute-force rate limiting (`POST /api/auth/login`), contact/report rate limits, open-redirect sanitization (`(auth)/login`, `(auth)/register`), HMAC-signed Google OAuth state + nonce cookie (`www.nimblux.xyz`), `requireAdmin()` enforcement on `GET /api/admin/events`, admin self-delete guard, `logAdminAudit()` calls, `isSafeUrl()` enforcement, `escapeHtml()` contact email sanitization, and accurate criterion `maxScore` normalization in hackathon judging.

### Design System, Navigation & Discovery (Phase 1)
- Added Light, Dark & System theme switching (`ThemeProvider`, `ThemeSwitcher`, `tokens.css`, `globals.css`).
- Fixed invalid Tailwind spacing classes in `NimbluxLogo.tsx`.
- Upgraded `TalentNavbar.tsx` (`Explore`, `Events`, `Hackathons`, `NIMBLUX AI`, `Learn`, `Community`), global `⌘K` Command Search (`CommandSearchDialog` + `/api/search`), and mobile bottom bar (`Home`, `Explore`, `AI`, `Applications`, `Profile`).
- Redesigned Homepage (`src/app/page.tsx`) with verified DB counts, Paid Internships, Free Hackathons, Scholarships, NIMBLUX AI showcase, Newsletter signup, and FAQ accordion.
- Separated Compensation (`PAID` / `UNPAID` / `NOT_DISCLOSED`) from Registration Fee (`FREE` / `PAID` / `NOT_DISCLOSED`) across database schema, `src/lib/compensation.ts`, APIs, `FilterSidebar`, `OpportunityCard`, and `OpportunityDetailClient`.
- Completed `/dashboard/profile` preference fields, added `/dashboard/calendar` (`.ics` & Google Calendar export), and `/dashboard/settings` (privacy toggles & JSON account export).

### Applications, Organizer & Email Pipeline (Phase 2)
- Added `ApplicationStatusHistory`, visual stage timelines, explicit `NATIVE` vs `EXTERNAL_SELF_REPORTED` provenance badges, and delayed-decision reassurance notice (no auto-rejection).
- Added visual **Custom Application Form Builder** (`CustomFormBuilder.tsx`, `/api/organizer/forms`, `src/lib/custom-forms.ts`), dynamic `OpportunityApplyModal` field rendering/validation, candidate CSV export, and previewable bulk status updates (`POST /api/organizer/opportunities/[id]/applications`).
- Added tracked transactional email logging (`EmailJob` via `src/lib/email-jobs.ts`) with idempotency keys and opt-out respect.

### Independent NIMBLUX AI & Ecosystem Modules (Phases 3–6)
- Built provider-independent AI suite inside NIMBLUX (`/ai`, `/api/ai/resumes`, `/api/ai/match`, `/api/ai/tools`): deterministic explainable matching (`src/lib/ai/matching.ts` verified with 56 unit tests & 0 eligibility gate violations), private PDF/DOCX/TXT resume vault & analyzer, PII stripping, quota enforcement, and 8 career tools.
- Added `/leaderboard`, `/referrals`, `/ambassador`, `/showcase`, `/learn`, `/partners`, gated Razorpay interface (`/api/payments/status`), and `/admin/operations` console (Feature Flags, Audit Logs, Email Logs, AI Usage, Partner & Ambassador triage, Analytics).
