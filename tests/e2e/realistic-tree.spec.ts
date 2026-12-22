import { test, expect } from "@playwright/test";

test.describe("Realistic tree, haptics, leaderboard, and share cards", () => {
  test("ornament positions are identical across reloads on /demo and haptics mock works", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as { __vibrateCalls: unknown[] }).__vibrateCalls = [];
      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        value: (pattern: unknown) => {
          (window as unknown as { __vibrateCalls: unknown[] }).__vibrateCalls.push(
            pattern
          );
          return true;
        },
      });
    });

    await page.goto("/demo");
    const firstOrn = page.getByTestId("tree-ornament").first();
    await expect(firstOrn).toBeVisible();

    const pos1 = {
      x: await firstOrn.getAttribute("data-x"),
      y: await firstOrn.getAttribute("data-y"),
    };

    await firstOrn.click();
    const vibrateCalls = await page.evaluate(
      () => (window as unknown as { __vibrateCalls: unknown[] }).__vibrateCalls
    );
    expect(vibrateCalls.length).toBeGreaterThan(0);

    await page.reload();
    const pos2 = {
      x: await page.getByTestId("tree-ornament").first().getAttribute("data-x"),
      y: await page.getByTestId("tree-ornament").first().getAttribute("data-y"),
    };
    expect(pos2).toEqual(pos1);
  });

  test("does not crash when navigator.vibrate is unsupported", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        value: undefined,
      });
    });

    await page.goto("/demo");
    await page.getByTestId("tree-ornament").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("leaderboard page & API never expose emails or naira amounts", async ({
    page,
    request,
  }) => {
    const res = await request.get("/api/leaderboard?scope=global&period=all");
    expect(res.status()).toBe(200);
    const json = await res.json();
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("amount_kobo");
    expect(serialized).not.toContain("₦");

    await page.goto("/leaderboard");
    await expect(page.getByRole("heading", { name: "Grove Leaderboard" })).toBeVisible();
  });

  test("share card routes return PNG images for og, story, and square formats", async ({
    request,
  }) => {
    for (const fmt of ["og", "story", "square"]) {
      const res = await request.get(`/api/trees/demo/share?format=${fmt}`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("image/png");
    }
  });
});
