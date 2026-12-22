import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(process.cwd(), ".env.local"));

const EXPECTED_SCHEMA = {
  users: [
    "id",
    "email",
    "display_name",
    "bank_code",
    "bank_name",
    "account_number",
    "account_name",
    "bank_updated_at",
    "payout_cooldown_until",
    "is_banned",
    "created_at",
  ],
  profiles: ["id", "email", "display_name", "role", "is_banned", "created_at"],
  trees: [
    "id",
    "owner_id",
    "slug",
    "title",
    "purpose",
    "theme",
    "mode",
    "box_price_kobo",
    "max_boxes_per_gift",
    "goal_amount_kobo",
    "is_amounts_public",
    "is_active",
    "is_frozen",
    "deleted_at",
    "created_at",
  ],
  gift_tiers: ["id", "tree_id", "label", "amount_kobo", "ornament_type", "sort_order"],
  gifts: [
    "id",
    "tree_id",
    "tier_id",
    "giver_name",
    "is_anonymous",
    "message",
    "amount_kobo",
    "unit_amount_kobo",
    "quantity",
    "currency",
    "fee_kobo",
    "charge_kobo",
    "cover_fee",
    "ornament_type",
    "payment_ref",
    "status",
    "is_hidden",
    "slot_index",
    "ip_hash",
    "created_at",
  ],
  payouts: [
    "id",
    "tree_id",
    "owner_id",
    "amount_kobo",
    "bank_name",
    "account_number",
    "account_name",
    "status",
    "transfer_ref",
    "rejection_reason",
    "paid_at",
    "created_at",
  ],
  ledger_entries: [
    "id",
    "tree_id",
    "owner_id",
    "gift_id",
    "payout_id",
    "entry_type",
    "amount_kobo",
    "currency",
    "note",
    "created_at",
  ],
  security_events: ["id", "event_type", "severity", "ip_hash", "path", "detail", "created_at"],
  audit_logs: [
    "id",
    "actor_id",
    "actor_email",
    "actor_role",
    "action",
    "target_type",
    "target_id",
    "ip_hash",
    "metadata",
    "created_at",
  ],
  reconciliation_issues: [
    "id",
    "payment_ref",
    "tree_id",
    "gift_id",
    "issue_type",
    "expected_kobo",
    "actual_kobo",
    "detail",
    "resolved",
    "created_at",
  ],
  reports: [
    "id",
    "tree_id",
    "reason",
    "details",
    "reporter_ip_hash",
    "status",
    "resolved_by",
    "resolved_at",
    "created_at",
  ],
  webhook_logs: [
    "id",
    "provider",
    "event_type",
    "payment_ref",
    "status",
    "payload",
    "error_message",
    "created_at",
  ],
  presence_events: ["id", "session_id", "path", "surface", "created_at"],
  presence_minute_buckets: [
    "bucket_minute",
    "concurrent_sessions",
    "gift_link_sessions",
    "marketing_sessions",
  ],
  events: ["id", "event_name", "session_id", "path", "referrer", "device_type", "country", "created_at"],
  contact_messages: ["id", "name", "email", "message", "created_at"],
  newsletter_subscribers: ["id", "email", "confirmed", "confirm_token", "confirmed_at", "created_at"],
};

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
  }

  if (serviceKey.startsWith("sb_publishable_")) {
    console.error(
      "ERROR: SUPABASE_SERVICE_ROLE_KEY is set to a publishable key (sb_publishable_...). Replace it with your service_role / secret key from Supabase Project Settings -> API."
    );
    process.exit(1);
  }
  if (serviceKey.includes(".")) {
    try {
      const payload = JSON.parse(
        Buffer.from(serviceKey.split(".")[1], "base64url").toString("utf8")
      );
      if (payload.role && payload.role !== "service_role") {
        console.error(
          `ERROR: SUPABASE_SERVICE_ROLE_KEY has JWT role "${payload.role}" instead of "service_role". Replace it with the service_role key from Supabase Project Settings -> API.`
        );
        process.exit(1);
      }
    } catch {
      // Non-JWT secret format
    }
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Try get_schema_columns() RPC first, fallback to direct probe per table
  const { data: rpcRows, error: rpcErr } = await supabase.rpc("get_schema_columns");

  if (!rpcErr && Array.isArray(rpcRows)) {
    const present = new Set(rpcRows.map((r) => `${r.table_name}.${r.column_name}`));
    const missing = [];
    for (const [table, cols] of Object.entries(EXPECTED_SCHEMA)) {
      for (const col of cols) {
        if (!present.has(`${table}.${col}`)) {
          missing.push(`${table}.${col}`);
        }
      }
    }
    if (missing.length > 0) {
      console.error("Missing columns in Supabase schema:");
      for (const item of missing) console.error(`  - ${item}`);
      process.exit(1);
    }
    console.log(
      `Schema check passed: all ${Object.values(EXPECTED_SCHEMA).flat().length} columns across ${Object.keys(EXPECTED_SCHEMA).length} tables exist.`
    );
    const { error: treesPermErr } = await supabase.from("trees").select("id").limit(1);
    if (treesPermErr) {
      console.error(`Permission check failed on trees: ${treesPermErr.message}`);
      process.exit(1);
    }
    return;
  }

  // Fallback: probe each table's columns via PostgREST select
  const missing = [];
  for (const [table, cols] of Object.entries(EXPECTED_SCHEMA)) {
    const { error } = await supabase.from(table).select(cols.join(",")).limit(1);
    if (error) {
      missing.push(`${table}: ${error.message}`);
    }
  }
  if (missing.length > 0) {
    console.error("Schema check failed (run supabase/migrations/0003_fix_schema.sql first):");
    for (const m of missing) console.error(`  - ${m}`);
    process.exit(1);
  }
  console.log("Schema check passed via table probes.");
}

main();
