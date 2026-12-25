# NIMBLUX

**Discover. Learn. Build. Get Hired.**

NIMBLUX is a student-first platform that connects verified internships, jobs, hackathons, scholarships, learning opportunities and verifiable credentials in one place. It combines opportunity discovery, an independent career workspace and organizer tools to make finding and managing opportunities simpler.

[Visit NIMBLUX](https://www.nimblux.in/) · [Browse opportunities](https://www.nimblux.in/opportunities) · [NIMBLUX AI](https://www.nimblux.in/ai) · [Contact us](https://www.nimblux.in/contact)

## Platform

| Area | What it offers |
| --- | --- |
| Opportunity discovery | Search and filter opportunities by category, eligibility information, compensation, registration fee, deadline and mode. |
| Student workspace | Saved opportunities, application tracking, calendar tools, profiles and privacy controls. |
| NIMBLUX AI | Résumé analysis, a print-ready A4 résumé builder with PDF export, explainable opportunity matching and career guidance. |
| Organizer Studio | Structured listing submission, required organization logo, recommended optional banner, custom screening forms, registrations and application workflows. |
| Hackathons and credentials | Team management, event workflows, judging tools and QR-verifiable digital certificates. |
| Community | Learning tracks, project showcases, campus ambassadors and partnerships. |

## Technology

- **Frontend:** Next.js 14 (App Router), React, TypeScript and Tailwind CSS
- **Backend:** Next.js route handlers, Prisma and PostgreSQL
- **Quality:** Vitest, TypeScript checks and production builds
- **Deployment:** Vercel

NIMBLUX AI is an independent workspace. Its default résumé rewriting and analysis workflows run locally; optional external AI assistance requires explicit opt-in and minimized input.

## Local development

Use a local or dedicated development PostgreSQL database, not the production database.

```bash
npm ci
cp .env.example .env
npx prisma generate
npm run dev
```

Configure the required environment variables in your local `.env` using the environment documentation. Keep credentials out of Git and do not reset a shared or production database.

### Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Documentation

- [Architecture](ARCHITECTURE.md) · [Database schema](DATABASE_SCHEMA.md) · [API documentation](API_DOCUMENTATION.md)
- [Security](SECURITY.md) · [AI architecture](AI_ARCHITECTURE.md)
- [SEO report](SEO_REPORT.md) · [Performance report](PERFORMANCE_REPORT.md) · [Test report](TEST_REPORT.md)
- [Deployment guide](DEPLOYMENT_GUIDE.md) · [Environment variables](ENVIRONMENT_VARIABLES.md)
- [Changelog](CHANGELOG.md) · [Implementation plan](IMPLEMENTATION_PLAN.md) · [Project audit](PROJECT_AUDIT.md)

## Contact

For partnerships, technical questions or platform support: [admin@nimblux.in](mailto:admin@nimblux.in).

**Official website:** [www.nimblux.in](https://www.nimblux.in/)

*Technology · Innovation · Community*
