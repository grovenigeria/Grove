# Grove Security Architecture & Threat Model

## 1. Row Level Security (RLS) Summary
All tables in `public` have RLS enabled with **default-deny**:
- `users`: Owners can `SELECT` their own row; financial/admin mutations occur via service-role APIs only.
- `profiles`: Users can `SELECT` their own role (`user`, `support`, `admin`); role elevation is restricted to service role / DB admin.
- `trees`: Public can `SELECT` active, non-deleted trees (`deleted_at IS NULL AND is_active = true`). Owners can `SELECT/INSERT/UPDATE` their own trees.
- `gift_tiers`: Public can `SELECT` tiers for active trees; owners can manage their own tree tiers.
- `gifts`: Public has **no direct table SELECT** on `amount_kobo` or `ip_hash`; public reads happen via server-rendered routes (`getPublicTreePayload`) which strip `amount_kobo` unless `is_amounts_public = true` or viewer is the authenticated owner. Service role inserts pending gifts and confirms via `confirm_gift_and_assign_slot`.
- `ledger_entries`: Service-role only (`SELECT`/`INSERT` blocked for `anon` and `authenticated`). Balances are computed from immutable ledger entries (`gift_in`, `platform_fee`, `owner_balance_credit`, `payout_debit`, `refund`).
- `payouts`: Owners can `SELECT` their own payouts; mutations go through `request_tree_payout` RPC and admin routes.
- `security_events`, `audit_logs`, `reconciliation_issues`, `webhook_logs`, `reports`: Service-role / admin only.

## 2. Threat Model & Mitigations
| Threat | Mitigation |
| --- | --- |
| **Client-tampered gift amount or fee** | Server ignores client prices; computes `amount_kobo = quantity * unit_amount_kobo` from DB `box_price_kobo` or `gift_tiers`, enforces `NGN` + `MIN_GIFT_KOBO..MAX_GIFT_KOBO`. |
| **Webhook spoofing** | Verifies VelvPay `Authorization: Bearer <VELVPAY_WEBHOOK_SECRET>` with `timingSafeEqual`, rejects unsigned/invalid requests with 401, and re-verifies against VelvPay's API. |
| **Webhook replay / race condition** | `payment_ref` is `UNIQUE`; `confirm_gift_and_assign_slot` locks the tree row (`FOR UPDATE`), checks `status = 'pending'`, and assigns `slot_index` atomically. |
| **Card testing** | Tracks failed attempts per hashed IP+UA (`recordPaymentFailure`); 5 failures in 30m triggers Turnstile + response slowdown; 10 blocks for 1h. |
| **Fake / impersonation trees** | `isBlockedSlugOrTitle` blocks reserved brand & celebrity/authority terms; gift page shows owner display name + creation date; `"Report this tree"` feeds `/admin/risk`. |
| **Payout account takeover** | Changing bank details requires recent sign-in (`<= 10m`), sends email notice to old email, enforces 48h `payout_cooldown_until`, and logs to `audit_logs`. |
| **Insider / admin abuse** | `/admin` & `/api/admin` require `ADMIN_EMAILS` OR `profiles.role`, enforce Supabase AAL2 MFA when enrolled, mask bank numbers until clicked, and log every read/write to `audit_logs`. |
| **XSS / CSRF / Clickjacking** | Strict CSP with per-request nonces, `X-Frame-Options: DENY`, `HSTS`, `nosniff`, `verifySameOrigin` on all mutating APIs, Zod `.strict()` schemas, no `dangerouslySetInnerHTML` on user text. |
