# NIMBLUX V2/V3 — Complete Audit, Certificate Engine Repair & Production Documentation

## 1. Root Cause Analysis of Certificate Issues (`NMX-2026-7446DDFE4882`)

Inspection of the live `IssuedCertificate` row (`NMX-2026-7446DDFE4882`, recipient `Dev Kumar`, event `Innovathon 2026`) and the previous rendering code identified the exact root causes:

1. **Missing Immutable Template Snapshot (`IssuedCertificate`)**: Previously, both `/api/certificates/download/[credentialId]` and `/certificates/verify/[credentialId]` read `cert.template.layoutConfiguration` dynamically, meaning edits to a template retroactively altered previously issued certificates. **Fix:** Added `layoutSnapshot`, `backgroundSnapshot`, `canvasWidth`, `canvasHeight`, `orientation`, `pagePreset`, `fontConfig`, `organizationLogoSnapshot`, and `signaturesSnapshot` columns captured atomically at issuance and consumed by `resolveIssuedCertificateLayout()`.
2. **Wording Bugs in `constants.ts`**:
   - `"for {{achievement}} in {{event_name}}"` rendered literally as `"for Participant in Innovathon 2026."` when `achievement` was `"Participant"`.
   - `"{{organization_name}} • NIMBLUX VERIFIED"` rendered `"NIMBLUX • NIMBLUX VERIFIED"` when `organizationName` was `"NIMBLUX"`.
   - `"{{rank}} {{team_name}} {{college_name}}"` merged team and college unformatted without separators.
   - **Fix:** Added `buildCategoryBodyStatement()` (category-specific full sentences across Participation, Winner, Achievement, Appreciation, Completion, Internship, Ambassador), `formatIssuerHeader()`, and `formatTeamAndCollegeMetadata()`.
3. **Missing Graphical Logos, Signatures & Signature Blocks**: Built-in templates had zero `image` elements and no signature rule. **Fix:** Embedded local/uploaded organization logos, graphical signature placeholders (`{{signature_1_image}}`), signature lines, 1–4 signature layout composition (`buildSignatureBlockElements()`), and reusable `CertificateAsset` library (`/api/certificates/assets`).
4. **PDF Engine Limitations (`src/lib/certificates/pdf.ts`)**:
   - Standard PDF fonts (`Helvetica`, `Times`, `Courier`) failed on non-Latin/Unicode names (`WinAnsi cannot encode`). **Fix:** Integrated `@pdf-lib/fontkit` with bundled OFL TTF fonts (`NotoSans`, `NotoSerif`, `JetBrainsMono`, `NotoSansDevanagari`) in `src/assets/fonts/`.
   - Uploaded PDF backgrounds (`embedPdf`), Cloudinary WebP/SVG assets (`f_png,q_100` normalization), US Letter/Custom dimensions, `letterSpacing`, `rotation`, and `autoFit` name sizing were missing or silently dropped in `catch {}`. **Fix:** Implemented `pdfDoc.embedPdf()`, PNG/JPEG binary detection, Cloudinary `f_png` normalization, `resolvePageDimensions()`, center snap parity, and PDF URI `Link` annotations on QR codes & verification links.
   - Preview vs. PDF discrepancies fixed by using `containerType: "inline-size"` + `cqw` proportional scaling in `CertificatePreviewCanvas.tsx` alongside passing `collegeName`, `participantRole`, and safe snapshot config in `/api/certificates/[code]` and `/certificates/verify/[credentialId]`.
   - Default template switched from dark `#111615` UI palette to print-first light **Minimal White**, backed by **12** complete templates.

---

## 2. Database Migrations (100% Non-Destructive)

1. `prisma/migrations/20261201125000_production_upgrade_v2/migration.sql`
2. `prisma/migrations/20261201150000_certificate_v3_snapshots_and_assets/migration.sql`

- Verified zero drops or resets; live records preserved (`232` users, `27` opportunities, `3` hackathons, `2` events, `6` blog posts, `2` subscribers, `1` legacy `Certificate`, `3` legacy `HackathonCertificate`, `1` `IssuedCertificate`, `16` `CertificateTemplate` rows).
- Added `CertificateAsset`, `IssuedCertificate` snapshot fields, `CertificateBatch.configSnapshot`/`cancelledAt`, notification inbox index, and changed `Opportunity.verified` default to `false` (explicit verification).

---

## 3. Verified Issues Fixed Across Security, SEO, Gallery & UX

| Domain | Verified Root Cause | Implemented Resolution |
|---|---|---|
| **Security / Auth** | Static JWT/OTP secret fallbacks; Google One-Tap missing `aud`; OAuth open redirect; fake `forgot-password`; `...body` mass-assignment; `PENDING` listings visible; `500` on admin auth failure; email auto-link without `emailVerified`; malformed `%ZZ` `decodeURIComponent` crash | Removed hardcoded secrets (`src/lib/security.ts`); added `aud` & `sanitizeRedirectPath()`; DB-backed `PasswordResetToken`; explicit whitelists; restricted unpublished records; proper `401`/`403`; verified-email guard on certificate linking & download; `safeDecodeURIComponent()` |
| **Dependencies (`npm audit`)** | Lockfile pinned `next@14.2.35` (`package.json` had `^14.2.15`), flagging Next 14 CVEs + `postcss`/`source-map-js` transitive advisories | Pinned `next: 14.2.35` & `eslint-config-next: 14.2.35`; installed `regenerator-runtime` fixing `@pdf-lib/fontkit` Indic crash. Full Next `15.5.29` / `16.x` upgrade documented for planned async `cookies()`/`params` codemod migration |
| **Gallery Module** | Initial `/gallery` SSR hardcoded `totalPages = 1`, hiding albums > 12; admin updates didn't revalidate ISR cache; mobile lightbox lacked touch swipe | Passed DB `initialTotalPages` from `/gallery/page.tsx`; added `revalidatePath` across all 5 admin gallery endpoints; added lightbox swipe gestures, broken image fallback, and progressive photo pagination |
| **SEO & Caching** | Duplicate article routes (`/blog/[slug]` and `/guides/[slug]`) both indexed in `sitemap.ts`; `lastModified: new Date()` on every static sitemap entry; SSR view-count write inside `/blog/[slug]` | Consolidated `/guides/[slug]` -> `/blog/[slug]` via HTTP 308 `permanentRedirect`; removed duplicate guides from `sitemap.ts`; stabilized `STATIC_LAST_MODIFIED`; removed RSC write mutation |
| **Mobile & Dashboards** | `/admin` sidebar rendered full stacked block above content on mobile `320px–390px`; `CertificateEditor` & `CertificatePreviewCanvas` loaded eagerly | Added responsive mobile toggle drawer in `AdminSidebar.tsx`; lazy-loaded `CertificateEditor` & preview via `next/dynamic` (`ssr: false`) |

---

## 4. Production Build & Measured Route Crawl Results

- **Production Build (`npm run build` / `next@14.2.35`):** Exited `0`, `140/140` pages compiled, `0` lint/TS errors, shared First Load JS `87.5 kB`, Homepage `/` First Load JS `115 kB` (`10.4 kB` page), lazy-loaded Editor `/admin/certificates/templates` `116 kB`.
- **Automated Tests (`npm test`):** **4/4 files passed (26/26 tests)** including `jsqr` PNG QR decoding, PDF `Link` annotation verification, custom PNG/PDF backgrounds, long & Devanagari Unicode names, snapshot immutability, Gallery validation, and SEO schemas.
- **Sample Regression PDF Generated:** `NMX-2026-7446DDFE4882-REPAIRED-SAMPLE.pdf` (`1,509,747` bytes, `841.89 × 595.28 pt` A4 Landscape, `3` PDF URI link annotations, SHA-256 verified, non-duplicated NIMBLUX header, repaired participation sentence, cleanly separated Team & Institution metadata).
- **Local Production Server Crawl (`localhost:3099`):**
  - `200 OK`: `/`, `/opportunities`, `/internships`, `/hackathons`, `/daily`, `/community`, `/gallery`, `/certificates`, `/certificates/verify`, `/certificates/verify/NMX-2026-7446DDFE4882`, `/certificates/verify/NMB-CAMP-DCE27B70`, `/certificates/verify/NMB-WIN-8X9Y2Z`, `/certificates/verify/INVALID-CODE-999`, `/certificates/verify/%ZZ`, `/guides`, `/blog`, `/about`, `/contact`, `/privacy`, `/terms`, `/verification-policy`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/robots.txt`, `/sitemap.xml`, `/api/opportunities`, `/api/hackathons`, `/api/gallery/albums`, `/api/certificates/NMX-2026-7446DDFE4882`
  - `307 / 308 Redirects`: `/certificate/NMX-2026-7446DDFE4882` -> `/certificates/verify/...` (`307`), `/guides/how-to-find-internships-without-experience` -> `/blog/...` (`308`)
  - `401 / 403 / 404 Enforced`: `/api/admin/users` (`403`), `/api/gallery/admin/albums` (`403`), `/api/certificates/issued` (`401`), `/api/certificates/assets` (`401`), `/api/certificates/INVALID-999` (`404`), `/nonexistent-page-check` (`404`)

---

## 5. Deployment, Rollback & Remaining Limitations

- **Deployment:** Run `npm run typecheck && npm run lint && npm test && npm run build`, verify `.env.example` variables in Vercel (`JWT_SECRET`, `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `CLOUDINARY_*`, `GOOGLE_CLIENT_*`, `SMTP_*`), then push/promote via Vercel after approval.
- **Rollback:** Promote previous healthy deployment in Vercel Dashboard. Because all SQL changes are purely additive (`ADD COLUMN` / `CREATE TABLE`), no destructive DB rollback is needed.
- **Remaining Operational Notes:**
  1. Official photographs for **ORVIX** and **Innovathon** must be uploaded by an Admin in `/admin/gallery` (zero synthetic placeholder photos were inserted).
  2. Configure a Vercel Cron Job if scheduled daily/weekly reminder & newsletter digest dispatches are desired.
  3. Next.js 14 -> 15.5.x LTS / 16.x upgrade remains a planned future milestone requiring the `next-async-request-api` codemod for `params`/`cookies()`.

---

## 6. NIMBLUX Certificate Studio — Custom Signature Upload, Draw, Library & 6-Block Engine (V4)

1. **Migration (`prisma/migrations/20261201160000_signature_library_v4/migration.sql`):**
   - Extended `CertificateAsset` with `isActive` (`Boolean @default(true)`), `version` (`Int @default(1)`), `allowedOrganizerIds` (`String? @db.Text`), and `[type, visibility, isActive]` index without touching existing user or certificate rows.
2. **Protected Cloudinary Signature Storage (`src/lib/cloudinary.ts`):**
   - Dedicated `nimblux/signatures` folder using `type: "authenticated"` (`uploadSignatureImage()` & `getSignedSignatureUrl()`), EXIF stripping, SVG/WebP/JPEG conversion to transparent PNG (`f_png`), and server-side authenticated re-signing inside `src/lib/certificates/pdf.ts`.
3. **Upload, Background Removal, Crop & Draw Studio (`SignatureStudioModal.tsx` & `signature-canvas.ts`):**
   - Drag-and-drop PNG/JPG/WebP/sanitized SVG upload with real XHR upload progress.
   - Pure RGBA white/paper background removal (`removeLightBackgroundRgba`), feather threshold slider, ink auto-trim + manual `%` crop (`findNonTransparentBounds`), checkerboard alpha preview, and low-resolution warnings.
   - Pressure-sensitive Draw Pad (`PointerEvent`: mouse/touch/stylus) with pen color picker + presets, thickness slider, undo stroke, clear, and transparent PNG export.
   - Replace Signature mode updating `url`, `publicId`, and incrementing `version` while leaving historical `IssuedCertificate` snapshots untouched.
4. **Signature Library, RBAC & 1–6 Signature Blocks (`CertificateEditor.tsx`, `CertificateIssuerWorkspace.tsx`, `constants.ts`):**
   - Up to 6 independent signature blocks with presets (`Founder & CEO`, `Head of Department`, `Principal`, `Head of Organising Committee`, `Event Coordinator`, `Authorized Signatory`), aspect-ratio locking, align/rotate/opacity/cropZoom, signature line toggle, font size, ink color, and spacing controls.
   - Role permissions (`ADMIN` manages global library, organizer allow-lists via `/api/certificates/organizers`, and revocation; `ORGANIZER` manages org signatures and authorized ones; students/visitors receive `401`/`403`), enforced server-side via `evaluateSignatureAssetAccess()` & `verifySignatureAssetAuthorization()` across single & bulk issuance with `AdminAuditLog` trails.

---

## 7. NIMBLUX Final Production Upgrade & Advanced Certificate Studio (V5)

### 7.1 P0 Root Cause & Fix (`NMX-2026-C31F0EDD9705` Coordinator Certificate)
- **Root Cause Observed in DB `layoutSnapshot`:** `buildSignatureBlockElements()` previously derived `slotW = usableW / cols = 845px` when rendering 1 signature (`cols = 1`), giving `sig-line-1` an `x: 78, width: 811` rule cutting almost across the full `1123px` sheet, and centered `sig-name-1` (`x: 68, width: 831`) directly on top of center-aligned `issue-date` (`y: 588`), `credential-id` (`y: 616`), and `verification-link` (`x: 342, y: 642`).
- **Root Cause Fix (`src/lib/certificates/constants.ts`, `src/lib/certificates/pdf.ts`):**
  - Strictly bounded block and signature-line widths (`blockW` `<= 240px` for defaults, `<= 360px` max; `lineWidth` clamped `<= blockW`), with single signatures defaulting cleanly to bottom-left (`SINGLE_LEFT`, `x: 72..308`), clear of center metadata (`x: 342..782`) and bottom-right QR (`x: 890`).
  - Fixed baseline calculation (`topLeadingOffset`) and center-origin rotation math (`getCenterRotatedOrigin()`) in `pdf.ts` plus font/asset caching (`FONT_BYTES_CACHE` / `PUBLIC_ASSET_CACHE`).
  - Added bounding-box collision detection (`detectLayoutCollisions()` including thin `1.5px` rule detection with zero padding clipping) and `autoFixLayoutOverlaps()`, enforced server-side in `service.ts` before PDF/DB write.

### 7.2 4-Mode Signature Studio, Direct Positioning, PNG Export & Issuance Workflows
- **4 Signature Modes (`UPLOAD`, `DRAW`, `TYPE`, `TEXT_ONLY`):**
  - Bundled 8 OFL / Apache-2.0 handwritten TTF fonts (`Great Vibes`, `Sacramento`, `Allura`, `Alex Brush`, `Parisienne`, `Pinyon Script`, `Pacifico`, `Satisfy`) in `public/fonts/signatures/`, loaded via `@font-face` (`src/app/globals.css`) and embedded via `@pdf-lib/fontkit` in `src/lib/certificates/pdf.ts`.
  - Added Draw Redo stack + export preview, Type signature controls (8 fonts, size, color, letter spacing, rotation, opacity, self-authorization attestation), and searchable/archivable/duplicable Signature Library (`prisma/migrations/20261201183000_signature_studio_complete_v5/migration.sql`).
- **Interactive Direct-on-Canvas Signature Placement & 0–6 Blocks:** Drag & drop bounding boxes and horizontal block resize directly on `CertificatePreviewCanvas.tsx`, independent typography/line/spacing controls, 9 role presets, manual `(x, y)` coordinate preservation (`customPosition`), `SINGLE_LEFT` / `SINGLE_CENTER` / `SINGLE_RIGHT` / `AUTO` / `CUSTOM` presets.
- **Sample PDF & Print-Quality PNG Export:** `/api/certificates/sample` generates watermarked non-credential sample PDFs; `src/lib/certificates/png-export.ts` renders 2× resolution PNGs in Studio, Issuance Workspace, and Public Verification (`CertificateVerificationClient.tsx`).
- **Issuance Safeguards, Corrections & Email:** Pre-issuance confirmation review, asset reachability gate (`validateSignatureImageLoadable()`), optional PDF email attachments (`src/lib/email.ts`), full signature snapshot preservation across `/api/certificates/manage/[id]/reissue`, Admin/Organizer correction approval (`PATCH /api/certificates/corrections`), tightened legacy opportunity certificate status validation (`APPROVED`/`PUBLISHED`/`COMPLETED` check), default active deadline filtering in `/api/opportunities`, and restricted `next.config.mjs` / CSP `img-src` / `object-src`.

### 7.3 Final Measured Verification Summary
- **`npm run typecheck`:** Passed (`exit code 0`).
- **`npm run lint`:** Passed (`exit code 0`, zero errors; zero warnings on touched files).
- **`npm test`:** **6/6 files passed (36/36 tests passing)** including `tests/certificate-studio-complete.test.ts` covering Coordinator P0 regression, all 8 handwritten TTF embeddings, mixed 6-signature PDF generation, collision detection & auto-fix, custom `(x, y)` retention, QR decoding, RBAC, and snapshot isolation.
- **`npm run build`:** Passed (`exit code 0`, `143/143` pages built cleanly, shared First Load JS `87.6 kB`, Homepage `115 kB`).
- **Live Server Crawl (`next start -p 3098`, 51 routes):** All public/API routes returned `200`, auth/admin routes strictly enforced `401`/`403`, malformed `%ZZ` returned `400`, redirects returned `307`/`308`, nonexistent routes returned `404` (`0` server errors).
- **Database Integrity (`PostgreSQL`):** Verified zero data loss (`232` users, `27` opportunities, `3` hackathons, `3` issued certificates, `18` templates, `2` certificate assets).
- **Dependency Audit (`npm audit --omit=dev`):** Remaining advisories belong exclusively to the locked `next@14.2.35` / `postcss` / `source-map-js` dependency tree (mitigated via strict CSP, `dangerouslyAllowSVG: false`, locked `images.remotePatterns`, and absence of unauthenticated Server Actions; major Next `15.5.x`/`16.x` migration documented separately due to breaking async route param changes).
