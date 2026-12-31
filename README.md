# Grove — Send a gift they can see.

Grove is a link-based contribution and gifting web app built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Framer Motion**, **Supabase (Postgres + Auth + Realtime)**, and **VelvPay**.

## Setup Steps

### 1. Install Dependencies

```bash
npm install
```

### 2. Create a Supabase Project & Run Migrations

1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** and run the migrations in order:
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_complete.sql`
   - `supabase/migrations/0003_hardening_and_boxes.sql`
   - `supabase/migrations/0003_fix_schema.sql`
   - `supabase/migrations/0004_newsletter_double_opt_in.sql`
   - `supabase/seed.sql` (adds the `/demo` tree and sample gifts)
   - Verify all tables and columns exist with: `npm run check:schema`
3. In **Authentication → URL Configuration**, add:
   - Site URL: `http://localhost:3000` (or your Vercel domain)
   - Redirect URLs: `http://localhost:3000/auth/callback` and `https://your-domain.com/auth/callback`
4. **Configure 6-Digit Email OTP & Templates**:
   - In **Authentication → Providers → Email**, set **Email OTP Length** to `6` and **Email OTP Expiration** to `600` seconds (10 minutes).
   - In **Authentication → Email Templates**, paste each HTML file from `supabase/email-templates/` into the matching template (`confirm-signup.html`, `magic-link.html`, `reauthentication.html`, `change-email.html`, `reset-password.html`).
5. **Connect Resend as Custom SMTP** (required in production because Supabase's built-in email sender has a very low rate limit):
   - In **Project Settings → Authentication → SMTP Settings**, enable **Custom SMTP**:
     - **Host**: `smtp.resend.com`
     - **Port**: `465`
     - **Username**: `resend`
     - **Password**: your `RESEND_API_KEY`
     - **Sender email**: `noreply@your-verified-domain.com` (must match your verified domain in Resend)
     - **Sender name**: `Grove`

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in:
- `NEXT_PUBLIC_APP_URL`: `http://localhost:3000` locally, or `https://your-domain.com` in production
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `PAYMENT_PROVIDER`, `VELVPAY_PUBLIC_KEY`, `VELVPAY_SECRET_KEY`, `VELVPAY_WEBHOOK_SECRET` (can stay blank while `MOCK_PAYMENTS=true`)
- `PLATFORM_FEE_PERCENT`: `4`
- `MOCK_PAYMENTS`: `true` for local testing without VelvPay keys, `false` for live/test VelvPay
- `ADMIN_EMAILS`: comma-separated admin emails allowed to open `/admin`

### 4. Run Locally

```bash
npm run dev
```

Or run the production build locally:

```bash
npm run build && npm run start
```

### 5. Deploy to Vercel & Configure VelvPay Webhook

1. Push the repository to GitHub and import it into **Vercel**.
2. Add all environment variables from `.env.example` in Vercel Project Settings.
3. Set `PAYMENT_PROVIDER=velvpay` and `MOCK_PAYMENTS=false` when you are ready for VelvPay.
4. In **VelvPay Dashboard → Webhooks**, set your Webhook URL to:
   ```
   https://your-domain.com/api/webhooks/velvpay
   ```
