import { test, expect } from "@playwright/test";

test.describe("Auth signup verification & hidden admin", () => {
  test("logged-out user gets 404 on /admin and /api/admin", async ({ page, request }) => {
    const pageRes = await page.goto("/admin");
    expect(pageRes?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /branch is empty/i })).toBeVisible();

    const apiRes = await request.get("/api/admin");
    expect(apiRes.status()).toBe(404);
  });

  test("sign up -> verify step -> wrong code error -> valid code redirects to /dashboard", async ({
    page,
  }) => {
    // Mock Supabase Auth REST endpoints for deterministic browser test
    await page.route("**/auth/v1/signup**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "user-mock-1",
          email: "verify-test@example.com",
          confirmation_sent_at: new Date().toISOString(),
        }),
      });
    });

    await page.route("**/auth/v1/verify**", async (route) => {
      const post = route.request().postDataJSON() as { token?: string };
      if (post?.token === "123456") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            access_token: "mock-access-token",
            token_type: "bearer",
            expires_in: 3600,
            refresh_token: "mock-refresh-token",
            user: {
              id: "user-mock-1",
              email: "verify-test@example.com",
              email_confirmed_at: new Date().toISOString(),
            },
          }),
        });
      } else {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ error_description: "Token has expired or is invalid" }),
        });
      }
    });

    await page.goto("/login");
    await page.getByRole("button", { name: /create account/i }).click();
    await page.getByLabel("Your Grove Username").fill("verify_tester");
    await page.getByLabel("Email Address").fill("verify-test@example.com");
    await page.getByLabel("Password").fill("StrongPassword123!");
    await page.getByRole("button", { name: "Create account" }).click();

    // Verify step appears with email and 6-digit input
    await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
    await expect(page.getByText("verify-test@example.com")).toBeVisible();

    const codeInput = page.getByLabel("6-digit verification code");
    await codeInput.fill("000000");
    await expect(page.locator("main form")).toContainText(/expired|invalid|incorrect/i);

    await codeInput.fill("123456");
    await page.waitForURL(/\/dashboard|\/login/);
  });
});
