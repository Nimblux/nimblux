# NIMBLUX Production Upgrade — Audit, Architecture & Operations Documentation

## 1. Repository Audit & Verified Issues Fixed

| Severity | Issue Found in Existing Codebase | Resolution Implemented |
|---|---|---|
| Critical | Hardcoded JWT & OTP HMAC secret fallbacks in `src/lib/auth.ts` and `src/lib/otp.ts` | Removed static fallbacks; `getJwtSecret()` & `getHmacSecret()` in `src/lib/security.ts` require `JWT_SECRET` in production |
| Critical | Mass-assignment (`...body` spread) in `PATCH /api/organizer/opportunities/[id]` allowing organizers to self-set `status: "APPROVED"`, `verified: true`, `featured: true` | Replaced with explicit field whitelist and forced `PENDING` moderation on rejected edits |
| Critical | Organizers could set `status`, `featured`, `verified` in `PATCH /api/hackathons/[id]` | Restricted `status`, `featured`, `verified`, `isNimbluxHosted` to `ADMIN` role |
| High | Public access to `PENDING`/`REJECTED`/`DRAFT` opportunities & hackathons in `/api/opportunities/[id]`, `/opportunity/[slug]`, `/api/hackathons`, `/api/hackathons/[id]`, `/hackathon/[slug]` | Restricted unpublished listings strictly to `ADMIN` or `createdById` owner |
| High | Google One-Tap (`/api/auth/google`) skipped `aud` verification; Google OAuth callback trusted `redirectUriFromState` & unvalidated `redirect` (open redirect) | Added strict `aud === clientId` verification, `sanitizeRedirectPath()`, server-derived redirect URI, and `emailVerified: true` sync |
| High | `forgot-password` and `reset-password` pages were non-functional `setTimeout` demos | Implemented DB-backed single-use hashed `PasswordResetToken`, rate-limited `/api/auth/forgot-password` & `/api/auth/reset-password`, and branded email delivery |
| High | Unrestricted image hostnames (`hostname: '**'`) and missing CSP/security headers in `next.config.mjs` | Configured strict hostname allowlist, AVIF/WebP formats, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `src/middleware.ts` CSP + `X-Robots-Tag: noindex` for private routes |
| Medium | Unsanitized SVG uploads and unrestricted upload folders in `/api/upload` & `/api/upload/sign` | Added binary magic-byte validation, `sanitizeSvg()`, rate limiting, and strict RBAC (`gallery` = Admin only, `certificates` = Admin/Organizer) |
| Medium | Admin routes returned HTTP `500` on `requireAdmin()` failures | Updated to proper `401 Unauthorized` / `403 Forbidden` responses |

---

## 2. Database Migration & Data Preservation

- **Migration file:** `prisma/migrations/20261201125000_production_upgrade_v2/migration.sql`
- **100% Non-Destructive:** Only `ALTER TABLE ... ADD COLUMN`, `CREATE TABLE`, `CREATE INDEX`, and foreign keys. Zero drops or resets.
- **Verified intact existing data:** 232 users, 27 opportunities, 3 hackathons, 2 events, 6 blog posts, 2 newsletter subscribers, and legacy certificates preserved.
- **New Models Added:** `PasswordResetToken`, `AdminAuditLog`, `SavedSearch`, `OpportunityView`, `DeadlineReminder`, `AnalyticsEvent`, `GalleryAlbum`, `GalleryPhoto`, `CertificateTemplate`, `IssuedCertificate`, `CertificateAuditLog`, `CertificateBatch`, `CertificateCorrectionRequest`.

---

## 3. Role-Based Permission Matrix

| Capability | Public | Student (`USER`) | Organizer (`isOrganizer`) | Admin (`ADMIN`) |
|---|---|---|---|---|
| View published gallery albums | Yes | Yes | Yes | Yes |
| Create/edit/upload/delete gallery albums & photos | No (401/403) | No (403) | No (403) | **Yes (Exclusive)** |
| Verify public certificate (`NMX-...`) | Yes (rate-limited) | Yes | Yes | Yes |
| View & download own certificates / request corrections | No | Yes | Yes | Yes |
| Use approved certificate templates & custom editor | No | No (403) | Yes (own/approved) | Yes (all) |
| Approve/reject organizer templates | No | No (403) | No (403) | **Yes (Exclusive)** |
| Issue / revoke / reissue certificates | No | No (403) | Own events only | Any event |
| Moderate opportunities, hackathons, users & view audit logs | No | No (403) | No (403) | **Yes (Exclusive)** |

---

## 4. API Endpoints Reference (New & Upgraded)

### Authentication & Personalization
- `POST /api/auth/forgot-password` — Rate-limited single-use reset email dispatch
- `POST /api/auth/reset-password` — Token verification + password update
- `GET/POST/DELETE /api/users/saved-searches` — Manage saved search filters
- `GET/POST/DELETE /api/users/reminders` — Schedule 48h deadline reminders
- `GET/POST /api/users/views` — Recently viewed opportunity history
- `GET /api/opportunities/recommended` — Opportunity Radar scoring
- `POST /api/copilot/analyze` — Career Copilot eligibility & preparation guidance
- `POST /api/analytics/track` — First-party UTM & conversion tracking

### Gallery Module
- `GET /api/gallery/albums` — Public album listing with search, category & pagination
- `GET /api/gallery/albums/[slug]` — Public album & ordered photos
- `GET/POST /api/gallery/admin/albums` — Admin list & create album
- `PATCH/DELETE /api/gallery/admin/albums/[id]` — Admin update/publish/feature/archive/delete
- `POST /api/gallery/admin/photos/upload` — Admin multi-photo upload (`nimblux/gallery`, EXIF stripped)
- `PATCH/DELETE /api/gallery/admin/photos/[id]` — Admin edit caption/alt, move album, delete
- `POST /api/gallery/admin/photos/reorder` — Admin photo ordering

### Certificates & Verification Module
- `GET/POST /api/certificates/templates` — Template library & creation
- `GET/PATCH/POST/DELETE /api/certificates/templates/[id]` — Edit, approve, duplicate, archive
- `POST /api/certificates/templates/upload` — PNG/JPG/PDF/sanitized-SVG background upload
- `GET /api/certificates/issued` — Role-scoped issued certificates & batches
- `POST /api/certificates/issue` — Single credential issuance + PDF + QR + email
- `POST /api/certificates/bulk-issue` — Bulk CSV or Hackathon/Opportunity import issuance
- `POST /api/certificates/bulk-zip` — Bundle selected PDFs into a `.zip` archive
- `GET /api/certificates/[code]` — Rate-limited public verification endpoint
- `GET /api/certificates/download/[credentialId]` — Server-side PDF download stream
- `POST /api/certificates/manage/[id]/revoke` — Revoke with audit log
- `POST /api/certificates/manage/[id]/reissue` — Versioned replacement (`SUPERSEDED` chain)
- `POST /api/certificates/manage/[id]/retry-email` — Retry failed email delivery
- `GET/POST /api/certificates/corrections` — Student correction requests

### Hackathon Check-in
- `GET/POST /api/hackathons/[id]/checkin` — Participant QR check-in pass & organizer attendance scan

---

## 5. Deployment & Rollback Instructions

### Pre-Deployment Checklist
1. Ensure Vercel Environment Variables include `DATABASE_URL`, `JWT_SECRET` (32+ chars), `NEXT_PUBLIC_APP_URL=https://www.nimblux.xyz`, `CLOUDINARY_*`, `GOOGLE_CLIENT_*`, and `SMTP_*`.
2. Run locally before pushing:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
3. Verify `prisma/migrations/20261201125000_production_upgrade_v2/migration.sql` is applied to production PostgreSQL (`npx prisma db push` or `psql` additive migration).

### Rollback Procedure
- **Application rollback:** In Vercel Dashboard → Deployments, select the previous healthy deployment and click **Promote to Production**. Because all database schema changes are purely additive (`ADD COLUMN` / `CREATE TABLE`), the previous application version remains backward-compatible with the database.
- **Database safety:** Do NOT run `prisma db reset` on production. All new columns are nullable or have defaults, so no destructive rollback SQL is required.

---

## 6. Remaining Operational Recommendations
1. Configure a Vercel Cron Job (e.g. daily) to dispatch pending `DeadlineReminder` emails and daily/weekly `NewsletterSubscriber` digests.
2. Upload official event photographs for **ORVIX** and **Innovathon** via `/admin/gallery` (kept empty by design rather than inserting synthetic stock photos).
3. Configure `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` and `NEXT_PUBLIC_BING_SITE_VERIFICATION` in Vercel once Search Console & Bing Webmaster tokens are finalized, and submit `https://www.nimblux.xyz/sitemap.xml`.
4. Rotate `JWT_SECRET` if the previous default fallback secret was ever active in production, and remove untracked local `admin_cookie.txt` / `student_cookie.txt` scratch files if no longer needed.
