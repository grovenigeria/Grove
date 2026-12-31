"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { AdminPageHeader, useAdminData } from "@/components/admin/AdminShell";
import {
  AdminButton,
  AdminCard,
  AdminCardContent,
  AdminCardDescription,
  AdminCardHeader,
  AdminCardTitle,
  AdminEmptyState,
  StatusChip,
} from "@/components/admin/ui";
import { useToast } from "@/components/ToastProvider";
import { formatNaira } from "@/lib/security";
import {
  isRealSuspiciousPaymentEvent,
  shouldCountReconciliationIssueAsSuspicious,
} from "@/lib/reconciliation";
import {
  TreeModerationDialog,
  TreeStateChip,
  type TreeModerationAction,
} from "@/components/admin/TreeModerationDialog";

export default function AdminRiskPage() {
  const { data, runAction } = useAdminData();
  const { showToast } = useToast();
  const [busyIssueId, setBusyIssueId] = useState<string | null>(null);
  const [reviewTab, setReviewTab] = useState<"open" | "resolved">("open");
  const [reportTab, setReportTab] = useState<"open" | "resolved">("open");
  const [moderationAction, setModerationAction] = useState<TreeModerationAction | null>(null);

  const summary = useMemo(() => {
    if (!data) return null;
    const failedLogins = data.securityEvents.filter(
      (e) => e.event_type.includes("login") || e.event_type.includes("auth")
    );
    const rateLimits = data.securityEvents.filter((e) =>
      e.event_type.includes("rate_limit")
    );
    const turnstileFails = data.securityEvents.filter((e) =>
      e.event_type.includes("turnstile")
    );
    const suspiciousPayments = data.securityEvents.filter((e) =>
      isRealSuspiciousPaymentEvent(e.event_type)
    );
    const openNeedsReview = data.reconciliationIssues.filter((i) =>
      shouldCountReconciliationIssueAsSuspicious(i)
    );
    const resolvedIssues = data.reconciliationIssues.filter((i) => i.resolved);
    const bannedUsers = data.users.filter((u) => u.is_banned);
    return {
      failedLogins,
      rateLimits,
      turnstileFails,
      suspiciousPayments,
      openNeedsReview,
      resolvedIssues,
      bannedUsers,
    };
  }, [data]);

  async function handleReviewAction(
    issueId: string,
    action: "confirm_reconciliation_issue" | "ignore_reconciliation_issue"
  ) {
    setBusyIssueId(issueId);
    try {
      const res = (await runAction({ action, issueId })) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (res && res.ok !== false && !res.error) {
        showToast(
          action === "confirm_reconciliation_issue"
            ? "Payment confirmed and gift updated."
            : "Payment issue marked as resolved.",
          "success"
        );
      } else {
        showToast(res?.error || "Could not complete action.", "error");
      }
    } finally {
      setBusyIssueId(null);
    }
  }

  if (!data || !summary) return null;

  const displayedIssues =
    reviewTab === "open" ? summary.openNeedsReview : summary.resolvedIssues;
  const openReportsCount = data.reports.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Risk & Security"
        description="Failed auth attempts, rate limits, Turnstile blocks, payment reconciliation, reports, bans, and audit trail."
      />

      {/* Security Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AdminCard>
          <AdminCardContent className="p-4">
            <div className="text-xs font-medium text-[#111]/60">Failed Logins</div>
            <div className="mt-1 font-display text-2xl text-[#12372A] tabular-nums sm:text-3xl">
              {summary.failedLogins.length}
            </div>
          </AdminCardContent>
        </AdminCard>
        <AdminCard>
          <AdminCardContent className="p-4">
            <div className="text-xs font-medium text-[#111]/60">Rate-Limit Hits</div>
            <div className="mt-1 font-display text-2xl text-[#B83B12] tabular-nums sm:text-3xl">
              {summary.rateLimits.length}
            </div>
          </AdminCardContent>
        </AdminCard>
        <AdminCard>
          <AdminCardContent className="p-4">
            <div className="text-xs font-medium text-[#111]/60">Turnstile Fails</div>
            <div className="mt-1 font-display text-2xl text-[#12372A] tabular-nums sm:text-3xl">
              {summary.turnstileFails.length}
            </div>
          </AdminCardContent>
        </AdminCard>
        <AdminCard>
          <AdminCardContent className="p-4">
            <div className="text-xs font-medium text-[#111]/60">
              Suspicious Payments
            </div>
            <div className="mt-1 font-display text-2xl text-[#B91C1C] tabular-nums sm:text-3xl">
              {summary.suspiciousPayments.length + summary.openNeedsReview.length}
            </div>
          </AdminCardContent>
        </AdminCard>
      </div>

      {/* Needs Review (Payment Mismatches & Unknown Refs) */}
      <AdminCard>
        <AdminCardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <AdminCardTitle>Needs Review</AdminCardTitle>
              <StatusChip
                variant={summary.openNeedsReview.length > 0 ? "danger" : "neutral"}
              >
                {summary.openNeedsReview.length} open
              </StatusChip>
            </div>
            <AdminCardDescription>
              Under/overpayments, late transfers, or unknown references. Confirmed and expired
              gifts auto-resolve.
            </AdminCardDescription>
          </div>

          <div
            role="tablist"
            aria-label="Needs review filter"
            className="inline-flex self-start rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={reviewTab === "open"}
              onClick={() => setReviewTab("open")}
              className={`min-h-[36px] sm:min-h-[30px] rounded-[8px] px-3 text-xs font-semibold transition-colors cursor-pointer ${
                reviewTab === "open"
                  ? "bg-white text-[#12372A] shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                  : "text-[#111]/65 hover:text-[#111]"
              }`}
            >
              Open ({summary.openNeedsReview.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reviewTab === "resolved"}
              onClick={() => setReviewTab("resolved")}
              className={`min-h-[36px] sm:min-h-[30px] rounded-[8px] px-3 text-xs font-semibold transition-colors cursor-pointer ${
                reviewTab === "resolved"
                  ? "bg-white text-[#12372A] shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                  : "text-[#111]/65 hover:text-[#111]"
              }`}
            >
              Resolved ({summary.resolvedIssues.length})
            </button>
          </div>
        </AdminCardHeader>

        <AdminCardContent className="space-y-3">
          {displayedIssues.length === 0 ? (
            <AdminEmptyState
              icon={CheckCircle2}
              title={
                reviewTab === "open"
                  ? "No payments waiting for review"
                  : "No resolved payment issues yet"
              }
              description={
                reviewTab === "open"
                  ? "Confirmed, expired, pending, and abandoned gifts never clutter this queue."
                  : "Resolved or auto-confirmed issues will appear here."
              }
            />
          ) : (
            displayedIssues.map((issue) => (
              <div
                key={issue.id}
                className="flex flex-col gap-3 rounded-[12px] border border-[#E5DDD0] bg-[#FAF6EE]/65 p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#111] break-all">
                      Ref: {issue.payment_ref}
                    </span>
                    <StatusChip variant={issue.resolved ? "success" : "warning"}>
                      {issue.resolved ? issue.resolution || "resolved" : issue.issue_type}
                    </StatusChip>
                  </div>
                  <div className="font-medium text-[#111]/85 tabular-nums">
                    Actual {formatNaira(issue.actual_kobo)} vs Expected{" "}
                    {formatNaira(issue.expected_kobo)}
                  </div>
                  <div className="text-[#111]/60">
                    {new Date(issue.created_at).toLocaleString()}
                    {issue.velv_reference ? ` · Velv Ref: ${issue.velv_reference}` : ""}
                    {issue.velv_transaction_id
                      ? ` · Tx ID: ${issue.velv_transaction_id}`
                      : ""}
                  </div>
                  {issue.detail && (
                    <div className="text-[#111]/75">{issue.detail}</div>
                  )}
                </div>

                {!issue.resolved && (
                  <div className="flex flex-wrap gap-2">
                    {issue.gift_id && (
                      <AdminButton
                        type="button"
                        size="sm"
                        variant="primary"
                        loading={busyIssueId === issue.id}
                        disabled={busyIssueId === issue.id}
                        onClick={() =>
                          void handleReviewAction(
                            issue.id,
                            "confirm_reconciliation_issue"
                          )
                        }
                      >
                        Confirm
                      </AdminButton>
                    )}
                    <AdminButton
                      type="button"
                      size="sm"
                      variant="outline"
                      loading={busyIssueId === issue.id}
                      disabled={busyIssueId === issue.id}
                      onClick={() =>
                        void handleReviewAction(
                          issue.id,
                          "ignore_reconciliation_issue"
                        )
                      }
                    >
                      Ignore
                    </AdminButton>
                  </div>
                )}
              </div>
            ))
          )}
        </AdminCardContent>
      </AdminCard>

      {/* Reports Queue */}
      <AdminCard>
        <AdminCardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <AdminCardTitle>Reports Queue</AdminCardTitle>
              <StatusChip variant={openReportsCount > 0 ? "warning" : "neutral"}>
                {openReportsCount} open
              </StatusChip>
            </div>
            <AdminCardDescription>
              User-submitted reports — freeze, ban, restore ended trees, or reopen resolved reports
            </AdminCardDescription>
          </div>
          <div
            role="tablist"
            aria-label="Filter reports"
            className="inline-flex rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={reportTab === "open"}
              onClick={() => setReportTab("open")}
              className={`min-h-[36px] sm:min-h-[30px] rounded-[8px] px-3 text-xs font-semibold transition-colors cursor-pointer ${
                reportTab === "open"
                  ? "bg-white text-[#12372A] shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                  : "text-[#111]/65 hover:text-[#111]"
              }`}
            >
              Open ({openReportsCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reportTab === "resolved"}
              onClick={() => setReportTab("resolved")}
              className={`min-h-[36px] sm:min-h-[30px] rounded-[8px] px-3 text-xs font-semibold transition-colors cursor-pointer ${
                reportTab === "resolved"
                  ? "bg-white text-[#12372A] shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                  : "text-[#111]/65 hover:text-[#111]"
              }`}
            >
              Resolved ({data.reports.filter((r) => r.status !== "open").length})
            </button>
          </div>
        </AdminCardHeader>
        <AdminCardContent className="space-y-3">
          {(() => {
            const visibleReports = data.reports.filter((r) =>
              reportTab === "open" ? r.status === "open" : r.status !== "open"
            );
            if (visibleReports.length === 0) {
              return (
                <AdminEmptyState
                  icon={ShieldCheck}
                  title={
                    reportTab === "open"
                      ? "No open reports"
                      : "No resolved reports yet"
                  }
                  description="User-submitted reports will appear here for review."
                />
              );
            }
            return visibleReports.map((r) => {
              const tree = r.trees;
              const treeTitle = tree?.title ?? "Tree";
              const isEnded = Boolean(tree?.deleted_at || tree?.is_active === false);
              const ownerId = tree?.users?.id || tree?.owner_id;
              const isBanned = Boolean(tree?.users?.is_banned);
              const isFrozen = Boolean(tree?.is_frozen);

              return (
                <div
                  key={r.id}
                  className="flex flex-col gap-3 rounded-[12px] border border-[#E5DDD0] bg-[#FAF6EE]/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#111]">
                        {treeTitle} · {r.reason}
                      </span>
                      <StatusChip variant={r.status === "open" ? "warning" : "success"}>
                        {r.status}
                      </StatusChip>
                      {tree && <TreeStateChip tree={tree} />}
                    </div>
                    {tree?.slug && (
                      <div className="text-xs text-[#111]/60">
                        grove.ng/{tree.slug}
                        {tree.users?.email ? ` · ${tree.users.email}` : ""}
                      </div>
                    )}
                    {r.details && (
                      <div className="text-xs text-[#111]/70">{r.details}</div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <AdminButton
                      type="button"
                      size="sm"
                      variant={isFrozen ? "secondary" : "destructive"}
                      onClick={() =>
                        setModerationAction({
                          kind: "freeze",
                          treeId: r.tree_id,
                          treeTitle,
                          nextFrozen: !isFrozen,
                        })
                      }
                    >
                      {isFrozen ? "Unfreeze" : "Freeze"}
                    </AdminButton>
                    {ownerId && (
                      <AdminButton
                        type="button"
                        size="sm"
                        variant={isBanned ? "secondary" : "outline"}
                        onClick={() =>
                          setModerationAction({
                            kind: "ban",
                            targetUserId: ownerId,
                            treeTitle,
                            treeSlug: tree?.slug,
                            nextBanned: !isBanned,
                          })
                        }
                      >
                        {isBanned ? "Unban" : "Ban"}
                      </AdminButton>
                    )}
                    {isEnded && (
                      <AdminButton
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          setModerationAction({
                            kind: "restore",
                            treeId: r.tree_id,
                            treeTitle,
                          })
                        }
                      >
                        Restore tree
                      </AdminButton>
                    )}
                    {r.status === "open" ? (
                      <>
                        <AdminButton
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            void runAction({
                              action: "resolve_report",
                              reportId: r.id,
                              status: "resolved",
                            })
                          }
                        >
                          Resolve
                        </AdminButton>
                        <AdminButton
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void runAction({
                              action: "resolve_report",
                              reportId: r.id,
                              status: "dismissed",
                            })
                          }
                        >
                          Dismiss
                        </AdminButton>
                      </>
                    ) : (
                      <AdminButton
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setModerationAction({
                            kind: "reopen_report",
                            reportId: r.id,
                            treeTitle,
                          })
                        }
                      >
                        Reopen
                      </AdminButton>
                    )}
                  </div>
                </div>
              );
            });
          })()}
        </AdminCardContent>
      </AdminCard>

      {/* Banned Accounts & Security Events */}
      <div className="grid gap-6 lg:grid-cols-2">
        <AdminCard>
          <AdminCardHeader>
            <div className="flex items-center gap-2">
              <AdminCardTitle>Banned Accounts</AdminCardTitle>
              <StatusChip variant="neutral">{summary.bannedUsers.length}</StatusChip>
            </div>
            <AdminCardDescription>
              Users blocked from creating trees or payouts
            </AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent className="space-y-2">
            {summary.bannedUsers.length === 0 ? (
              <AdminEmptyState
                icon={ShieldCheck}
                title="No banned accounts"
              />
            ) : (
              summary.bannedUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E5DDD0] bg-[#FAF6EE]/50 px-3.5 py-2.5 text-xs font-medium"
                >
                  <span className="truncate">{u.email}</span>
                  <StatusChip variant="danger">Banned</StatusChip>
                </div>
              ))
            )}
          </AdminCardContent>
        </AdminCard>

        <AdminCard>
          <AdminCardHeader>
            <div className="flex items-center gap-2">
              <AdminCardTitle>Security Events</AdminCardTitle>
              <StatusChip variant="neutral">{data.securityEvents.length}</StatusChip>
            </div>
            <AdminCardDescription>
              Recent auth, rate-limit, and webhook alerts
            </AdminCardDescription>
          </AdminCardHeader>
          <AdminCardContent className="max-h-80 space-y-2 overflow-y-auto">
            {data.securityEvents.length === 0 ? (
              <AdminEmptyState
                icon={ShieldAlert}
                title="No security events recorded"
              />
            ) : (
              data.securityEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E5DDD0] px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <StatusChip
                      variant={
                        ev.severity === "high" || ev.severity === "critical"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {ev.severity}
                    </StatusChip>
                    <span className="font-semibold text-[#111] truncate">
                      {ev.event_type}
                    </span>
                    {ev.path ? (
                      <span className="text-[#111]/60 truncate">({ev.path})</span>
                    ) : null}
                  </div>
                  <span className="text-[#111]/55 tabular-nums">
                    {new Date(ev.created_at).toLocaleTimeString()}
                  </span>
                </div>
              ))
            )}
          </AdminCardContent>
        </AdminCard>
      </div>

      {/* Audit Log */}
      <AdminCard>
        <AdminCardHeader>
          <div className="flex items-center gap-2">
            <AdminCardTitle>Audit Log</AdminCardTitle>
            <StatusChip variant="neutral">{data.auditLogs.length}</StatusChip>
          </div>
          <AdminCardDescription>Immutable admin action trail</AdminCardDescription>
        </AdminCardHeader>
        <AdminCardContent className="max-h-80 space-y-2 overflow-y-auto">
          {data.auditLogs.length === 0 ? (
            <AdminEmptyState title="No audit entries yet" />
          ) : (
            data.auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E5DDD0] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[#111]">{log.action}</span>
                  <span className="text-[#111]/60">
                    {" "}
                    · {log.actor_email ?? "system"}
                  </span>
                </div>
                <span className="text-[#111]/55 tabular-nums">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </AdminCardContent>
      </AdminCard>
      <TreeModerationDialog
        action={moderationAction}
        onClose={() => setModerationAction(null)}
        runAction={runAction}
      />
    </div>
  );
}
