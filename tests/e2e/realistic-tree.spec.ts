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

  for (const vp of [
    { name: "desktop", width: 1280, height: 900 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    test(`stage image renders visibly with ornaments on /demo and / (${vp.name})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // 1. Standalone /demo page (Mid-bloom, 40 boxes, 6 ornaments)
      await page.goto("/demo", { waitUntil: "load" });
      const stageImg = page.locator('img[src^="/tree/stage-"]').first();
      await stageImg.scrollIntoViewIfNeeded();
      await expect(stageImg).toBeVisible();

      const demoMetrics = await stageImg.evaluate((el) => {
        const img = el as HTMLImageElement;
        const rect = img.getBoundingClientRect();
        const style = getComputedStyle(img);
        return {
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          height: rect.height,
          opacity: style.opacity,
        };
      });
      expect(demoMetrics.complete).toBe(true);
      expect(demoMetrics.naturalWidth).toBeGreaterThan(0);
      expect(demoMetrics.height).toBeGreaterThanOrEqual(250);
      expect(demoMetrics.opacity).toBe("1");
      expect(await page.getByTestId("tree-ornament").count()).toBeGreaterThan(0);

      const demoShot = await stageImg.screenshot();
      expect(demoShot.byteLength).toBeGreaterThan(10000);

      // 2. Home page phone mockup card (SeeItLiveSection)
      await page.goto("/", { waitUntil: "load" });
      const homeStageImg = page.locator('img[src^="/tree/stage-"]').first();
      await homeStageImg.scrollIntoViewIfNeeded();
      await expect(homeStageImg).toBeVisible();

      const homeMetrics = await homeStageImg.evaluate((el) => {
        const img = el as HTMLImageElement;
        const rect = img.getBoundingClientRect();
        const style = getComputedStyle(img);
        return {
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          height: rect.height,
          opacity: style.opacity,
        };
      });
      expect(homeMetrics.complete).toBe(true);
      expect(homeMetrics.naturalWidth).toBeGreaterThan(0);
      expect(homeMetrics.height).toBeGreaterThanOrEqual(250);
      expect(homeMetrics.opacity).toBe("1");
    });
  }
});
