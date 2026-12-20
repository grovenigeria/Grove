import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

const SENSITIVE_KEYS = new Set([
  "authorization",
  "secret",
  "token",
  "password",
  "account_number",
  "email",
  "paystack_secret_key",
  "supabase_service_role_key",
]);

function redactObject(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      out[k] = "[REDACTED]";
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = redactObject(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(`grove_ip:${ip}`).digest("hex").slice(0, 24);
}

export function logStructured(
  level: "info" | "warn" | "error",
  event: string,
  meta: Record<string, unknown> = {}
) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    requestId: crypto.randomUUID(),
    ...redactObject(meta),
  };
  const line = JSON.stringify(payload);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export async function logSecurityEvent(params: {
  eventType: string;
  severity?: "low" | "medium" | "high" | "critical";
  ip?: string | null;
  path?: string;
  detail?: string | Record<string, unknown>;
}) {
  const detailObj =
    typeof params.detail === "string" ? { message: params.detail } : (params.detail ?? {});

  logStructured("warn", `security.${params.eventType}`, {
    severity: params.severity ?? "medium",
    path: params.path,
    ...detailObj,
  });

  const admin = createAdminClient();
  if (!admin) return;
  await admin.from("security_events").insert({
    event_type: params.eventType,
    severity: params.severity ?? "medium",
    ip_hash: params.ip ? hashIp(params.ip) : null,
    path: params.path ?? null,
    detail: redactObject(detailObj),
  });
}

export async function logAuditEvent(params: {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  ip?: string;
  metadata?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  if (!admin) return;
  await admin.from("audit_logs").insert({
    actor_id: params.actorId ?? null,
    actor_email: params.actorEmail ?? null,
    actor_role: params.actorRole ?? null,
    action: params.action,
    target_type: params.targetType ?? null,
    target_id: params.targetId ?? null,
    ip_hash: params.ip ? hashIp(params.ip) : null,
    metadata: redactObject(params.metadata ?? {}),
  });
}
