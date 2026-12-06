# NIMBLUX 2.0

**Discover. Learn. Build. Get Hired.**  
Official website: [https://www.nimblux.xyz](https://www.nimblux.xyz)  
Philosophy: *Technology • Innovation • Community*

NIMBLUX is an independent AI-powered student ecosystem built with Next.js 14 (App Router), TypeScript, Tailwind CSS, Prisma 5, and PostgreSQL — connecting verified internships, jobs, hackathons, scholarships, learning tracks, project showcases, verifiable digital credentials, and career tools in one platform.

---

## Key Capabilities

- **Verified Opportunity Discovery (`/opportunities`, `/[category]`, `/events`):** Full-text & `⌘K` command search, clear separation between **Compensation** (`Paid` / `Unpaid` / `Not disclosed`) and **Registration Fee** (`Free` / `Paid` / `Not disclosed`), verified status tracking, and deadline alerts.
- **Student Career Workspace (`/dashboard/*`):** Unified application timelines distinguishing verified Native applications from Self-Tracked External entries, interactive Deadlines Calendar with `.ics` and Google Calendar exports, and privacy/data export controls.
- **Independent NIMBLUX AI (`/ai`):** Explainable opportunity matching with strict mandatory eligibility gates, private resume upload (PDF/DOCX/TXT) & analyzer, career assistant, skill gap analyzer, roadmap generator, cover letter & interview coach.
- **Organizer & Hackathon Studio (`/organizer/*`, `/hackathons`):** Multi-stage candidate pipelines, custom screening form builder (`TEXT`, `TEXTAREA`, `SELECT`, `MULTISELECT`, `URL`, `NUMBER`, `CHECKBOX`, `FILE`), previewable bulk decision updates, CSV exports, team management, weighted judging, and QR-verifiable PDF certificates (`/certificates/verify`).
- **Ecosystem, Community & Governance:** Student Builder Leaderboard (`/leaderboard`), Verified Referrals Ledger (`/referrals`), Campus Ambassadors (`/ambassador`), Project Showcase (`/showcase`), Learning Tracks (`/learn`), Partnership Portal (`/partners`), and Admin Operations (`/admin/operations` with runtime feature flags & audit logs).

---

## Quick Start

```bash
npm install
cp .env.example .env   # Configure PostgreSQL & required secrets
npx prisma generate
npm run dev
```

Verify builds and test suites:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Project Documentation Index

- [`PROJECT_AUDIT.md`](file:///d:/Nimblux%20-%20Website/PROJECT_AUDIT.md) — Security, logic & UX audit findings (P0–P3)
- [`IMPLEMENTATION_PLAN.md`](file:///d:/Nimblux%20-%20Website/IMPLEMENTATION_PLAN.md) — Phased NIMBLUX 2.0 execution roadmap
- [`ARCHITECTURE.md`](file:///d:/Nimblux%20-%20Website/ARCHITECTURE.md) — System architecture & platform independence principles
- [`DATABASE_SCHEMA.md`](file:///d:/Nimblux%20-%20Website/DATABASE_SCHEMA.md) — PostgreSQL schema & backward-compatible migrations
- [`API_DOCUMENTATION.md`](file:///d:/Nimblux%20-%20Website/API_DOCUMENTATION.md) — Backend route contracts & authorization requirements
- [`SECURITY.md`](file:///d:/Nimblux%20-%20Website/SECURITY.md) — Security controls & RBAC matrix
- [`AI_ARCHITECTURE.md`](file:///d:/Nimblux%20-%20Website/AI_ARCHITECTURE.md) — Independent NIMBLUX AI design, privacy & matching gates
- [`SEO_REPORT.md`](file:///d:/Nimblux%20-%20Website/SEO_REPORT.md) — Canonicalization, sitemaps, robots & structured schema
- [`PERFORMANCE_REPORT.md`](file:///d:/Nimblux%20-%20Website/PERFORMANCE_REPORT.md) — Measured bundle sizes & indexing improvements
- [`TEST_REPORT.md`](file:///d:/Nimblux%20-%20Website/TEST_REPORT.md) — Automated test & live HTTP verification results
- [`DEPLOYMENT_GUIDE.md`](file:///d:/Nimblux%20-%20Website/DEPLOYMENT_GUIDE.md) — Production rollout, feature flags & rollback procedure
- [`ENVIRONMENT_VARIABLES.md`](file:///d:/Nimblux%20-%20Website/ENVIRONMENT_VARIABLES.md) — Required & optional runtime secrets
- [`CHANGELOG.md`](file:///d:/Nimblux%20-%20Website/CHANGELOG.md) — Release history
