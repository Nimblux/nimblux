# NIMBLUX 2.0 — Performance & Bundle Report

**Measured Build Command:** `npm run build` (`Next.js 14.2.35`, exit `0`)

---

## 1. Bundle Footprint Measurements

- **First Load JS shared by all routes:** `87.6 kB` (`chunks/2117-3f894f7e694a404b.js`: `31.9 kB`, `chunks/fd9d1056-54afb2044708493b.js`: `53.6 kB`, other shared chunks: `2.02 kB`).
- **Edge Middleware:** `27.1 kB`.
- **Route Bundle Highlights:**
  - `/opportunities` / `/[category]`: `151 B` route chunk, `111 kB` First Load JS
  - `/learn`: `214 B` route chunk, `96.5 kB` First Load JS
  - `/ai`: `6.98 kB` route chunk, `103 kB` First Load JS
  - `/leaderboard`: `2.56 kB` route chunk, `98.8 kB` First Load JS
  - `/partners`: `2.65 kB` route chunk, `90.2 kB` First Load JS
  - `/referrals`: `3.01 kB` route chunk, `99.3 kB` First Load JS
  - `/showcase`: `3.45 kB` route chunk, `91 kB` First Load JS
  - `/dashboard/settings`: `4.52 kB` route chunk, `92.1 kB` First Load JS
  - `/admin/operations`: `3.99 kB` route chunk, `91.5 kB` First Load JS

---

## 2. Database & Query Optimizations Applied

- **Composite Filtering Indexes:** Added `@@index([status, compensationType])` and `@@index([status, feeType])` on `Opportunity`, plus user-scoped indexes on `StudentResume`, `ResumeAnalysis`, `AiUsageLog`, `EmailJob`, `PointTransaction`, `ReferralAttribution`, `ApplicationStatusHistory`, and `StudentProject`.
- **Pagination Guardrails:** Enforced bounded queries (`take` limits & pagination params) on `/api/admin/users`, `/api/search`, and `/api/ai/match`.
- **Guest Network Request Elimination:** Gated authenticated-only background calls (`/api/users/views`, `/api/users/reminders`, `/apply`, `/register`) inside `OpportunityDetailClient` to eliminate unnecessary 401 browser requests for anonymous visitors.
- **Reduced Motion & Lightweight CSS Variables:** Theme switching uses pure CSS custom properties (`tokens.css` & `globals.css`) and respects `@media (prefers-reduced-motion: reduce)` with zero external CSS-in-JS runtime overhead.
