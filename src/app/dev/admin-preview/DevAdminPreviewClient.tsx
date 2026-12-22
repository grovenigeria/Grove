"use client";

import { useState } from "react";
import { AdminShell, type AdminDataset } from "@/components/admin/AdminShell";
import AdminOverviewPage from "@/app/admin/page";
import AdminLivePage from "@/app/admin/live/page";
import AdminRevenuePage from "@/app/admin/revenue/page";
import AdminGrowthPage from "@/app/admin/growth/page";
import AdminUsersPage from "@/app/admin/users/page";
import AdminPayoutsPage from "@/app/admin/payouts/page";
import AdminRiskPage from "@/app/admin/risk/page";
import AdminSystemPage from "@/app/admin/system/page";

const NOW = Date.now();
const dayAgo = (d: number) => new Date(NOW - d * 86400 * 1000).toISOString();
const minAgo = (m: number) => new Date(NOW - m * 60 * 1000).toISOString();

const SAMPLE_ADMIN_DATA: AdminDataset = {
  role: "admin",
  adminEmail: "grovenigeria@gmail.com",
  securitySoftMode: false,
  appVersion: "0.1.0",
  envChecklist: [
    { key: "NEXT_PUBLIC_APP_URL", set: true },
    { key: "NEXT_PUBLIC_SUPABASE_URL", set: true },
    { key: "SUPABASE_SERVICE_ROLE_KEY", set: true },
    { key: "PAYMENT_PROVIDER", set: true },
    { key: "PAYSTACK_SECRET_KEY", set: true },
    { key: "CRON_SECRET", set: true },
    { key: "RESEND_API_KEY", set: false },
    { key: "ADMIN_EMAILS", set: true },
  ],
  users: [
    {
      id: "u1",
      email: "adeyemi@example.com",
      display_name: "Mrs. Adeyemi",
      is_banned: false,
      created_at: dayAgo(2),
      bank_name: "GTBank",
    },
    {
      id: "u2",
      email: "tunde@example.com",
      display_name: "Tunde O.",
      is_banned: false,
      created_at: dayAgo(5),
      bank_name: "Kuda Bank",
    },
    {
      id: "u3",
      email: "spammer@example.com",
      display_name: "Bad Actor",
      is_banned: true,
      created_at: dayAgo(10),
      bank_name: null,
    },
  ],
  trees: [
    {
      id: "t1",
      slug: "mrsadeyemi",
      title: "Thank You, Mrs. Adeyemi",
      purpose: "thank",
      mode: "boxes",
      is_active: true,
      is_frozen: false,
      created_at: dayAgo(2),
      users: { email: "adeyemi@example.com", display_name: "Mrs. Adeyemi", is_banned: false },
    },
    {
      id: "t2",
      slug: "tunde_mixes",
      title: "Tunde's Sunday Mixes",
      purpose: "creator",
      mode: "boxes",
      is_active: true,
      is_frozen: false,
      created_at: dayAgo(5),
      users: { email: "tunde@example.com", display_name: "Tunde O.", is_banned: false },
    },
  ],
  gifts: [
    {
      id: "g1",
      tree_id: "t1",
      giver_name: "Kemi",
      amount_kobo: 1000000,
      quantity: 10,
      fee_kobo: 40000,
      cover_fee: true,
      ornament_type: "fruit",
      status: "confirmed",
      is_hidden: false,
      is_anonymous: false,
      created_at: dayAgo(1),
      trees: { title: "Thank You, Mrs. Adeyemi", slug: "mrsadeyemi", purpose: "thank" },
    },
    {
      id: "g2",
      tree_id: "t1",
      giver_name: "Amaka",
      amount_kobo: 800000,
      quantity: 8,
      fee_kobo: 32000,
      cover_fee: true,
      ornament_type: "lantern",
      status: "confirmed",
      is_hidden: false,
      is_anonymous: false,
      created_at: dayAgo(2),
      trees: { title: "Thank You, Mrs. Adeyemi", slug: "mrsadeyemi", purpose: "thank" },
    },
    {
      id: "g3",
      tree_id: "t2",
      giver_name: "Chidi",
      amount_kobo: 500000,
      quantity: 5,
      fee_kobo: 20000,
      cover_fee: true,
      ornament_type: "lantern",
      status: "pending",
      is_hidden: false,
      is_anonymous: false,
      created_at: dayAgo(0),
      trees: { title: "Tunde's Sunday Mixes", slug: "tunde_mixes", purpose: "creator" },
    },
  ],
  previousGifts: [
    {
      amount_kobo: 600000,
      fee_kobo: 24000,
      quantity: 6,
      status: "confirmed",
      created_at: dayAgo(35),
    },
  ],
  payouts: [
    {
      id: "p1",
      tree_id: "t1",
      owner_id: "u1",
      amount_kobo: 1800000,
      bank_name: "GTBank",
      account_number_masked: "******4321",
      account_name: "ADEYEMI FOLASHADE",
      status: "pending",
      transfer_ref: null,
      rejection_reason: null,
      created_at: dayAgo(1),
    },
    {
      id: "p2",
      tree_id: "t2",
      owner_id: "u2",
      amount_kobo: 1200000,
      bank_name: "Kuda Bank",
      account_number_masked: "******9012",
      account_name: "TUNDE OLA",
      status: "paid",
      transfer_ref: "TRF-20261221-889",
      rejection_reason: null,
      created_at: dayAgo(4),
    },
  ],
  reports: [
    {
      id: "r1",
      tree_id: "t2",
      reason: "Suspicious link in description",
      details: "Reported by visitor",
      status: "open",
      created_at: dayAgo(1),
      trees: { title: "Tunde's Sunday Mixes", slug: "tunde_mixes" },
    },
  ],
  securityEvents: [
    {
      id: "s1",
      event_type: "rate_limit_hit",
      severity: "medium",
      ip_hash: "abc123",
      path: "/api/gifts/init",
      detail: "Exceeded 5 pending/hr",
      created_at: minAgo(12),
    },
  ],
  reconciliationIssues: [],
  webhookLogs: [
    {
      id: "w1",
      provider: "paystack",
      event_type: "charge.success",
      payment_ref: "grv_12345",
      status: "processed",
      error_message: null,
      created_at: minAgo(25),
    },
  ],
  auditLogs: [
    {
      id: "a1",
      actor_email: "grovenigeria@gmail.com",
      actor_role: "admin",
      action: "admin_dashboard_read",
      target_type: "admin",
      target_id: null,
      created_at: minAgo(2),
    },
  ],
  presenceActive: [
    { session_id: "s1", path: "/demo", surface: "gift_link", created_at: minAgo(1) },
    { session_id: "s2", path: "/mrsadeyemi", surface: "gift_link", created_at: minAgo(1) },
    { session_id: "s3", path: "/", surface: "marketing", created_at: minAgo(1) },
  ],
  presenceBuckets: [
    { bucket_minute: minAgo(20), concurrent_sessions: 4, gift_link_sessions: 2, marketing_sessions: 2 },
    { bucket_minute: minAgo(10), concurrent_sessions: 6, gift_link_sessions: 4, marketing_sessions: 2 },
    { bucket_minute: minAgo(1), concurrent_sessions: 3, gift_link_sessions: 2, marketing_sessions: 1 },
  ],
  events: [
    { event_name: "page_view", path: "/demo", device_type: "mobile", created_at: minAgo(5) },
    { event_name: "page_view", path: "/", device_type: "desktop", created_at: minAgo(4) },
    { event_name: "gift_start", path: "/mrsadeyemi", device_type: "mobile", created_at: minAgo(3) },
    { event_name: "payment_succeeded", path: "/mrsadeyemi", device_type: "mobile", created_at: minAgo(2) },
  ],
};

export default function DevAdminPreviewClient() {
  const [activeHref, setActiveHref] = useState("/admin");

  return (
    <AdminShell
      previewData={SAMPLE_ADMIN_DATA}
      activeHrefOverride={activeHref}
      onPreviewNavigate={setActiveHref}
    >
      {activeHref === "/admin" && <AdminOverviewPage />}
      {activeHref === "/admin/live" && <AdminLivePage />}
      {activeHref === "/admin/revenue" && <AdminRevenuePage />}
      {activeHref === "/admin/growth" && <AdminGrowthPage />}
      {activeHref === "/admin/users" && <AdminUsersPage />}
      {activeHref === "/admin/payouts" && <AdminPayoutsPage />}
      {activeHref === "/admin/risk" && <AdminRiskPage />}
      {activeHref === "/admin/system" && <AdminSystemPage />}
    </AdminShell>
  );
}
