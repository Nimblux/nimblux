# NIMBLUX — Technology • Innovation • Community

**Website:** [https://www.nimblux.xyz](https://www.nimblux.xyz)  
**Stack:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Prisma, PostgreSQL, Cloudinary, Vercel

NIMBLUX is a student-focused technology and career discovery ecosystem providing verified internships, jobs, hackathons, scholarships, competitions, workshops, learning resources, event photo galleries, and verifiable digital credentials.

---

## Core Modules & Architecture

- **Public Discovery & SEO (`src/app/`)**: Homepage, Opportunity Directory (`/opportunities`), Opportunity Details (`/opportunity/[slug]`), Category & Intent Hubs, NIMBLUX Daily Radar (`/daily`), Blog & Guides (`/blog`, `/guides`), Community (`/community`), Achievement Passport (`/passport/[id]`).
- **Event Gallery (`src/features/gallery/`, `src/app/gallery/`, `src/app/admin/gallery/`)**: Admin-managed event photo albums (ORVIX, Innovathon, hackathons, summits) with Cloudinary storage (`nimblux/gallery`), EXIF stripping, masonry grid, fullscreen lightbox with zoom & slideshow, and admin-controlled downloads.
- **Enterprise Certificates & Credential Verification (`src/features/certificates/`, `src/lib/certificates/`, `src/app/certificates/`)**:
  - 8 built-in templates + custom PNG/JPG/PDF/sanitized-SVG upload
  - Lightweight interactive visual editor (drag/resize, typography, QR placement, undo/redo, grid snap, A4 landscape/portrait)
  - Single & CSV/event-import bulk issuance (`NMX-YYYY-XXXXXXXXXXXX`), server-side `pdf-lib` PDF generation, QR code embedding, SHA-256 document hash, ZIP export, automated email delivery
  - Versioned reissuance, revocation, and immutable `CertificateAuditLog`
  - Public credential verification portal (`/certificates/verify/[credentialId]`)
- **Workspaces**:
  - **Student Workspace (`/dashboard`)**: Profile completion, Opportunity Radar, Application Tracker (8 stages including external roles), Deadline Intelligence, AI Career Copilot, Achievement Passport, Certificates.
  - **Organizer Workspace (`/organizer`)**: Opportunity & Hackathon publishing, applications/registrations/submissions/judging, QR attendance check-in, certificate templates & bulk issuance.
  - **Admin Suite (`/admin`)**: Moderation queues, user/organizer approvals, gallery management, certificate template approvals & issuance, system health, and administrator audit logs.

---

## Local Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables by copying `.env.example` to `.env` and filling in PostgreSQL, JWT, Cloudinary, Google OAuth, and SMTP values.
3. Generate Prisma client & verify schema:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
4. Run development server:
   ```bash
   npm run dev
   ```

## Verification Commands

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm run lint        # ESLint check
npm test            # Vitest automated unit & security tests
npm run build       # Production Next.js build
```

See [docs/PRODUCTION_UPGRADE_DELIVERABLES.md](docs/PRODUCTION_UPGRADE_DELIVERABLES.md) for the complete audit report, API documentation, RBAC permission matrix, deployment checklist, and rollback guide.
