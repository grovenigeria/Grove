# Grove Operations Runbook

## 1. If a VelvPay Webhook Fails or Delays
1. Check `/admin/risk` -> **Webhook Delivery Log** for `failed` entries.
2. Call `GET /api/gifts/verify?ref=<payment_ref>` or let the cron (`/api/cron/reconcile`) verify pending gifts older than 10 minutes against VelvPay.
3. Verify `VELVPAY_PUBLIC_KEY`, `VELVPAY_SECRET_KEY`, and `VELVPAY_WEBHOOK_SECRET` in Vercel environment variables.

## 2. How to Freeze a Suspicious Tree or Ban a User
1. Open `/admin/risk` to review incoming reports.
2. Go to `/admin/users`, search by slug or email, and click **Freeze** (stops new gifts and holds payouts immediately) or **Ban user**.
3. Every freeze/ban is automatically recorded in `/admin/system` -> **Audit Log**.

## 3. How to Reconcile Mismatches
1. `/api/cron/reconcile` compares recent pending/confirmed gifts against VelvPay's verify endpoint.
2. Any discrepancy is written to `reconciliation_issues` and surfaced in `/admin/risk`.
3. Cross-check the VelvPay dashboard transaction reference against `gifts.payment_ref` and `ledger_entries`.

## 4. Key Rotation
1. **VelvPay**: Roll keys in VelvPay Dashboard -> update `VELVPAY_PUBLIC_KEY`, `VELVPAY_SECRET_KEY`, and `VELVPAY_WEBHOOK_SECRET` in Vercel -> redeploy.
2. **CRON_SECRET / UPSTASH / TURNSTILE**: Update in Vercel -> redeploy.
3. **Supabase Service Role Key**: Rotate in Supabase Project Settings -> API -> update `SUPABASE_SERVICE_ROLE_KEY` -> redeploy immediately.

## 5. Incident Checklist
- [ ] Freeze affected tree(s) in `/admin/users`.
- [ ] Pause payouts if systemic issue suspected.
- [ ] Inspect `/admin/risk` (`security_events` + `webhook_logs`) and `/admin/system` (`audit_logs`).
- [ ] Rotate compromised credentials and notify affected owners via email.
