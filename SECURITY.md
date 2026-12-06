# NIMBLUX 2.0 — Security Posture & Hardening Controls

## 1. Threat Model & Key Security Controls

| Domain | Control Implemented | Enforcement Point |
|---|---|---|
| **Authentication** | PBKDF2 / `bcryptjs` password hashing, JWT (`HS256`) stored in `httpOnly`, `sameSite=lax`, `secure` (prod) cookie (`nimblux_token`). Email OTP verification required before session issuance. | `src/lib/auth.ts`, `/api/auth/*` |
| **Brute-Force & Spam Protection** | Sliding-window rate limiting on login attempts, OTP send/verify, password reset, contact submissions, and abuse reports. | `src/lib/security.ts` (`checkRateLimit`), `/api/auth/login`, `/api/contact`, `/api/reports` |
| **OAuth CSRF & Open Redirect Defense** | HMAC-signed `state` token bound to an `httpOnly` nonce cookie (`nimblux_oauth_state`); all `redirect` query/state targets sanitized via `sanitizeRedirectPath()` permitting internal `/` paths only. | `src/app/api/auth/google/*`, `src/app/(auth)/login`, `src/app/(auth)/register` |
| **Multi-Tenant & IDOR Prevention** | Organizer mutations scope updates with parent ownership (`opportunityId` match) and `submittedById === user.id`; hackathon winner/team actions verify `hackathonId` ownership and team membership inside transactions. | `/api/organizer/opportunities/[id]/*`, `/api/hackathons/[id]/*` |
| **XSS, HTML Injection & Safe URLs** | HTML entity escaping (`escapeHtml`) across SMTP emails and SVGs (`sanitizeSvg`); strict `http:`/`https:` (or relative `/`) enforcement via `isSafeUrl()` across API persistence and UI anchor rendering. Strict CSP headers in `next.config.mjs` & `middleware.ts`. | `src/lib/security.ts`, API routes, React detail/profile components |
| **Secrets & Credentials** | Secrets sourced exclusively from runtime environment variables; `.env*` gitignored; never serialized to client bundles or committed to git. Unconfigured third-party adapters stay disabled cleanly. | `.gitignore`, `.env.example`, `src/lib/env.ts` |
| **Private Resume & AI Privacy** | Resumes stored privately (`visibility` / explicit consent checks), scoped by `userId` ownership on read/delete, and PII-stripped prior to any optional external AI prompt execution. | `/api/ai/resumes/*`, `src/lib/ai/*` |
| **Admin Auditability** | Destructive and moderation endpoints verify `ADMIN` role server-side, prevent self-deletion, map auth errors cleanly (`401`/`403`), and persist immutable `AdminAuditLog` entries with IP tracking. | `src/lib/security.ts` (`logAdminAudit`), `/api/admin/*` |

---

## 2. Role-Based Access Control (RBAC) Matrix

| Role | Public Read | Student Actions (Saved, Profile, Native Apply, Resumes, AI) | Organizer Portal (Own Orgs/Listings, Form Builder, Export) | Admin Console (Moderation, Flags, Audit Logs, Users) |
|---|---|---|---|---|
| **Guest** | Yes | No | No | No |
| **STUDENT** | Yes | Yes (own records only) | Apply/onboard to become organizer only | No |
| **ORGANIZER** | Yes | Yes (own records only) | Yes (strictly owned opportunities/hackathons) | No |
| **MODERATOR / ADMIN** | Yes | Yes | Yes (global moderation/override) | Yes |

*Note:* Frontend route guards complement—never replace—server-side session & role enforcement in API routes and Server Components.
