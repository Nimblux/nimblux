# NIMBLUX 2.0 — Deployment & Release Guide

## 1. Pre-Deployment Checklist

1. Confirm all environment variables in `.env` / hosting secret manager match [`ENVIRONMENT_VARIABLES.md`](file:///d:/Nimblux%20-%20Website/ENVIRONMENT_VARIABLES.md).
2. Never run `prisma db push --force-reset` on production. Apply additive migrations cleanly:
   - Migration SQL: [`prisma/migrations/20261206120000_nimblux_2_0_extensions/migration.sql`](file:///d:/Nimblux%20-%20Website/prisma/migrations/20261206120000_nimblux_2_0_extensions/migration.sql).
   - Verify schema sync: `npx prisma db push` (without `--accept-data-loss`) and `npx prisma generate`.
3. Run quality gates locally or in CI:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
4. Verify canonical domain routing (`https://www.nimblux.xyz`) and Google OAuth Authorized Redirect URI (`https://www.nimblux.xyz/api/auth/google/callback`).

---

## 2. Feature Flag Rollout Strategy

- Manage runtime feature flags from **`/admin/operations`** (`FeatureFlag` table, seeded cleanly via `ensureFeatureFlagsSeeded`).
- Unconfigured external dependencies (`AI_EXTERNAL_LLM` without LLM API keys, `PAYMENTS_ENABLED` without `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET`) remain automatically disabled even if toggled until valid server credentials exist.

---

## 3. Backup & Rollback Procedure

1. Take a PostgreSQL snapshot before running schema migrations.
2. Application rollback: redeploy the previous known-good Next.js commit from `main`.
3. Because all NIMBLUX 2.0 schema additions are strictly additive (nullable or default-populated columns and new tables), existing application versions on `main` remain forward/backward compatible with the PostgreSQL schema.
