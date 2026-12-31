import { logStructured } from "@/lib/logger";

const FROM_EMAIL = process.env.EMAIL_FROM || "Grove <noreply@grove.gifts>";

async function sendViaResend(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    logStructured("info", "email_fallback_console", {
      subject: params.subject,
      hasResendKey: false,
    });
    return;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });
    if (!res.ok) {
      logStructured("warn", "email_resend_failed", { status: res.status });
    }
  } catch (err) {
    logStructured("warn", "email_resend_error", { error: String(err) });
  }
}

function wrapGroveHtml(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#FFF6E5;font-family:system-ui,-apple-system,sans-serif;color:#111;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:2.5px solid #111;border-radius:20px;padding:28px;">
    <div style="font-weight:800;font-size:22px;color:#12372A;margin-bottom:16px;">Grove</div>
    <h1 style="font-size:22px;margin:0 0 12px 0;color:#12372A;">${title}</h1>
    <div style="font-size:15px;line-height:1.55;color:#111;">${bodyHtml}</div>
    <hr style="border:none;border-top:2px solid #eee;margin:24px 0 12px 0;" />
    <p style="font-size:12px;color:#666;margin:0;">Collect gifts, donations and contributions with one link. grove.ng</p>
  </div>
</body>
</html>`;
}

export async function sendGiftReceivedEmail(params: {
  ownerEmail: string;
  treeTitle: string;
  treeSlug: string;
  giverName: string;
  message?: string | null;
}) {
  const treeUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://grove.gifts"}/${params.treeSlug}`;
  const safeWish = params.message
    ? `<blockquote style="margin:12px 0;padding:12px 14px;background:#FFF6E5;border-left:4px solid #FF6B35;border-radius:8px;">"${params.message}"</blockquote>`
    : "";
  await sendViaResend({
    to: params.ownerEmail,
    subject: `New gift on ${params.treeTitle} from ${params.giverName}`,
    html: wrapGroveHtml(
      `New gift from ${params.giverName}`,
      `<p><strong>${params.giverName}</strong> just hung an ornament on <strong>${params.treeTitle}</strong>.</p>
      ${safeWish}
      <p><a href="${treeUrl}" style="display:inline-block;padding:10px 18px;background:#FF6B35;color:#111;font-weight:700;text-decoration:none;border:2px solid #111;border-radius:12px;">Open your tree</a></p>`
    ),
    text: `${params.giverName} hung a new gift on ${params.treeTitle}. View it at ${treeUrl}`,
  });
}

export async function sendPayoutPaidEmail(params: {
  ownerEmail: string;
  treeTitle: string;
  amountKobo: number;
  transferRef: string;
}) {
  const naira = `₦${(params.amountKobo / 100).toLocaleString("en-NG")}`;
  await sendViaResend({
    to: params.ownerEmail,
    subject: `Your Grove payout of ${naira} is on the way`,
    html: wrapGroveHtml(
      "Payout sent",
      `<p>Your payout of <strong>${naira}</strong> for <strong>${params.treeTitle}</strong> has been processed.</p>
      <p>Reference: <code>${params.transferRef}</code></p>`
    ),
    text: `Your Grove payout of ${naira} for ${params.treeTitle} was sent. Ref: ${params.transferRef}`,
  });
}

export async function sendPayoutRejectedEmail(params: {
  ownerEmail: string;
  treeTitle: string;
  reason: string;
}) {
  await sendViaResend({
    to: params.ownerEmail,
    subject: `Update on your payout request for ${params.treeTitle}`,
    html: wrapGroveHtml(
      "Payout needs attention",
      `<p>Your payout request for <strong>${params.treeTitle}</strong> could not be completed.</p>
      <p><strong>Reason:</strong> ${params.reason}</p>
      <p>Your balance remains safely in your Grove ledger.</p>`
    ),
    text: `Payout request for ${params.treeTitle} was declined: ${params.reason}`,
  });
}

export async function sendBankChangeNoticeEmail(params: {
  email: string;
  bankName: string;
  accountLast4: string;
  cooldownHours: number;
}) {
  await sendViaResend({
    to: params.email,
    subject: "Security notice: Payout bank account updated",
    html: wrapGroveHtml(
      "Bank details updated",
      `<p>Your Grove payout bank account was updated to <strong>${params.bankName}</strong> ending in <strong>${params.accountLast4}</strong>.</p>
      <p>For your protection, payouts are paused for <strong>${params.cooldownHours} hours</strong>. If this wasn't you, contact support immediately.</p>`
    ),
    text: `Your Grove payout bank was updated to ${params.bankName} (****${params.accountLast4}). Payouts held for ${params.cooldownHours}h.`,
  });
}

export async function sendWelcomeEmail(params: { email: string; name?: string }) {
  await sendViaResend({
    to: params.email,
    subject: "Welcome to Grove",
    html: wrapGroveHtml(
      `Welcome${params.name ? `, ${params.name}` : ""}!`,
      `<p>Your Grove account is ready. Plant your first tree in seconds and share your link anywhere.</p>`
    ),
    text: "Welcome to Grove! Plant your first tree at /new.",
  });
}

export async function sendSecuritySignInAlertEmail(params: {
  email: string;
  ipMasked: string;
  userAgent: string;
}) {
  await sendViaResend({
    to: params.email,
    subject: "New sign-in to your Grove account",
    html: wrapGroveHtml(
      "New sign-in detected",
      `<p>Someone signed in to your Grove account.</p>
      <p>IP: ${params.ipMasked}<br/>Device: ${params.userAgent.slice(0, 80)}</p>`
    ),
    text: `New sign-in to your Grove account from ${params.ipMasked}.`,
  });
}

export async function sendNewsletterConfirmEmail(params: {
  email: string;
  confirmUrl: string;
}) {
  await sendViaResend({
    to: params.email,
    subject: "Confirm your Grove newsletter subscription",
    html: wrapGroveHtml(
      "Confirm your email",
      `<p>Tap the button below to confirm you want new tree themes and product updates from Grove (one email a month, max).</p>
      <p><a href="${params.confirmUrl}" style="display:inline-block;padding:10px 18px;background:#12372A;color:#FFF6E5;font-weight:700;text-decoration:none;border:2px solid #111;border-radius:12px;">Confirm subscription</a></p>
      <p style="font-size:12px;color:#666;">If you didn&apos;t ask for this, you can safely ignore this email.</p>`
    ),
    text: `Confirm your Grove newsletter subscription: ${params.confirmUrl}`,
  });
}

export async function sendPasswordChangedEmail(params: { email: string }) {
  await sendViaResend({
    to: params.email,
    subject: "Your Grove password was changed",
    html: wrapGroveHtml(
      "Password changed",
      `<p>Your Grove account password was just updated and other active sessions were signed out.</p>
      <p>If you didn&apos;t make this change, reset your password immediately or reply to this email.</p>`
    ),
    text: "Your Grove account password was just updated and other sessions were signed out.",
  });
}

export async function sendEmailChangeAlertEmail(params: {
  oldEmail: string;
  newEmailMasked: string;
}) {
  await sendViaResend({
    to: params.oldEmail,
    subject: "Security notice: Email change requested on Grove",
    html: wrapGroveHtml(
      "Email change requested",
      `<p>A request was made to change your Grove account email to <strong>${params.newEmailMasked}</strong>.</p>
      <p>If this wasn&apos;t you, change your password immediately.</p>`
    ),
    text: `A request was made to change your Grove email to ${params.newEmailMasked}.`,
  });
}

export async function sendContactNotificationEmail(params: {
  name: string;
  email: string;
  message: string;
}) {
  const supportTo = process.env.SUPPORT_EMAIL || "support@grove.gifts";
  await sendViaResend({
    to: supportTo,
    subject: `Grove contact form: ${params.name}`,
    html: wrapGroveHtml(
      `Message from ${params.name}`,
      `<p><strong>Email:</strong> ${params.email}</p><p>${params.message}</p>`
    ),
    text: `From ${params.name} (${params.email}): ${params.message}`,
  });
}

export async function sendTreeModerationEmail(params: {
  ownerEmail: string;
  treeTitle: string;
  treeSlug: string;
  event: "frozen" | "unfrozen" | "banned" | "unbanned" | "restored";
  reason: string;
}) {
  const labels: Record<typeof params.event, { subject: string; heading: string; body: string }> = {
    frozen: {
      subject: `Your Grove page "${params.treeTitle}" has been frozen`,
      heading: "Page frozen",
      body: `Your Grove page <strong>${params.treeTitle}</strong> has been temporarily frozen by our trust &amp; safety team.`,
    },
    unfrozen: {
      subject: `Your Grove page "${params.treeTitle}" has been unfrozen`,
      heading: "Page unfrozen",
      body: `Good news — your Grove page <strong>${params.treeTitle}</strong> is active again.`,
    },
    banned: {
      subject: `Your Grove account has been suspended`,
      heading: "Account suspended",
      body: `Your Grove account associated with <strong>${params.treeTitle}</strong> has been suspended.`,
    },
    unbanned: {
      subject: `Your Grove account has been restored`,
      heading: "Account restored",
      body: `Your Grove account associated with <strong>${params.treeTitle}</strong> has been restored.`,
    },
    restored: {
      subject: `Your Grove page "${params.treeTitle}" has been restored`,
      heading: "Page restored",
      body: `Your Grove page <strong>${params.treeTitle}</strong> has been restored and is live again.`,
    },
  };

  const copy = labels[params.event];
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "https://www.grove.ng").replace(/\/+$/, "");
  const pageUrl = `${baseUrl}/${params.treeSlug}`;

  await sendViaResend({
    to: params.ownerEmail,
    subject: copy.subject,
    html: wrapGroveHtml(
      copy.heading,
      `<p>${copy.body}</p>
      <p><strong>Reason:</strong> ${params.reason}</p>
      ${
        params.event === "restored" || params.event === "unfrozen" || params.event === "unbanned"
          ? `<p><a href="${pageUrl}" style="display:inline-block;padding:10px 18px;background:#FF6B35;color:#111;font-weight:700;text-decoration:none;border:2px solid #111;border-radius:12px;">View your page</a></p>`
          : ""
      }`
    ),
    text: `${copy.heading}: ${params.treeTitle}. Reason: ${params.reason}`,
  });
}
