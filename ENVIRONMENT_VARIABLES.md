# NIMBLUX 2.0 — Environment Variables Reference

Documented template: [`.env.example`](file:///d:/Nimblux%20-%20Website/.env.example). Never commit `.env` or `.env.local` to source control.

| Variable | Required | Scope | Purpose |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | Server | PostgreSQL connection string (`sslmode=require`). |
| `JWT_SECRET` | **Yes** | Server | Signing secret for `nimblux_token` sessions and HMAC OAuth state nonces (min 32 random chars). |
| `OTP_HMAC_SECRET` | Optional | Server | Dedicated HMAC key for OTP & password reset hashes (falls back to `JWT_SECRET`). |
| `NEXT_PUBLIC_APP_URL` | **Yes** | Public/Server | Canonical origin `https://www.nimblux.xyz` (no trailing slash). |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Recommended | Server/Public | Google OAuth 2.0 sign-in (`/api/auth/google/*`). |
| `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` / `APPLE_PRIVATE_KEY` / `APPLE_REDIRECT_URI` | Optional | Server | Sign in with Apple OIDC (`name email` scopes; callback `/api/auth/apple/callback` for local/preview/prod). |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` / `LINKEDIN_REDIRECT_URI` | Optional | Server | Sign in with LinkedIn using OpenID Connect (`openid profile email` scopes; callback `/api/auth/linkedin/callback`). |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Recommended | Server | Authenticated media upload pipeline (`/api/upload/*`). |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` / `SMTP_SECURE` | Recommended | Server | Transactional email dispatch & OTP verification (`src/lib/email.ts`). |
| `GEMINI_API_KEY` or `OPENAI_API_KEY` | Optional | Server | Enables external LLM enhancement under `AI_EXTERNAL_LLM` flag. Local deterministic NIMBLUX AI tools work without external keys. |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Optional (Gated) | Server | Enables Razorpay checkout interface (`src/lib/payments/provider.ts`). Feature stays cleanly disabled until both key & flag (`PAYMENTS_ENABLED`) are active. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `NEXT_PUBLIC_BING_SITE_VERIFICATION` | Optional | Public | Search console ownership meta tags. |
