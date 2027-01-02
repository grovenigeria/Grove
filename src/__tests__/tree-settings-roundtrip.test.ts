import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const dbState = {
  tree: {} as Record<string, unknown>,
  displayName: "Adaora" as string | null,
  failNextUpdate: false,
};

function resetDbTree() {
  dbState.failNextUpdate = false;
  dbState.displayName = "Adaora";
  dbState.tree = {
    id: "tree-1",
    owner_id: "user-1",
    slug: "adaora",
    title: "Adaora's Grove",
    kind: "gift",
    description: null,
    item_name: "Gift box",
    item_icon: "gift",
    box_price_kobo: 100000,
    quick_picks: [1, 3, 5, 10],
    allow_custom_amount: false,
    goal_amount_kobo: null,
    deadline_at: null,
    cta_label: null,
    thank_you_message: null,
    ask_contributor_name: "optional",
    is_amounts_public: false,
    show_on_leaderboard: true,
    show_public_wall: false,
    show_goal_progress: false,
    card_template: "blocks",
    card_accent: "forest",
    card_caption: null,
    cover_image_url: null,
    avatar_url: null,
    is_active: true,
    deleted_at: null,
  };
}

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/csrf", () => ({
  verifySameOrigin: vi.fn(() => true),
}));

vi.mock("@/lib/logger", () => ({
  logAuditEvent: vi.fn(async () => undefined),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: async () => ({
        data: { user: { id: "user-1", email: "adaora@example.com" } },
      }),
    },
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: (table: string) => {
      if (table === "trees") {
        return {
          select: () => ({
            eq: () => ({
              is: () => ({
                maybeSingle: async () => ({ data: { ...dbState.tree }, error: null }),
              }),
            }),
          }),
          update: (patch: Record<string, unknown>) => ({
            eq: () => ({
              select: () => ({
                single: async () => {
                  if (dbState.failNextUpdate) {
                    dbState.failNextUpdate = false;
                    return {
                      data: null,
                      error: { code: "42703", message: "column does not exist" },
                    };
                  }
                  dbState.tree = { ...dbState.tree, ...patch };
                  return { data: { ...dbState.tree }, error: null };
                },
              }),
            }),
          }),
        };
      }
      if (table === "users") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  bank_name: null,
                  bank_code: null,
                  account_number: null,
                  account_name: null,
                  payout_cooldown_until: null,
                  display_name: dbState.displayName,
                },
                error: null,
              }),
            }),
          }),
          update: (patch: { display_name?: string | null }) => ({
            eq: async () => {
              dbState.displayName = patch.display_name ?? null;
              return { error: null };
            },
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              order: async () => ({ data: [], error: null }),
            }),
            in: () => ({
              order: async () => ({ data: [], error: null }),
            }),
            order: async () => ({ data: [], error: null }),
          }),
        }),
      };
    },
  })),
}));

import { GET, PATCH } from "@/app/api/trees/[slug]/owner/route";

describe("Tree Settings round-trip persistence", () => {
  beforeEach(() => {
    resetDbTree();
  });

  it("saves every setting via PATCH and returns the exact persisted values on GET", async () => {
    const payload = {
      display_name: "Adaora N.",
      title: "Support Adaora's Writing",
      kind: "fundraiser",
      description:
        "Raising funds to publish a collection of short stories across Nigeria this year.",
      item_name: "Chapter",
      item_icon: "book",
      box_price_kobo: 250000,
      quick_picks: [1, 2, 5],
      allow_custom_amount: true,
      goal_amount_kobo: 5000000,
      deadline_at: "2027-06-30T23:59:59.000Z",
      cta_label: "Back this book",
      thank_you_message: "Thank you for backing the book!",
      ask_contributor_name: "required",
      is_amounts_public: true,
      show_on_leaderboard: false,
      show_public_wall: true,
      show_goal_progress: true,
      card_template: "photo",
      card_accent: "plum",
      card_caption: "Every little bit helps us launch!",
    };

    const patchRes = await PATCH(
      new NextRequest("http://localhost:3000/api/trees/adaora/owner", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      }),
      { params: Promise.resolve({ slug: "adaora" }) }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.ok).toBe(true);
    expect(patchJson.tree.title).toBe(payload.title);

    const getRes = await GET(
      new NextRequest("http://localhost:3000/api/trees/adaora/owner"),
      { params: Promise.resolve({ slug: "adaora" }) }
    );
    expect(getRes.status).toBe(200);
    const getBody = await getRes.json();
    const reloaded = getBody.tree;
    expect(getBody.ownerBank.display_name).toBe("Adaora N.");

    for (const [key, val] of Object.entries(payload)) {
      if (key === "display_name") continue;
      expect(reloaded[key]).toEqual(val);
    }
  });

  it("rejects removed include_wishes_on_share field and surfaces DB errors instead of failing silently", async () => {
    const unknownRes = await PATCH(
      new NextRequest("http://localhost:3000/api/trees/adaora/owner", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ include_wishes_on_share: true }),
      }),
      { params: Promise.resolve({ slug: "adaora" }) }
    );
    expect(unknownRes.status).toBe(400);

    const tangerineRes = await PATCH(
      new NextRequest("http://localhost:3000/api/trees/adaora/owner", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ card_accent: "tangerine" }),
      }),
      { params: Promise.resolve({ slug: "adaora" }) }
    );
    expect(tangerineRes.status).toBe(400);

    dbState.failNextUpdate = true;
    const dbErrRes = await PATCH(
      new NextRequest("http://localhost:3000/api/trees/adaora/owner", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ is_amounts_public: true }),
      }),
      { params: Promise.resolve({ slug: "adaora" }) }
    );
    expect(dbErrRes.status).toBe(400);
    const errJson = await dbErrRes.json();
    expect(errJson.error).toContain("column does not exist");
  });
});
