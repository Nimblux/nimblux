# NIMBLUX 2.0 — API Reference Documentation

All API endpoints live under `/api/*`, return JSON responses, enforce server-side session & role validation via `src/lib/auth.ts`, and never share authentication or state with external platforms.

---

## 1. Authentication & User Workspace

- `POST /api/auth/login` — Rate-limited credential login; returns `{ requiresVerification: true }` for unverified accounts until OTP passes.
- `POST /api/auth/register` — Account creation + OTP dispatch.
- `GET /api/auth/google/redirect` & `GET /api/auth/google/callback` — HMAC-signed state + `httpOnly` nonce Google OAuth flow on `https://www.nimblux.xyz`.
- `GET/PATCH /api/users/profile` — Student profile, career interests, preferred modes/locations, digest & notification preferences, AI/resume consents, and URL validation (`isSafeUrl`).
- `GET /api/users/calendar` — Unified deadlines and event schedule with `.ics` / Google Calendar links.
- `GET /api/users/export` — Full student JSON account data export.
- `GET /api/users/applications` — Student applications with `statusHistory`, `statusSource`, and `decisionDate` metadata.

---

## 2. Opportunity Discovery, Search & Application Tracking

- `GET /api/opportunities` — Filtered & paginated discovery distinguishing `comp=paid|unpaid|not_disclosed` from `fee=free|paid|not_disclosed`.
- `POST /api/opportunities` — Submission endpoint automatically deriving `compensationType` and `feeType`.
- `GET /api/search?q=...` — Global command search (`⌘K`) across approved opportunities, published hackathons, events, and live category counts.
- `POST /api/opportunities/[id]/apply` — Native application submission with `customFormSchema` dynamic field validation (`validateCustomFormAnswers`), `ApplicationStatusHistory` creation, transactional confirmation email (`EmailJob`), and optional `EXTERNAL_SELF_REPORTED` tracking.
- `PATCH /api/opportunities/[id]/apply` — Student self-updates strictly restricted to `EXTERNAL_SELF_REPORTED` records (`403` on native organizer-managed records).

---

## 3. Organizer & Hackathon Operations

- `PATCH /api/organizer/opportunities/[id]/applications` — Ownership + `opportunityId`-scoped status, notes, rating updates; creates `ApplicationStatusHistory` & dispatches transactional status emails.
- `POST /api/organizer/opportunities/[id]/applications` — Preview & confirmed bulk status transitions (`confirmBulk: true`) with per-candidate email tracking.
- `PATCH /api/organizer/opportunities/[id]/registrations` — `opportunityId`-scoped attendance and registration updates.
- `GET/POST/DELETE /api/organizer/forms` — Saved organizer custom application form templates.
- `GET /api/hackathons` & `GET /api/hackathons/[id]` — Non-overlapping filter composition & PII-stripped public hackathon endpoints.
- `GET /api/hackathons/[id]/teams` & `GET /api/hackathons/[id]/teams/[teamId]` — Invite `code`, member `email`, and `DRAFT` submissions restricted to authorized team members/admin.
- `POST /api/hackathons/[id]/judging` — Validates `score` strictly within `0..criterion.maxScore` and normalizes weighted score to 0–100.
- `POST /api/hackathons/[id]/winners` — Transactionally verifies every `submissionId` and `teamId` belongs to `hackathon.id`.

---

## 4. Independent NIMBLUX AI Suite (`/api/ai/*`)

- `POST /api/ai/match` / `GET /api/ai/match` — Deterministic explainable opportunity matcher evaluating hard mandatory eligibility gates first and returning breakdown scores & missing skills.
- `GET/POST/DELETE /api/ai/resumes` — Private resume vault (PDF/DOCX/TXT upload or text), consent-gated analysis, owner-scoped deletion.
- `POST /api/ai/tools` — Executes quota-checked independent career tools (`ASSISTANT`, `RESUME_BUILDER`, `COVER_LETTER`, `SKILL_GAP`, `ROADMAP`, `INTERVIEW_COACH`, `PROJECT_IDEAS`, `HACKATHON_ASSISTANT`, `APPLICATION_ANSWER`).

---

## 5. Community, Partners, Billing & Admin Operations

- `GET /api/leaderboard` — Composite verified impact rankings from ledger points, issued certificates, hackathons, and projects.
- `GET/POST /api/referrals` — Referral links, points audit ledger, and non-self-referral attribution (`+50` pts).
- `GET/POST /api/ambassadors` — Campus Ambassador applications and status checks.
- `GET/POST /api/showcase` — Student built projects directory with safe URL validation.
- `POST /api/partners` — Rate-limited partnership inquiry intake.
- `GET /api/payments/status` — Reports runtime payment provider configuration state cleanly.
- `GET/PATCH /api/admin/operations` — Admin executive analytics, runtime `FeatureFlag` toggles, immutable `AdminAuditLog` view, `EmailJob` logs, AI usage summary, Partner & Ambassador triage.
- Hardened moderation endpoints (`admin/opportunities`, `admin/opportunities/[id]/approve|reject|feature`, `admin/hackathons/[id]/approve|reject|feature`, `admin/events`, `admin/users`, `admin/reports`) enforcing `requireAdmin()`, `401`/`403` status separation, self-delete protection, and `AdminAuditLog` writes.
