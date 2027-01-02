import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedAdmin } from "@/lib/admin-auth";
import { isSecuritySoftMode } from "@/lib/env";
import { sendPayoutPaidEmail, sendPayoutRejectedEmail } from "@/lib/email";
import { verifySameOrigin } from "@/lib/csrf";
import { logAuditEvent, logStructured } from "@/lib/logger";
import { resolveReconciliationIssuesForGift } from "@/lib/reconciliation";
import { verifyAndConfirmGift } from "@/lib/gift-verify";
import { rateLimitSliding } from "@/lib/rate-limit";
import {
  restoreTreeAsAdmin,
  setTreeFrozenAsAdmin,
  setUserBannedAsAdmin,
} from "@/lib/admin-tree-moderation";

type AdminContext = {
  userId: string;
  email: string;
  role: "admin";
  hasRecentReauth: boolean;
  ip: string;
};

async function requireAdminContext(req: NextRequest): Promise<AdminContext | null> {
  const verified = await getVerifiedAdmin();
  if (!verified) return null;

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  return {
    ...verified,
    ip,
  };
}

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("mark_payout_paid"),
    payoutId: z.string().uuid(),
    transferRef: z.string().min(3).max(80),
  }),
  z.object({
    action: z.literal("mark_payout_rejected"),
    payoutId: z.string().uuid(),
    reason: z.string().min(3).max(200),
  }),
  z.object({
    action: z.literal("toggle_tree_active"),
    treeId: z.string().uuid(),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal("toggle_tree_frozen"),
    treeId: z.string().uuid(),
    isFrozen: z.boolean(),
    reason: z.string().min(3).max(200),
    notifyOwner: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("toggle_user_banned"),
    targetUserId: z.string().uuid(),
    isBanned: z.boolean(),
    reason: z.string().min(3).max(200),
    notifyOwner: z.boolean().optional(),
    treeTitle: z.string().max(120).optional(),
    treeSlug: z.string().max(64).optional(),
  }),
  z.object({
    action: z.literal("restore_tree"),
    treeId: z.string().uuid(),
    reason: z.string().min(3).max(200),
    endOtherActive: z.boolean().optional(),
    notifyOwner: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("toggle_gift_hidden"),
    giftId: z.string().uuid(),
    isHidden: z.boolean(),
  }),
  z.object({
    action: z.literal("refund_gift"),
    giftId: z.string().uuid(),
    reason: z.string().min(3).max(200),
  }),
  z.object({
    action: z.literal("recheck_gift"),
    giftId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("resolve_report"),
    reportId: z.string().uuid(),
    status: z.enum(["resolved", "dismissed"]),
  }),
  z.object({
    action: z.literal("reopen_report"),
    reportId: z.string().uuid(),
    reason: z.string().min(3).max(200),
  }),
  z.object({
    action: z.literal("reveal_payout_bank"),
    payoutId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("confirm_reconciliation_issue"),
    issueId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("ignore_reconciliation_issue"),
    issueId: z.string().uuid(),
  }),
]);

export async function GET(req: NextRequest) {
  const ctx = await requireAdminContext(req);
  if (!ctx) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const days = Math.min(90, Math.max(1, Number(req.nextUrl.searchParams.get("days") || 30)));
  const sinceIso = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  const prevSinceIso = new Date(Date.now() - days * 2 * 24 * 3600 * 1000).toISOString();
  const twoMinsAgoIso = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const sixtyMinsAgoIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  await logAuditEvent({
    actorId: ctx.userId,
    actorEmail: ctx.email,
    actorRole: ctx.role,
    action: "admin_dashboard_read",
    targetType: "admin",
    ip: ctx.ip,
    metadata: { days },
  });

  const [
    payoutsRes,
    treesRes,
    giftsRes,
    usersRes,
    reportsRes,
    securityRes,
    reconciliationRes,
    webhooksRes,
    auditRes,
    presenceActiveRes,
    presenceBucketsRes,
    eventsRes,
    prevGiftsRes,
  ] = await Promise.all([
    admin.from("payouts").select("*").order("created_at", { ascending: false }).limit(100),
    admin
      .from("trees")
      .select("*, users(id, email, display_name, bank_name, account_number, account_name, is_banned)")
      .order("created_at", { ascending: false })
      .limit(150),
    admin
      .from("gifts")
      .select("id, tree_id, giver_name, amount_kobo, quantity, fee_kobo, cover_fee, ornament_type, status, is_hidden, is_anonymous, created_at, trees(title, slug, purpose)")
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("users")
      .select("id, email, display_name, is_banned, created_at, bank_name")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("reports")
      .select("*, trees(id, title, slug, is_active, is_frozen, deleted_at, owner_id, users(id, email, display_name, is_banned))")
      .order("created_at", { ascending: false })
      .limit(50),
    admin.from("security_events").select("*").order("created_at", { ascending: false }).limit(80),
    admin.from("reconciliation_issues").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("webhook_logs").select("*").order("created_at", { ascending: false }).limit(80),
    admin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
    admin
      .from("presence_events")
      .select("session_id, path, surface, created_at")
      .gte("created_at", twoMinsAgoIso),
    admin
      .from("presence_minute_buckets")
      .select("*")
      .gte("bucket_minute", sixtyMinsAgoIso)
      .order("bucket_minute", { ascending: true }),
    admin
      .from("events")
      .select("event_name, path, device_type, created_at")
      .gte("created_at", sinceIso)
      .limit(500),
    admin
      .from("gifts")
      .select("amount_kobo, fee_kobo, quantity, status, created_at")
      .gte("created_at", prevSinceIso)
      .lt("created_at", sinceIso)
      .limit(200),
  ]);

  const ENV_KEYS = [
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "PAYMENT_PROVIDER",
    "VELVPAY_PUBLIC_KEY",
    "VELVPAY_SECRET_KEY",
    "VELVPAY_WEBHOOK_SECRET",
    "CRON_SECRET",
    "UPSTASH_REDIS_REST_URL",
    "TURNSTILE_SECRET_KEY",
    "RESEND_API_KEY",
    "ADMIN_EMAILS",
  ] as const;

  const envChecklist = ENV_KEYS.map((key) => ({
    key,
    set: Boolean(process.env[key] && process.env[key]!.trim().length > 0),
  }));

  const appVersion =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
    process.env.npm_package_version ||
    "0.1.0";

  // Mask bank account numbers by default until explicitly clicked
  const payouts = (payoutsRes.data ?? []).map((p) => {
    const acct = String(p.account_number || "");
    return {
      ...p,
      account_number_masked: acct.length >= 4 ? `******${acct.slice(-4)}` : "****",
      account_number: undefined,
    };
  });

  // Auto-resolve any open reconciliation issues whose linked gift is already confirmed or expired
  const rawIssues = reconciliationRes.data ?? [];
  const openGiftIds = Array.from(
    new Set(
      rawIssues
        .filter((i) => !i.resolved && i.gift_id)
        .map((i) => String(i.gift_id))
    )
  );
  const giftStatusById = new Map<string, string>();
  if (openGiftIds.length > 0) {
    const { data: linkedGifts } = await admin
      .from("gifts")
      .select("id, status")
      .in("id", openGiftIds);
    for (const g of linkedGifts ?? []) {
      giftStatusById.set(String(g.id), String(g.status));
    }
  }

  const autoResolveIds: string[] = [];
  const reconciliationIssues = rawIssues.map((issue) => {
    const linkedStatus = issue.gift_id ? giftStatusById.get(String(issue.gift_id)) : undefined;
    if (
      !issue.resolved &&
      (linkedStatus === "confirmed" || linkedStatus === "expired")
    ) {
      autoResolveIds.push(String(issue.id));
      return {
        ...issue,
        resolved: true,
        resolution: linkedStatus === "confirmed" ? "auto_confirmed" : "auto_expired",
        gift_status: linkedStatus,
      };
    }
    return {
      ...issue,
      gift_status: linkedStatus ?? null,
    };
  });

  if (autoResolveIds.length > 0) {
    await admin
      .from("reconciliation_issues")
      .update({
        resolved: true,
        resolution: "auto_resolved",
        resolved_at: new Date().toISOString(),
      })
      .in("id", autoResolveIds);
  }

  return NextResponse.json({
    role: ctx.role,
    adminEmail: ctx.email,
    securitySoftMode: isSecuritySoftMode(),
    payouts,
    trees: treesRes.data ?? [],
    gifts: giftsRes.data ?? [],
    users: usersRes.data ?? [],
    reports: reportsRes.data ?? [],
    securityEvents: securityRes.data ?? [],
    reconciliationIssues,
    webhookLogs: webhooksRes.data ?? [],
    auditLogs: auditRes.data ?? [],
    presenceActive: presenceActiveRes.data ?? [],
    presenceBuckets: presenceBucketsRes.data ?? [],
    events: eventsRes.data ?? [],
    previousGifts: prevGiftsRes.data ?? [],
    envChecklist,
    appVersion,
  });
}

const SENSITIVE_ADMIN_ACTIONS = new Set([
  "reveal_payout_bank",
  "mark_payout_paid",
  "mark_payout_rejected",
  "refund_gift",
  "confirm_reconciliation_issue",
  "ignore_reconciliation_issue",
]);

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ctx = await requireAdminContext(req);
  if (!ctx) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = adminActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid action" },
      { status: 400 }
    );
  }

  const body = parsed.data;

  if (SENSITIVE_ADMIN_ACTIONS.has(body.action) && !ctx.hasRecentReauth) {
    return NextResponse.json(
      {
        error: "Verification code required before performing sensitive admin actions.",
        requiresReauth: true,
      },
      { status: 401 }
    );
  }

  if (body.action === "reveal_payout_bank") {
    const [{ data: payout }] = await Promise.all([
      admin
        .from("payouts")
        .select("id, bank_name, account_number, account_name")
        .eq("id", body.payoutId)
        .maybeSingle(),
      logAuditEvent({
        actorId: ctx.userId,
        actorEmail: ctx.email,
        actorRole: ctx.role,
        action: "payout_bank_revealed",
        targetType: "payout",
        targetId: body.payoutId,
        ip: ctx.ip,
      }),
    ]);

    logStructured("info", "admin.reveal_payout_bank", {
      durationMs: Date.now() - startedAt,
    });

    return NextResponse.json({ payout });
  }

  if (body.action === "mark_payout_paid") {
    const { data: payout } = await admin
      .from("payouts")
      .update({
        status: "paid",
        transfer_ref: body.transferRef.trim(),
        paid_at: new Date().toISOString(),
      })
      .eq("id", body.payoutId)
      .select("*, trees(title), users(email)")
      .maybeSingle();

    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: "payout_marked_paid",
      targetType: "payout",
      targetId: body.payoutId,
      ip: ctx.ip,
      metadata: { transferRef: body.transferRef.trim() },
    });

    const ownerEmail = Array.isArray(payout?.users)
      ? payout.users[0]?.email
      : (payout?.users as unknown as { email?: string } | null)?.email;
    const treeTitle = Array.isArray(payout?.trees)
      ? payout.trees[0]?.title
      : (payout?.trees as unknown as { title?: string } | null)?.title;
    if (ownerEmail) {
      await sendPayoutPaidEmail({
        ownerEmail,
        treeTitle: treeTitle ?? "Your Grove",
        amountKobo: payout.amount_kobo,
        transferRef: body.transferRef.trim(),
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "mark_payout_rejected") {
    const { data: payout } = await admin
      .from("payouts")
      .update({
        status: "rejected",
        rejection_reason: body.reason.trim(),
      })
      .eq("id", body.payoutId)
      .eq("status", "pending")
      .select("id, tree_id, owner_id, amount_kobo, trees(title), users(email)")
      .maybeSingle();

    if (!payout) {
      return NextResponse.json(
        { error: "Payout is not pending or was already processed." },
        { status: 409 }
      );
    }

    // Credit back to ledger so owner balance is restored
    await admin.from("ledger_entries").insert({
      tree_id: payout.tree_id,
      owner_id: payout.owner_id,
      payout_id: payout.id,
      entry_type: "owner_balance_credit",
      amount_kobo: Number(payout.amount_kobo),
      currency: "NGN",
      note: `Payout rejected: ${body.reason.trim()}`,
    });

    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: "payout_marked_rejected",
      targetType: "payout",
      targetId: body.payoutId,
      ip: ctx.ip,
      metadata: { reason: body.reason.trim() },
    });

    const ownerEmail = Array.isArray(payout?.users)
      ? payout.users[0]?.email
      : (payout?.users as unknown as { email?: string } | null)?.email;
    const treeTitle = Array.isArray(payout?.trees)
      ? payout.trees[0]?.title
      : (payout?.trees as unknown as { title?: string } | null)?.title;
    if (ownerEmail) {
      await sendPayoutRejectedEmail({
        ownerEmail,
        treeTitle: treeTitle ?? "Your Grove",
        reason: body.reason.trim(),
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "toggle_tree_active") {
    await admin.from("trees").update({ is_active: body.isActive }).eq("id", body.treeId);
    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: body.isActive ? "tree_activated" : "tree_deactivated",
      targetType: "tree",
      targetId: body.treeId,
      ip: ctx.ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "toggle_tree_frozen") {
    const result = await setTreeFrozenAsAdmin({
      admin,
      actor: { userId: ctx.userId, email: ctx.email, role: ctx.role, ip: ctx.ip },
      treeId: body.treeId,
      isFrozen: body.isFrozen,
      reason: body.reason,
      notifyOwner: body.notifyOwner ?? true,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "toggle_user_banned") {
    const result = await setUserBannedAsAdmin({
      admin,
      actor: { userId: ctx.userId, email: ctx.email, role: ctx.role, ip: ctx.ip },
      targetUserId: body.targetUserId,
      isBanned: body.isBanned,
      reason: body.reason,
      notifyOwner: body.notifyOwner ?? true,
      treeTitle: body.treeTitle,
      treeSlug: body.treeSlug,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "restore_tree") {
    const result = await restoreTreeAsAdmin({
      admin,
      actor: { userId: ctx.userId, email: ctx.email, role: ctx.role, ip: ctx.ip },
      treeId: body.treeId,
      reason: body.reason,
      endOtherActive: body.endOtherActive ?? false,
      notifyOwner: body.notifyOwner ?? false,
    });
    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          conflictTreeId: result.conflictTreeId,
          conflictTreeTitle: result.conflictTreeTitle,
          conflictTreeSlug: result.conflictTreeSlug,
        },
        { status: result.status }
      );
    }
    return NextResponse.json({
      ok: true,
      slug: result.slug,
      title: result.title,
      endedOtherTitle: result.endedOtherTitle ?? null,
    });
  }

  if (body.action === "recheck_gift") {
    const { data: giftRow } = await admin
      .from("gifts")
      .select(
        "id, tree_id, payment_ref, velv_reference, velv_transaction_id, status, amount_kobo, charge_kobo, ip_hash"
      )
      .eq("id", body.giftId)
      .maybeSingle();
    if (!giftRow) {
      return NextResponse.json({ error: "Gift not found" }, { status: 404 });
    }
    const rl = await rateLimitSliding(`gifts:velv_verify:${giftRow.id}`, 1, 10);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Please wait a few seconds before checking again." },
        { status: 429 }
      );
    }
    const outcome = await verifyAndConfirmGift({
      admin,
      gift: giftRow,
      ip: ctx.ip,
      auditAction: "gift_rechecked_admin",
      auditPath: "/api/admin",
    });
    return NextResponse.json({
      ok: true,
      verified: outcome.verified,
      status: outcome.status,
    });
  }

  if (body.action === "toggle_gift_hidden") {
    await admin.from("gifts").update({ is_hidden: body.isHidden }).eq("id", body.giftId);
    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: body.isHidden ? "gift_hidden" : "gift_unhidden",
      targetType: "gift",
      targetId: body.giftId,
      ip: ctx.ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "refund_gift") {
    const { data: gift } = await admin
      .from("gifts")
      .update({ status: "failed", is_hidden: true })
      .eq("id", body.giftId)
      .select("id, tree_id, amount_kobo, trees(owner_id)")
      .maybeSingle();

    if (gift) {
      const ownerId = Array.isArray(gift.trees)
        ? gift.trees[0]?.owner_id
        : (gift.trees as unknown as { owner_id?: string } | null)?.owner_id;
      if (ownerId) {
        await admin.from("ledger_entries").insert({
          tree_id: gift.tree_id,
          owner_id: ownerId,
          gift_id: gift.id,
          entry_type: "refund",
          amount_kobo: Number(gift.amount_kobo),
          currency: "NGN",
          note: `Admin refund: ${body.reason.trim()}`,
        });
      }
    }

    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: "gift_refunded",
      targetType: "gift",
      targetId: body.giftId,
      ip: ctx.ip,
      metadata: { reason: body.reason.trim() },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "resolve_report") {
    await admin
      .from("reports")
      .update({
        status: body.status,
        resolved_by: ctx.userId,
        resolved_at: new Date().toISOString(),
      })
      .eq("id", body.reportId);

    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: `report_${body.status}`,
      targetType: "report",
      targetId: body.reportId,
      ip: ctx.ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reopen_report") {
    const { data: beforeReport } = await admin
      .from("reports")
      .select("id, status, tree_id")
      .eq("id", body.reportId)
      .maybeSingle();

    if (!beforeReport) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    await admin
      .from("reports")
      .update({
        status: "open",
        resolved_by: null,
        resolved_at: null,
      })
      .eq("id", body.reportId);

    const nowIso = new Date().toISOString();
    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: "report_reopened",
      targetType: "report",
      targetId: body.reportId,
      ip: ctx.ip,
      metadata: {
        reason: body.reason.trim(),
        timestamp: nowIso,
        treeId: beforeReport.tree_id,
        before: { status: beforeReport.status },
        after: { status: "open" },
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "confirm_reconciliation_issue") {
    const { data: issue } = await admin
      .from("reconciliation_issues")
      .select("id, gift_id, payment_ref, actual_kobo, resolved")
      .eq("id", body.issueId)
      .maybeSingle();

    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    if (!issue.resolved && issue.payment_ref) {
      const { error: rpcErr } = await admin.rpc("confirm_gift_and_assign_slot", {
        p_payment_ref: issue.payment_ref,
        p_paid_amount_kobo: Number(issue.actual_kobo || 0),
        p_currency: "NGN",
      });
      if (rpcErr) {
        return NextResponse.json({ error: rpcErr.message }, { status: 400 });
      }
      await resolveReconciliationIssuesForGift(admin, {
        giftId: issue.gift_id,
        paymentRef: issue.payment_ref,
        resolution: "confirmed",
      });
    }
    await admin
      .from("reconciliation_issues")
      .update({
        resolved: true,
        resolution: "confirmed",
        resolved_at: new Date().toISOString(),
      })
      .eq("id", body.issueId);

    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: "reconciliation_issue_confirmed",
      targetType: "reconciliation_issue",
      targetId: body.issueId,
      ip: ctx.ip,
      metadata: { paymentRef: issue.payment_ref },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "ignore_reconciliation_issue") {
    await admin
      .from("reconciliation_issues")
      .update({
        resolved: true,
        resolution: "ignored",
        resolved_at: new Date().toISOString(),
      })
      .eq("id", body.issueId);

    await logAuditEvent({
      actorId: ctx.userId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      action: "reconciliation_issue_ignored",
      targetType: "reconciliation_issue",
      targetId: body.issueId,
      ip: ctx.ip,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unhandled action" }, { status: 400 });
}
