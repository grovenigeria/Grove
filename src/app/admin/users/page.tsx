"use client";

import { useState } from "react";
import Link from "next/link";
import { useAdminData, exportCsv } from "@/components/admin/AdminShell";

export default function AdminUsersPage() {
  const { data, runAction } = useAdminData();
  const [query, setQuery] = useState("");

  if (!data) return null;

  const q = query.trim().toLowerCase();
  const filteredTrees = data.trees.filter(
    (t) =>
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      (t.users?.email ?? "").toLowerCase().includes(q)
  );

  const filteredUsers = data.users.filter(
    (u) =>
      !q ||
      u.email.toLowerCase().includes(q) ||
      (u.display_name ?? "").toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-[#12372A]">Users & Trees</h1>
        <div className="flex gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search slug, title, or email..."
            className="nb-input px-3 py-1.5 text-sm"
          />
          <button
            type="button"
            onClick={() =>
              exportCsv(
                "grove-trees.csv",
                filteredTrees.map((t) => ({
                  slug: t.slug,
                  title: t.title,
                  purpose: t.purpose,
                  mode: t.mode,
                  active: t.is_active,
                  frozen: t.is_frozen,
                  owner: t.users?.email ?? "",
                }))
              )
            }
            className="rounded-[12px] border-[2px] border-[#111] bg-white px-3 py-1.5 text-xs font-bold shadow-[3px_3px_0_#111]"
          >
            Export CSV
          </button>
        </div>
      </div>

      <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">Trees ({filteredTrees.length})</h2>
        <div className="mt-3 space-y-2.5">
          {filteredTrees.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border-[2px] border-[#111]/15 bg-[#FFF6E5] p-3 text-sm"
            >
              <div>
                <Link href={`/${t.slug}`} className="font-bold underline">
                  {t.title}
                </Link>{" "}
                <span className="text-xs opacity-70">
                  /{t.slug} · {t.mode} · {t.users?.email ?? "unknown"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    runAction({
                      action: "toggle_tree_frozen",
                      treeId: t.id,
                      isFrozen: !t.is_frozen,
                    })
                  }
                  className={`rounded-[10px] border-[2px] border-[#111] px-3 py-1 text-xs font-bold ${
                    t.is_frozen ? "bg-[#FF6B35]" : "bg-white"
                  }`}
                >
                  {t.is_frozen ? "Unfreeze" : "Freeze"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runAction({
                      action: "toggle_tree_active",
                      treeId: t.id,
                      isActive: !t.is_active,
                    })
                  }
                  className={`rounded-[10px] border-[2px] border-[#111] px-3 py-1 text-xs font-bold ${
                    t.is_active ? "bg-[#7BD389]" : "bg-white"
                  }`}
                >
                  {t.is_active ? "Active" : "Hidden"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[20px] border-[2.5px] border-[#111] bg-white p-5 shadow-[4px_4px_0_#111]">
        <h2 className="font-display text-xl text-[#12372A]">Users ({filteredUsers.length})</h2>
        <div className="mt-3 space-y-2">
          {filteredUsers.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#111]/15 px-3 py-2.5 text-sm"
            >
              <div>
                <span className="font-bold">{u.display_name || "Owner"}</span>{" "}
                <span className="text-xs opacity-70">{u.email}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  runAction({
                    action: "toggle_user_banned",
                    targetUserId: u.id,
                    isBanned: !u.is_banned,
                  })
                }
                className={`rounded-[10px] border-[2px] border-[#111] px-3 py-1 text-xs font-bold ${
                  u.is_banned ? "bg-[#FF6B35]" : "bg-white"
                }`}
              >
                {u.is_banned ? "Banned (Unban)" : "Ban user"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
