# Grove Operations Runbook

## 1. If a Paystack Webhook Fails or Delays
1. Check `/admin/risk` -> **Webhook Delivery Log** for `failed` entries.
2. Call `GET /api/gifts/verify?ref=<payment_ref>` or let the 15-minute cron (`/api/cron/reconcile`) verify pending gifts older than 10 minutes against Paystack.
3. Verify `PAYSTACK_SECRET_KEY` and `PAYSTACK_WEBHOOK_IPS` in Vercel environment variables.

## 2. How to Freeze a Suspicious Tree or Ban a User
1. Open `/admin/risk` to review incoming reports.
2. Go to `/admin/users`, search by slug or email, and click **Freeze** (stops new gifts and holds payouts immediately) or **Ban user**.
3. Every freeze/ban is automatically recorded in `/admin/system` -> **Audit Log**.

## 3. How to Reconcile Mismatches
1. `/api/cron/reconcile` runs every 15 minutes and compares recent confirmed gifts against Paystack `/transaction/verify/:ref`.
2. Any discrepancy is written to `reconciliation_issues` and surfaced in `/admin/risk`.
3. Cross-check the Paystack dashboard transaction ID against `gifts.payment_ref` and `ledger_entries`.

## 4. Key Rotation
1. **Paystack**: Roll secret key in Paystack Dashboard -> update `PAYSTACK_SECRET_KEY` & `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` in Vercel -> redeploy.
2. **CRON_SECRET / UPSTASH / TURNSTILE**: Update in Vercel -> redeploy.
3. **Supabase Service Role Key**: Rotate in Supabase Project Settings -> API -> update `SUPABASE_SERVICE_ROLE_KEY` -> redeploy immediately.

## 5. Incident Checklist
- [ ] Freeze affected tree(s) in `/admin/users`.
- [ ] Pause payouts if systemic issue suspected.
- [ ] Inspect `/admin/risk` (`security_events` + `webhook_logs`) and `/admin/system` (`audit_logs`).
- [ ] Rotate compromised credentials and notify affected owners via email.
