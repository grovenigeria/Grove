# Grove Implementation & Hardening Status

| Feature / Area | Status | Files | Notes |
| --- | --- | --- | --- |
| **P0: Payment Integrity** | Done | `src/app/api/gifts/init/route.ts`, `src/app/api/webhooks/velvpay/route.ts`, `src/app/api/gifts/verify/route.ts`, `supabase/migrations/0003_hardening_and_boxes.sql` | Server-only integer kobo pricing, NGN-only, bearer-token timing-safe webhook, VelvPay double-verify, atomic slot + double-entry ledger RPC, 24h pending expiry. |
| **P0: Cron Reconciliation** | Done | `src/app/api/cron/reconcile/route.ts`, `vercel.json` | `CRON_SECRET` constant-time auth, expires >24h pending gifts, verifies >10m pending gifts, logs mismatches to `reconciliation_issues`, aggregates `presence_minute_buckets`. |
| **P0: Fraud & Abuse Controls** | Done | `src/lib/blocklist.ts`, `src/lib/rate-limit.ts`, `src/app/api/reports/route.ts` | Configurable gift/box limits, card-testing tracking (5 fails -> Turnstile+slowdown, 10 -> 1h block), reserved/impersonation blocklist, URL/scam stripping, tree report endpoint. |
| **P0: Payout Security** | Done | `src/app/api/payouts/settings/route.ts`, `src/app/api/payouts/request/route.ts`, `src/app/api/payouts/resolve/route.ts` | 10-minute recent sign-in re-auth for bank changes, 48h cooldown, old-email notice, daily cap, new-account hold, ledger-computed atomic payout RPC. |
| **P0: Auth, Sessions & Admin** | Done | `src/middleware.ts`, `src/app/login/page.tsx`, `src/app/api/auth/guard/route.ts`, `src/app/api/admin/route.ts` | 10-char password policy, Turnstile after 3 failures/signup, generic auth errors, `ADMIN_EMAILS` + `profiles.role` + AAL2 MFA check, audit logging on every admin read/write. |
| **P0: Web Security Layer** | Done | `next.config.ts`, `src/middleware.ts`, `src/lib/env.ts`, `src/lib/csrf.ts`, `src/lib/turnstile.ts`, `src/app/api/health/route.ts` | Strict CSP with nonces, HSTS, X-Frame-Options DENY, same-origin CSRF checks, Upstash sliding-window rate limiting with dev fallback, boot env validation. |
| **P1: Boxes Mode** | Done | `src/components/GiftBoxSvg.tsx`, `src/components/DropGiftModal.tsx`, `src/components/GiftTree.tsx`, `src/components/PublicTreeView.tsx`, `src/app/new/page.tsx`, `src/lib/tree-slots.ts`, `src/lib/demo-data.ts` | Boxes mode default (1–50 boxes, quick buttons, stacked box art + SVG fallbacks, `× N` badge), tiers mode supported, owner display name + creation date + `"Report this tree"` modal. |
| **P1: Admin Dashboard (Multi-page)** | Done | `src/components/admin/AdminShell.tsx`, `src/app/admin/{page,live,revenue,growth,users,payouts,risk,system}/page.tsx` | 8-page Recharts dashboard, date range filter, CSV exports, 15s live auto-refresh, masked bank reveal with audit logging, freeze/ban/resolve actions. |
| **P1: Analytics, Consent & Emails** | Done | `src/app/api/telemetry/{ping,event}/route.ts`, `src/components/AnalyticsTracker.tsx`, `src/components/CookieConsentBanner.tsx`, `src/lib/email.ts`, `src/app/privacy/page.tsx` | Anonymous presence heartbeat, event pipeline, Vercel Analytics + SpeedInsights, NDPA consent banner + footer trigger, Resend email templates + console fallback. |
| **P2: Light PWA, Tests & Docs** | Done | `src/app/manifest.ts`, `src/components/PwaInstallHint.tsx`, `vitest.config.ts`, `src/__tests__/grove-hardening.test.ts`, `.github/workflows/ci.yml`, `SECURITY.md`, `RUNBOOK.md`, `LAUNCH_CHECKLIST.md`, `.env.example` | Standalone manifest (no service worker), 14-day snooze install hint, Vitest unit tests, GitHub Actions CI, Dependabot, full security/ops docs. |

## Needs keys
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (required for live DB & auth; mocked/degraded cleanly locally)
- `VELVPAY_PUBLIC_KEY`, `VELVPAY_SECRET_KEY`, `VELVPAY_WEBHOOK_SECRET` (live checkout/webhook verification; `MOCK_PAYMENTS=true` works without them)
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (distributed rate limiting; in-memory fallback active locally)
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` (Turnstile bot protection; bypassed in dev when unset)
- `RESEND_API_KEY`, `EMAIL_FROM` (live transactional emails; structured console log fallback active)
- `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` (product analytics)
- `SENTRY_DSN`, `SENTRY_AUTH_TOKEN` (error monitoring & source maps)
- `CRON_SECRET` (required in prod for `/api/cron/reconcile`)
