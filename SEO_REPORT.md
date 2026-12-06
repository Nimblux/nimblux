# NIMBLUX 2.0 — SEO, AEO & GEO Optimization Report

**Canonical Domain:** `https://www.nimblux.xyz` (`middleware.ts` enforces non-`www` `nimblux.xyz` -> `https://www.nimblux.xyz` 301 redirect).

## Implemented Controls

1. **XML Sitemap (`src/app/sitemap.ts`):**
   - Dynamically publishes canonical `https://www.nimblux.xyz` URLs for core discovery routes, `10` keyword cluster pages (`/remote-internships`, `/paid-internships`, `/ai-ml-internships`, `/online-hackathons`, etc.), `CATEGORIES` routes, approved opportunities, published hackathons, blog posts, guides, plus new ecosystem routes (`/learn`, `/leaderboard`, `/showcase`, `/ambassador`, `/partners`).
2. **Crawler Governance (`src/app/robots.ts` & `src/middleware.ts`):**
   - Public pages (`/`, `/opportunities`, `/[category]`, `/opportunity/[slug]`, `/events`, `/learn`, `/leaderboard`, `/showcase`, `/partners`, `/certificates/verify/*`) are clean and indexable.
   - Filtered search query permutations use `<meta name="robots" content="noindex, follow">` via `generateMetadata`.
   - Private & utility zones (`/admin`, `/dashboard`, `/organizer`, `/api`, `/ai`, `/referrals`) return `X-Robots-Tag: noindex, nofollow`.
3. **Structured Data (Schema.org / JSON-LD via `src/lib/structured-data.ts`):**
   - Homepage emits `WebSite` (`SearchAction`) and `Organization` schemas.
   - Category & Opportunity detail pages emit `BreadcrumbList`, `JobPosting` / `Event` / `Course` metadata grounded solely in authentic database fields (no fabricated salaries, deadlines, or organizer ratings).
4. **AEO & GEO Readiness:**
   - Homepage includes semantic FAQ `<details>` markup (`HomeFaqSection.tsx`), clear H1 hierarchy (`Your Future Starts With the Right Opportunity.`), clean separation of Compensation vs Registration Fee, and structured entity titles for AI answer engines.
