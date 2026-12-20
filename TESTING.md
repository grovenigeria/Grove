# Grove End-to-End Testing Checklist (10-Minute Click-Through)

Ensure `MOCK_PAYMENTS=true` and your Supabase credentials are set in `.env.local`, then run `npm run dev` (or `npm run build && npm run start`).

## 1. Auth & Protected Routes
1. Visit `/dashboard` or `/new` while signed out → verify redirect to `/signin?redirectTo=...`.
2. Sign up or sign in on `/signin` (Magic Link or Email + Password) → verify redirect back to the requested page.
3. Test **Forgot password?** on `/signin` → verify reset email request succeeds.

## 2. Create Tree (`/new`)
1. Pick a purpose (e.g. `Thank someone`), enter a title, and type a slug → verify live availability check and reserved-word blocking (e.g. `admin`, `demo`).
2. Choose a theme (`Pop`, `Calm`, or `Festive`), optionally set a goal, and customize tiers (`Leaf`, `Lantern`, `Fruit`, `Heart`).
3. Submit → verify redirect to `/[your-slug]`.

## 3. Public Tree & Stranger Gift Flow (`MOCK_PAYMENTS=true`)
1. Open `/[your-slug]` in an **incognito/private window** (not signed in).
2. Click **Drop a Gift**, pick a tier, enter a name + wish, check/uncheck **Cover 4% fee**, and click **Pay**.
3. On `/mock-checkout`, click **Simulate Payment Success**.
4. Verify redirect back to `/[your-slug]?paid=1&ref=...` → confirm the new ornament drops onto the tree, confetti bursts, and **no Naira amount** is visible on the ornament or wish modal (when `is_amounts_public` is off).
5. Also test **Simulate Payment Failed** → verify redirect with error toast and no ornament added.

## 4. Realtime & Fallback Polling
1. Keep `/[your-slug]` open in Window A and complete a gift in Window B → verify the ornament drops live in Window A.

## 5. Owner Controls & Payout Request
1. In the signed-in owner browser, open **Owner View** on `/[your-slug]`.
2. Verify **Total Raised**, **Platform Fees**, **Available Balance**, and per-gift amounts/messages.
3. Test **Hide/Unhide** an ornament, **Show gift amounts publicly** toggle, **Edit Title & Tiers**, and **Download Snapshot** (PNG).
4. Fill in **Payout Bank Details** (select bank, enter 10 digits, click **Verify**, click **Save Bank Details**).
5. Click **Request Payout** → verify a `pending` payout row appears and duplicate requests are blocked.

## 6. Admin Panel (`/admin`)
1. Sign in with an email listed in `ADMIN_EMAILS` and visit `/admin`.
2. Locate the pending payout request, enter a transfer reference, and click **Mark Paid**.
3. Refresh Owner View on `/[your-slug]` → verify payout status is now `paid`.
4. Test **Hide / Ban** on a test tree → verify `/[slug]` returns 404 while banned.

## 7. Contact, Newsletter, 404 & 500
1. Submit `/contact` and the footer newsletter form → verify rows are saved in `contact_messages` and `newsletter_subscribers`.
2. Visit `/non-existent-branch` → verify custom 404 page.
