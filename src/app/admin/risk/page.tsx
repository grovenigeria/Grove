"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useAdminData } from "@/components/admin/AdminShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ToastProvider";
import { formatNaira } from "@/lib/security";
import {
  isRealSuspiciousPaymentEvent,
  shouldCountReconciliationIssueAsSuspicious,
} from "@/lib/reconciliation";

export default function AdminRiskPage() {
  const { data, runAction } = useAdminData();
  const { showToast } = useToast();
  const [busyIssueId, setBusyIssueId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    message: string;
    requiresReauth?: boolean;
  } | null>(null);

  const summary = useMemo(() => {
    if (!data) return null;
    const failedLogins = data.securityEvents.filter((e) =>
      e.event_type.includes("login") || e.event_type.includes("auth")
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
    const bannedUsers = data.users.filter((u) => u.is_banned);
    return {
      failedLogins,
      rateLimits,
      turnstileFails,
      suspiciousPayments,
      openNeedsReview,
      bannedUsers,
    };
  }, [data]);

  async function handleReviewAction(
    issueId: string,
    action: "confirm_reconciliation_issue" | "ignore_reconciliation_issue"
  ) {
    setBusyIssueId(issueId);
    setActionBanner(null);
    try {
      const res = (await runAction({ action, issueId })) as {
        ok?: boolean;
        error?: string;
        requiresReauth?: boolean;
      } | null;

      if (res && res.ok !== false && !res.error) {
        showToast(
          action === "confirm_reconciliation_issue"
            ? "Payment confirmed and gift updated."
            : "Payment issue marked as ignored.",
          "success"
        );
      } else {
        const msg = res?.requiresReauth
          ? "Please sign in again to continue."
          : res?.error || "Could not complete action.";
        setActionBanner({ message: msg, requiresReauth: Boolean(res?.requiresReauth) });
        showToast(msg, "error");
      }
    } finally {
      setBusyIssueId(null);
    }
  }

  if (!data || !summary) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl text-[#12372A]">Risk & Security</h1>
        <p className="text-xs font-medium text-[#111]/65">
          Failed auth attempts, rate limits, Turnstile blocks, reconciliation, reports, bans,
          and audit trail.
        </p>
      </div>

      {/* Security Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-bold uppercase text-[#111]/60">Failed Logins</div>
            <div className="mt-1 font-display text-3xl text-[#12372A] tabular-nums">
              {summary.failedLogins.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-bold uppercase text-[#111]/60">Rate-Limit Hits</div>
            <div className="mt-1 font-display text-3xl text-[#FF6B35] tabular-nums">
              {summary.rateLimits.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-bold uppercase text-[#111]/60">Turnstile Fails</div>
            <div className="mt-1 font-display text-3xl text-[#12372A] tabular-nums">
              {summary.turnstileFails.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-bold uppercase text-[#111]/60">
              Suspicious Payments
            </div>
            <div className="mt-1 font-display text-3xl text-[#D9381E] tabular-nums">
              {summary.suspiciousPayments.length + summary.openNeedsReview.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Needs Review (Payment Mismatches & Unknown Refs) */}
      <Card>
        <CardHeader>
          <CardTitle>
            Needs Review ({data.reconciliationIssues.filter((i) => !i.resolved).length})
          </CardTitle>
          <CardDescription>
            Under/overpayments, late transfers, or unknown references requiring manual action (re-auth required)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {actionBanner && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold text-[#111]">
              <span>{actionBanner.message}</span>
              {actionBanner.requiresReauth && (
                <Link
                  href="/login?redirectTo=/admin/risk"
                  className="rounded-[10px] border-[2px] border-[#111] bg-white px-3 py-1 text-xs font-bold hover:bg-[#FFE27A]"
                >
                  Sign in again
                </Link>
              )}
            </div>
          )}
          {data.reconciliationIssues.filter((i) => !i.resolved).length === 0 ? (
            <p className="py-4 text-center text-xs font-medium text-[#111]/60">
              No payments waiting for review.
            </p>
          ) : (
            data.reconciliationIssues
              .filter((i) => !i.resolved)
              .map((issue) => (
                <div
                  key={issue.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border-[1.5px] border-[#111] bg-[#FFE27A]/35 p-3.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-[#111]">
                      Ref: {issue.payment_ref} · Actual {formatNaira(issue.actual_kobo)} vs
                      Expected {formatNaira(issue.expected_kobo)}
                    </div>
                    <div className="text-[#111]/75">
                      {new Date(issue.created_at).toLocaleString()}
                      {issue.velv_reference ? ` · Velv Ref: ${issue.velv_reference}` : ""}
                      {issue.velv_transaction_id
                        ? ` · Tx ID: ${issue.velv_transaction_id}`
                        : ""}
                    </div>
                    {issue.detail && (
                      <div className="font-medium text-[#111]/80">{issue.detail}</div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {issue.gift_id && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busyIssueId === issue.id}
                        onClick={() =>
                          void handleReviewAction(
                            issue.id,
                            "confirm_reconciliation_issue"
                          )
                        }
                      >
                        {busyIssueId === issue.id ? "Working..." : "Confirm"}
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyIssueId === issue.id}
                      onClick={() =>
                        void handleReviewAction(
                          issue.id,
                          "ignore_reconciliation_issue"
                        )
                      }
                    >
                      {busyIssueId === issue.id ? "Working..." : "Ignore"}
                    </Button>
                  </div>
                </div>
              ))
          )}
        </CardContent>
      </Card>

      {/* Reports Queue */}
      <Card>
        <CardHeader>
          <CardTitle>Reports Queue ({data.reports.length})</CardTitle>
          <CardDescription>User-submitted reports on public trees</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {data.reports.length === 0 ? (
            <p className="py-4 text-center text-xs font-medium text-[#111]/60">
              No reports in queue.
            </p>
          ) : (
            data.reports.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border-[1.5px] border-[#111] bg-[#FFF6E5] p-3.5"
              >
                <div>
                  <div className="text-sm font-bold">
                    {r.trees?.title ?? "Tree"} · {r.reason}
                  </div>
                  {r.details && <div className="text-xs text-[#111]/75">{r.details}</div>}
                  <div className="mt-1">
                    <Badge variant={r.status === "open" ? "warning" : "success"}>
                      {r.status}
                    </Badge>
                  </div>
                </div>
                {r.status === "open" && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        void runAction({
                          action: "resolve_report",
                          reportId: r.id,
                          status: "resolved",
                        })
                      }
                    >
                      Resolve
                    </Button>
                    <Button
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
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Reconciliation & Banned List */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              Reconciliation Issues ({data.reconciliationIssues.length})
            </CardTitle>
            <CardDescription>Payment gateway vs ledger mismatches</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.reconciliationIssues.length === 0 ? (
              <p className="py-4 text-center text-xs font-medium text-[#111]/60">
                All confirmed gifts match the payment provider.
              </p>
            ) : (
              data.reconciliationIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="flex flex-wrap items-center justify-between rounded-[12px] border border-[#111]/20 bg-[#FF6B35]/15 px-3 py-2 text-xs font-bold"
                >
                  <span>
                    {issue.payment_ref} · {issue.issue_type}
                  </span>
                  <span>{issue.detail}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Banned Accounts ({summary.bannedUsers.length})</CardTitle>
            <CardDescription>Users blocked from creating trees or payouts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {summary.bannedUsers.length === 0 ? (
              <p className="py-4 text-center text-xs font-medium text-[#111]/60">
                No banned accounts.
              </p>
            ) : (
              summary.bannedUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-[12px] border border-[#111]/20 bg-[#FFF6E5] px-3 py-2 text-xs font-bold"
                >
                  <span>{u.email}</span>
                  <Badge variant="danger">Banned</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Security Events & Audit Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Security Events ({data.securityEvents.length})</CardTitle>
            <CardDescription>Recent auth, rate-limit, and webhook alerts</CardDescription>
          </CardHeader>
          <CardContent className="max-h-80 space-y-1.5 overflow-y-auto">
            {data.securityEvents.length === 0 ? (
              <p className="py-4 text-center text-xs font-medium text-[#111]/60">
                No security events recorded.
              </p>
            ) : (
              data.securityEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-[10px] border border-[#111]/15 px-3 py-2 text-xs"
                >
                  <div>
                    <Badge
                      variant={
                        ev.severity === "high" || ev.severity === "critical"
                          ? "danger"
                          : "warning"
                      }
                      className="mr-2"
                    >
                      {ev.severity}
                    </Badge>
                    <span className="font-bold">{ev.event_type}</span>
                    {ev.path ? <span className="ml-1 opacity-65">({ev.path})</span> : null}
                  </div>
                  <span className="opacity-60 tabular-nums">
                    {new Date(ev.created_at).toLocaleTimeString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Audit Log ({data.auditLogs.length})</CardTitle>
            <CardDescription>Immutable admin action trail</CardDescription>
          </CardHeader>
          <CardContent className="max-h-80 space-y-1.5 overflow-y-auto">
            {data.auditLogs.length === 0 ? (
              <p className="py-4 text-center text-xs font-medium text-[#111]/60">
                No audit entries yet.
              </p>
            ) : (
              data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#111]/15 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold">{log.action}</span> ·{" "}
                    <span>{log.actor_email ?? "system"}</span>
                  </div>
                  <span className="opacity-65 tabular-nums">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
