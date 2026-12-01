# NIMBLUX — Technology • Innovation • Community

**Website:** [https://www.nimblux.xyz](https://www.nimblux.xyz)  
**Repository:** [https://github.com/Nimblux/nimblux](https://github.com/Nimblux/nimblux)

NIMBLUX is a student-focused technology and career ecosystem providing verified internships, jobs, hackathons, scholarships, competitions, workshops, curated learning resources, event photo galleries, and cryptographically verifiable digital credentials.

## Tech Stack

- **Framework:** Next.js `14.2.35` (App Router, SSR/ISR, TypeScript strict mode)
- **Styling & UI:** React 18, Tailwind CSS, dark & gold design tokens (`#090B0B`, `#111615`, `#D8B77A`, `#F5F1E8`), `next/font/google` (`Inter`, `JetBrains_Mono`)
- **Database & ORM:** PostgreSQL via Prisma (`5.22.0`)
- **PDF & Credential Engine:** `pdf-lib` + `@pdf-lib/fontkit` (embedded OFL NotoSans/NotoSerif/JetBrainsMono/NotoSansDevanagari TTF fonts + 8 bundled handwritten signature TTFs in `public/fonts/signatures/`), `qrcode`, SHA-256 integrity hashing, clickable PDF URI annotations, PNG export, collision guard, and immutable issuance snapshots
- **Certificate Signature Studio:** 4 signature modes (`UPLOAD` PNG/JPG/WebP/SVG with background removal & crop, `DRAW` mouse/touch/stylus pad with Undo/Redo & transparent PNG export, `TYPE` across 8 OFL handwritten fonts, and `TEXT_ONLY`), 0–6 direct canvas draggable/resizable blocks, and versioned RBAC Signature Library
- **Media Storage:** Cloudinary (`nimblux/gallery`, `nimblux/certificates`, and authenticated `nimblux/signatures` with EXIF removal)
- **Email Delivery:** Nodemailer SMTP with HTML escaping, optional PDF attachments, and delivery status tracking
- **Validation & Testing:** Zod, Vitest (`6` suites / `36` passing tests), jsQR, pngjs

## Local Development Setup

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Copy [.env.example](./.env.example) to `.env` and populate your PostgreSQL, JWT, Cloudinary, Google OAuth, and SMTP credentials.

## Verification & Quality Scripts

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # Next.js ESLint check
npm test            # Vitest suites (security, certificates, signature modes, QR decoding, gallery, SEO)
npm run build       # Prisma generate + Next.js production build
```

## Key Modules & Routes

- **Opportunity Discovery & Details:** `/opportunities`, `/[category]`, `/opportunity/[slug]`, `/daily`
- **Hackathons:** `/hackathons`, `/hackathon/[slug]`, `/api/hackathons/[id]/checkin`
- **Event Gallery (Admin-Only Upload):** `/gallery`, `/gallery/[slug]`, `/admin/gallery`
- **Certificates & Public Verification:** `/certificates`, `/certificates/verify/[credentialId]`, `/admin/certificates`, `/organizer/certificates`, `/dashboard/certificates`
- **Student & Organizer Workspaces:** `/dashboard`, `/passport/[id]`, `/organizer`, `/admin`

For full audit, P0 regression root-cause analysis, migration, security, SEO, and rollback documentation, see [docs/PRODUCTION_UPGRADE_DELIVERABLES.md](./docs/PRODUCTION_UPGRADE_DELIVERABLES.md).
