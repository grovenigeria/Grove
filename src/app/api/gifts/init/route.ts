import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeUserText, containsProfanity } from "@/lib/security";
import { stripUrlsAndScamText } from "@/lib/blocklist";
import { verifySameOrigin } from "@/lib/csrf";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { hashIp, logAuditEvent, logSecurityEvent, logStructured } from "@/lib/logger";
import {
  rateLimitSliding,
  checkCardTestingStatus,
  resolveClientIp,
  formatRetryAfterMinutes,
} from "@/lib/rate-limit";
import {
  FIXED_BOX_PRICE_KOBO,
  getGiftInitIpLimit,
  getGiftInitIpTreeLimit,
  getGiftInitWindowSec,
  getMaxBoxesPerGift,
  getMaxGiftKobo,
  getMinGiftKobo,
  getPlatformFeePercent,
  getVelvPayFallbackEmail,
  getVelvPayMode,
  getVelvPayVaValidityMinutes,
  isMockPaymentsEnabled,
} from "@/lib/env";
import { computeGiftMoney } from "@/lib/tree-config";
import { getPaymentClient } from "@/lib/payments";
import { createVelvPayVirtualAccount } from "@/lib/payments/velvpay";

const initGiftSchema = z
  .object({
    treeId: z.string().uuid(),
    tierId: z.string().uuid().optional(),
    quantity: z.number().int().min(1).optional(),
    customAmountNaira: z.number().int().min(100).optional(),
    giverName: z.string().max(40).optional(),
    isAnonymous: z.boolean().default(false),
    isPublicSupporter: z.boolean().default(false),
    message: z.string().max(180).optional(),
    giverEmail: z.string().email().optional().or(z.literal("")),
    turnstileToken: z.string().max(2048).optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const client = resolveClientIp(req.headers);
  const ua = req.headers.get("user-agent") ?? "";
  const fingerprint = client.ip
    ? hashIp(`${client.ip}:${ua.slice(0, 80)}`)
    : client.rateLimitSubject;

  // Card-testing protection
  const cardStatus = await checkCardTestingStatus(fingerprint);
  if (cardStatus.blocked) {
    await logSecurityEvent({
      eventType: "card_testing_blocked",
      severity: "high",
      ip: client.ip,
      path: "/api/gifts/init",
      detail: "Blocked for 1h after repeated failed attempts",
    });
    return NextResponse.json(
      { error: "Too many failed attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": "3600" } }
    );
  }
  if (cardStatus.slowDownMs > 0) {
    await new Promise((r) => setTimeout(r, cardStatus.slowDownMs));
  }

  // Sliding-window IP rate limit (default 20 attempts per 10 minutes, configurable by env)
  const windowSec = getGiftInitWindowSec();
  const ipLimit = getGiftInitIpLimit();
  const ipKey = `gifts:init:ip:${client.rateLimitSubject}`;
  const ipRl = await rateLimitSliding(ipKey, ipLimit, windowSec);
  if (!ipRl.allowed) {
    logStructured("warn", "gifts.init.rate_limit_blocked", {
      key: ipKey,
      retryAfterSec: ipRl.retryAfterSec,
      isFallback: client.isFallback,
    });
    await logSecurityEvent({
      eventType: "rate_limit_hit",
      severity: "medium",
      ip: client.ip,
      path: "/api/gifts/init",
      detail: { message: "gifts/init IP limit exceeded", key: ipKey },
    });
    return NextResponse.json(
      { error: `Too many gift attempts. Try again in ${formatRetryAfterMinutes(ipRl.retryAfterSec)}.` },
      { status: 429, headers: { "Retry-After": String(ipRl.retryAfterSec) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = initGiftSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const {
    treeId,
    quantity: requestedQty,
    customAmountNaira,
    giverName,
    isAnonymous,
    isPublicSupporter,
    message,
    giverEmail,
    turnstileToken,
  } = parsed.data;

  // Turnstile verification (required in prod when configured or when card-testing flagged)
  const turnstile = await verifyTurnstileToken(turnstileToken, client.ip ?? undefined);
  if (!turnstile.ok) {
    await logSecurityEvent({
      eventType: "turnstile_failed",
      severity: "medium",
      ip: client.ip,
      path: "/api/gifts/init",
      detail: "Turnstile failed on gift init",
    });
    return NextResponse.json(
      { error: "Security check failed. Please refresh and try again." },
      { status: 403 }
    );
  }

  // Per-IP+tree pending gift limit (default 10 per 10 minutes, configurable by env)
  const ipTreeLimit = getGiftInitIpTreeLimit();
  const ipTreeKey = `gifts:init:ip_tree:${client.rateLimitSubject}:${treeId}`;
  const ipTreeRl = await rateLimitSliding(ipTreeKey, ipTreeLimit, windowSec);
  if (!ipTreeRl.allowed) {
    logStructured("warn", "gifts.init.rate_limit_blocked", {
      key: ipTreeKey,
      retryAfterSec: ipTreeRl.retryAfterSec,
      isFallback: client.isFallback,
    });
    await logSecurityEvent({
      eventType: "rate_limit_hit",
      severity: "medium",
      ip: client.ip,
      path: "/api/gifts/init",
      detail: { message: "gifts/init IP+tree limit exceeded", key: ipTreeKey },
    });
    return NextResponse.json(
      {
        error: `Too many gift attempts on this tree. Try again in ${formatRetryAfterMinutes(ipTreeRl.retryAfterSec)}.`,
      },
      { status: 429, headers: { "Retry-After": String(ipTreeRl.retryAfterSec) } }
    );
  }

  // Per-tree pending gift limit (20 per minute)
  const treeRl = await rateLimitSliding(`gifts:init:tree:${treeId}`, 20, 60);
  if (!treeRl.allowed) {
    return NextResponse.json(
      { error: "This tree is receiving lots of gifts right now. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(treeRl.retryAfterSec) } }
    );
  }

  const cleanMessage = message ? sanitizeUserText(stripUrlsAndScamText(message), 180) : null;
  const rawCleanName = isAnonymous
    ? "Anonymous"
    : sanitizeUserText(stripUrlsAndScamText(giverName || ""), 40);

  if (containsProfanity(rawCleanName) || (cleanMessage && containsProfanity(cleanMessage))) {
    return NextResponse.json(
      { error: "Please keep your name and wish friendly." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Database is not configured. Add Supabase env vars to accept gifts." },
      { status: 503 }
    );
  }

  // Fetch tree (never trust client prices)
  const { data: tree } = await admin
    .from("trees")
    .select(
      "id, slug, title, kind, deadline_at, is_active, is_frozen, deleted_at, mode, box_price_kobo, max_boxes_per_gift, allow_custom_amount, ask_contributor_name"
    )
    .eq("id", treeId)
    .maybeSingle();

  if (!tree || !tree.is_active || tree.deleted_at) {
    return NextResponse.json({ error: "This tree is no longer accepting gifts." }, { status: 404 });
  }
  if (tree.is_frozen) {
    return NextResponse.json(
      { error: "This tree is temporarily paused and cannot accept gifts right now." },
      { status: 403 }
    );
  }
  if (
    tree.kind === "fundraiser" &&
    tree.deadline_at &&
    Number.isFinite(Date.parse(tree.deadline_at)) &&
    Date.now() >= Date.parse(tree.deadline_at)
  ) {
    return NextResponse.json(
      { error: "This fundraiser has ended." },
      { status: 403 }
    );
  }

  const requireName = tree.ask_contributor_name === "required";
  if (!isAnonymous && requireName && rawCleanName.length < 1) {
    return NextResponse.json(
      { error: "Please enter your name or choose Send anonymously." },
      { status: 400 }
    );
  }
  const cleanName = isAnonymous ? "Anonymous" : rawCleanName || "Supporter";

  // Compute server-side unit amount, quantity (or custom amount), and total
  const maxBoxes = Math.min(tree.max_boxes_per_gift || getMaxBoxesPerGift(), getMaxBoxesPerGift());
  const unitPriceKobo = Number(tree.box_price_kobo || FIXED_BOX_PRICE_KOBO);
  const feePercent = getPlatformFeePercent();

  const money = computeGiftMoney({
    unitPriceKobo,
    quantity: requestedQty ?? 1,
    customAmountKobo:
      typeof customAmountNaira === "number" ? customAmountNaira * 100 : null,
    allowCustomAmount: Boolean(tree.allow_custom_amount),
    maxUnits: maxBoxes,
    feePercent,
  });

  if (!money.ok) {
    return NextResponse.json({ error: money.error }, { status: 400 });
  }

  const {
    amountKobo,
    unitAmountKobo,
    quantity,
    customAmountKobo,
    feeKobo,
    chargeKobo,
  } = money;
  const resolvedTierId: string | null = null;
  const ornamentType =
    quantity >= 25 ? "heart" : quantity >= 10 ? "fruit" : quantity >= 2 ? "lantern" : "leaf";

  const minKobo = getMinGiftKobo();
  const maxKobo = getMaxGiftKobo();

  if (amountKobo < minKobo || amountKobo > maxKobo) {
    return NextResponse.json(
      {
        error: `Contribution amount must be between ₦${(minKobo / 100).toLocaleString()} and ₦${(maxKobo / 100).toLocaleString()}.`,
      },
      { status: 400 }
    );
  }

  const paymentRef = `grv_${Date.now()}_${randomBytes(6).toString("hex")}`;
  const customerEmail = giverEmail?.trim() || getVelvPayFallbackEmail();

  const { data: gift, error: insertError } = await admin
    .from("gifts")
    .insert({
      tree_id: tree.id,
      tier_id: resolvedTierId,
      giver_name: cleanName,
      is_anonymous: isAnonymous,
      is_public_supporter: !isAnonymous && Boolean(isPublicSupporter),
      wall_approved: false,
      show_on_leaderboard: false,
      leaderboard_name: null,
      message: cleanMessage,
      amount_kobo: amountKobo,
      unit_amount_kobo: unitAmountKobo,
      custom_amount_kobo: customAmountKobo,
      quantity,
      currency: "NGN",
      fee_kobo: feeKobo,
      charge_kobo: chargeKobo,
      cover_fee: true,
      ornament_type: ornamentType,
      payment_ref: paymentRef,
      status: "pending",
      ip_hash: fingerprint,
    })
    .select("id")
    .single();

  if (insertError || !gift) {
    return NextResponse.json({ error: "Could not start gift checkout." }, { status: 500 });
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000";

  if (isMockPaymentsEnabled()) {
    const mockUrl = new URL("/mock-checkout", appUrl);
    mockUrl.searchParams.set("ref", paymentRef);
    mockUrl.searchParams.set("slug", tree.slug);
    mockUrl.searchParams.set("amount", String(chargeKobo));
    mockUrl.searchParams.set("treeTitle", tree.title);
    mockUrl.searchParams.set("giverName", cleanName);
    return NextResponse.json({
      authorizationUrl: mockUrl.toString(),
      reference: paymentRef,
      mock: true,
    });
  }

  const callbackUrl = `${appUrl}/${tree.slug}?paid=1&ref=${encodeURIComponent(paymentRef)}`;

  try {
    const paymentClient = getPaymentClient();

    if (paymentClient.id === "velvpay" && getVelvPayMode() === "virtual_account") {
      const vaRef = `va_${Date.now()}_${randomBytes(6).toString("hex")}`;
      const va = await createVelvPayVirtualAccount({
        amountKobo: chargeKobo,
        email: customerEmail,
        reference: vaRef,
        validityTime: getVelvPayVaValidityMinutes(),
      });
      const expiresAt = new Date(Date.now() + va.validityTime * 60 * 1000).toISOString();

      await admin
        .from("gifts")
        .update({
          velv_reference: va.reference,
          velv_transaction_id: va.transactionId || null,
          va_account_number: va.accountNumber,
          va_bank_name: va.bank,
          va_expires_at: expiresAt,
        })
        .eq("id", gift.id);

      await logAuditEvent({
        actorId: null,
        actorEmail: null,
        actorRole: "system",
        action: "gift_va_initialized",
        targetType: "gift",
        targetId: gift.id,
        ip: client.ip ?? undefined,
        metadata: { provider: "velvpay", tree_id: tree.id, quantity },
      });

      return NextResponse.json({
        mode: "virtual_account",
        reference: paymentRef,
        baseKobo: amountKobo,
        feeKobo,
        amountKobo: chargeKobo,
        accountNumber: va.accountNumber,
        bankName: va.bank,
        expiresAt,
        mock: false,
      });
    }

    const result = await paymentClient.initializeCheckout({
      email: customerEmail,
      amountKobo: chargeKobo,
      currency: "NGN",
      reference: paymentRef,
      callbackUrl,
      metadata: {
        gift_id: gift.id,
        tree_id: tree.id,
        tree_slug: tree.slug,
        giver_name: cleanName,
        quantity,
        unit_amount_kobo: unitAmountKobo,
      },
    });

    await logAuditEvent({
      actorId: null,
      actorEmail: null,
      actorRole: "system",
      action: "gift_checkout_initialized",
      targetType: "gift",
      targetId: gift.id,
      ip: client.ip ?? undefined,
      metadata: { provider: paymentClient.id, tree_id: tree.id, quantity },
    });

    return NextResponse.json({
      authorizationUrl: result.authorizationUrl,
      reference: result.reference,
      mock: false,
    });
  } catch (err) {
    await admin.from("gifts").update({ status: "failed" }).eq("id", gift.id);
    const rawMessage = err instanceof Error ? err.message : String(err);
    const isNotConfigured = rawMessage.toLowerCase().includes("not configured");
    logStructured("error", "gifts_init_provider_error", {
      reference: paymentRef,
      error: rawMessage,
    });
    return NextResponse.json(
      { error: "We couldn't start your payment. Please try again in a moment." },
      { status: isNotConfigured ? 503 : 502 }
    );
  }
}
