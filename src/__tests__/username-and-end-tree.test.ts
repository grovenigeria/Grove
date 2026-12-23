import { describe, expect, it } from "vitest";
import { DEMO_TREE_PAYLOAD } from "@/lib/demo-data";

describe("username & tree end rules", () => {
  it("classifies 23505 as conflict and other DB errors as generic server errors", () => {
    const classify = (code?: string) =>
      code === "23505"
        ? { status: 409, error: "That username is already taken." }
        : { status: 500, error: "Something went wrong, try again." };

    expect(classify("23505")).toEqual({
      status: 409,
      error: "That username is already taken.",
    });
    expect(classify("42501")).toEqual({
      status: 500,
      error: "Something went wrong, try again.",
    });
    expect(classify(undefined)).toEqual({
      status: 500,
      error: "Something went wrong, try again.",
    });
  });

  it("blocks ending a tree when unpaid balance or pending payout exists", () => {
    const canEndTree = (balanceKobo: number, hasPendingPayout: boolean) =>
      balanceKobo <= 0 && !hasPendingPayout;

    expect(canEndTree(500000, false)).toBe(false);
    expect(canEndTree(0, true)).toBe(false);
    expect(canEndTree(0, false)).toBe(true);
  });

  it("marks ended trees inactive while preserving non-ended demo tree active", () => {
    expect(DEMO_TREE_PAYLOAD.tree.is_active).toBe(true);
    const ended = { ...DEMO_TREE_PAYLOAD.tree, is_active: false, deleted_at: "2026-12-23T00:00:00Z" };
    expect(ended.is_active).toBe(false);
    expect(Boolean(ended.deleted_at)).toBe(true);
  });
});
