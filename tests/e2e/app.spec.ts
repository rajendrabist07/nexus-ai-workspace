import { expect, test } from "@playwright/test";

test.describe("Nexus AI Workspace E2E", () => {
  test("health endpoint and public landing page render cleanly", async ({
    page,
    request,
  }) => {
    const health = await request.get("/api/health");
    expect([200, 503]).toContain(health.status());
    const body = (await health.json()) as {
      status: string;
      db: string;
      time: string;
    };
    expect(body).toHaveProperty("status");
    expect(body).toHaveProperty("db");
    expect(body).toHaveProperty("time");

    const og = await request.get("/opengraph-image");
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toContain("image/png");

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("register -> auto-seeded workspace -> doc autosave -> orchestrate tasks -> copilot @doc citation", async ({
    page,
  }) => {
    const unique = Date.now();
    const email = `e2e-${unique}@nexus.local`;

    await page.goto("/register");
    await page.getByLabel(/name/i).fill("E2E Tester");
    await page.getByLabel(/email/i).fill(email);
    await page.getByRole("textbox", { name: "Password" }).fill("SecurePass123!");
    await page.getByRole("button", { name: /^continue$/i }).click();

    await page.waitForURL(/\/(workspace|documents|tasks|copilot|$)/, {
      timeout: 20_000,
    });

    // 1. Auto-seeded Smart Docs & autosave
    await page.goto("/documents");
    await expect(
      page.getByText("Q4 AI Workspace Launch Spec"),
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: /new smart doc/i }).click();
    await page.getByLabel("Document title").fill("E2E Autosaved Spec");
    await expect(page.getByText(/Saved \(v/i)).toBeVisible({ timeout: 10_000 });

    // 2. Task Orchestrator review step & insert
    await page.goto("/tasks");
    await page
      .getByPlaceholder(/Launch OAuth SSO/i)
      .fill("Ship production observability");
    await page.getByRole("button", { name: /orchestrate/i }).click();
    await expect(page.getByText(/Review Proposed Tasks/i)).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /insert \d+ tasks/i }).click();

    // 3. Copilot with @doc citation chip
    await page.goto("/copilot");
    await page
      .getByRole("button", { name: /Q4 AI Workspace Launch Spec/i })
      .first()
      .click();
    await page
      .getByPlaceholder(/Message Nexus Copilot/i)
      .fill("Summarize the attached spec");
    await page.getByRole("button", { name: /^Send$/i }).click();
    await expect(page.getByText(/\[1\] Q4 AI Workspace Launch Spec/i)).toBeVisible({
      timeout: 20_000,
    });
  });
});
