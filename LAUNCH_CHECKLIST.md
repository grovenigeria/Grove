# Grove Production Launch Checklist

## 1. Environment Variables (Vercel)
Set every variable from `.env.example` in Vercel (Production):
- `NEXT_PUBLIC_APP_URL=https://grove.gifts`
- `MOCK_PAYMENTS=false`
- `ALLOW_MOCK_IN_PROD=false`
- `SECURITY_SOFT_MODE=false` (**Turn off `SECURITY_SOFT_MODE` before real traffic** so missing Turnstile or Upstash keys fail closed)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `PAYSTACK_SECRET_KEY`, `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, `PAYSTACK_WEBHOOK_IPS`
- `ADMIN_EMAILS`, `CRON_SECRET`
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`
- `RESEND_API_KEY`, `EMAIL_FROM`
- `SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`

## 2. Supabase
- Run `supabase/migrations/0001_initial.sql`, `0002_hardening.sql`, and `0003_hardening_and_boxes.sql`.
- Enable **Email Confirmation** in Auth -> Providers -> Email.
- Enable **TOTP MFA** in Auth -> Multi-Factor Authentication for all admin accounts.
- Configure Auth Redirect URLs: `https://grove.gifts/auth/callback`.
- Enable **Point-in-Time Recovery (PITR)** / daily backups.

## 3. Paystack
- Set Webhook URL to `https://grove.gifts/api/webhooks/paystack`.
- Test full flow in Test Mode first, then swap to Live keys.
- Add Paystack's official webhook IPs to `PAYSTACK_WEBHOOK_IPS`.

## 4. Cloudflare Turnstile, Upstash, Resend, Monitoring
- Create a Turnstile widget for `grove.gifts` and set site + secret keys.
- Create an Upstash Redis database and copy REST URL + token.
- Verify your sending domain in Resend (SPF/DKIM DNS records).
- Point UptimeRobot / Better Stack to `https://grove.gifts/api/health`.
- **Cron jobs**:
  - **Vercel Hobby**: `vercel.json` is set to run `/api/cron/reconcile` once daily (`0 3 * * *`) to stay within Hobby limits, while `.github/workflows/cron.yml` runs every 10 minutes using GitHub Secrets `APP_URL` and `CRON_SECRET`.
  - **Vercel Pro**: Change `vercel.json` back to `*/15 * * * *` (or `*/10 * * * *`) and disable `.github/workflows/cron.yml`.
