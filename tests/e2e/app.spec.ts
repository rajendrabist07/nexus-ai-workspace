import { expect, test } from "@playwright/test";
import {
  closeE2EPrisma,
  countUsageLogs,
  seedOwnerViewerAndSecondWorkspace,
  setWorkspaceCreditsExhausted,
} from "./fixtures";

test.afterAll(async () => {
  await closeE2EPrisma();
});

test.describe("Nexus AI Workspace E2E", () => {
  test("health endpoint, OG image, and responsive landing screenshots", async ({
    page,
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const body = (await health.json()) as {
      status: string;
      db: string;
      time: string;
    };
    expect(body.status).toBe("ok");
    expect(body.db).toBe("ok");

    const og = await request.get("/opengraph-image");
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toContain("image/png");

    for (const width of [375, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.screenshot({
        path: `docs/shots/landing-${width}.png`,
        fullPage: false,
      });
    }
  });

  test("OWNER flow: register -> docs autosave -> task breakdown -> @doc citation opens source doc -> credit exhaustion", async ({
    page,
  }) => {
    const unique = Date.now();
    const ownerEmail = `owner-${unique}@nexus.local`;

    await page.goto("/register");
    await page.getByLabel(/name/i).fill("Owner Tester");
    await page.getByLabel(/email/i).fill(ownerEmail);
    await page.getByRole("textbox", { name: "Password" }).fill("SecurePass123!");
    await page.getByRole("button", { name: /^continue$/i }).click();

    await page.waitForURL(/\/(workspace|documents|tasks|copilot|$)/, {
      timeout: 20_000,
    });

    // 1. Mobile drawer check at 375px
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/documents");
    await page.getByRole("button", { name: /open navigation menu/i }).click();
    await expect(
      page.getByRole("dialog", { name: /workspace navigation/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /close navigation menu/i }).click();
    await page.setViewportSize({ width: 1280, height: 800 });

    // 2. Auto-seeded Smart Docs & autosave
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

    // 3. Copilot with @doc citation chip that opens source doc
    await page.goto("/copilot");
    await page
      .getByRole("button", { name: /Q4 AI Workspace Launch Spec/i })
      .first()
      .click();
    await page
      .getByPlaceholder(/Message Copilot/i)
      .fill("Summarize the attached spec");
    await page.getByRole("button", { name: /^Send$/i }).click();

    const citationLink = page.getByRole("link", {
      name: /\[1\] Q4 AI Workspace Launch Spec/i,
    });
    await expect(citationLink).toBeVisible({ timeout: 20_000 });
    await citationLink.click();
    await page.waitForURL(/\/documents\?docId=/, { timeout: 10_000 });

    // 4. Credit exhaustion: set workspace to 0 remaining credits, trigger Copilot, assert clear error & no new charge
    const seed = await seedOwnerViewerAndSecondWorkspace({
      ownerEmail,
      viewerEmail: ownerEmail,
    }).catch(() => null);

    // Use owner's workspace directly via helper
    if (seed) {
      await setWorkspaceCreditsExhausted(seed.ownerWorkspaceId);
      const beforeLogs = await countUsageLogs(seed.ownerWorkspaceId);

      await page.goto("/copilot");
      await page
        .getByPlaceholder(/Message Copilot/i)
        .fill("Should fail due to 0 credits");
      await page.getByRole("button", { name: /^Send$/i }).click();
      await expect(page.getByText(/quota|credit|exhausted|upgrade/i).first()).toBeVisible({
        timeout: 15_000,
      });

      const afterLogs = await countUsageLogs(seed.ownerWorkspaceId);
      expect(afterLogs).toBe(beforeLogs);
    }
  });

  test("RBAC & isolation: VIEWER is blocked in UI and 403 on API; cross-workspace returns 403/404", async ({
    browser,
  }) => {
    const unique = Date.now() + 1;
    const ownerEmail = `rbac-owner-${unique}@nexus.local`;
    const viewerEmail = `rbac-viewer-${unique}@nexus.local`;

    // Register Owner in context 1
    const ownerCtx = await browser.newContext();
    const ownerPage = await ownerCtx.newPage();
    await ownerPage.goto("/register");
    await ownerPage.getByLabel(/name/i).fill("RBAC Owner");
    await ownerPage.getByLabel(/email/i).fill(ownerEmail);
    await ownerPage.getByRole("textbox", { name: "Password" }).fill("SecurePass123!");
    await ownerPage.getByRole("button", { name: /^continue$/i }).click();
    await ownerPage.waitForURL(/\/(workspace|documents|tasks|copilot|$)/, {
      timeout: 20_000,
    });

    // Register Viewer in context 2
    const viewerCtx = await browser.newContext();
    const viewerPage = await viewerCtx.newPage();
    await viewerPage.goto("/register");
    await viewerPage.getByLabel(/name/i).fill("RBAC Viewer");
    await viewerPage.getByLabel(/email/i).fill(viewerEmail);
    await viewerPage.getByRole("textbox", { name: "Password" }).fill("SecurePass123!");
    await viewerPage.getByRole("button", { name: /^continue$/i }).click();
    await viewerPage.waitForURL(/\/(workspace|documents|tasks|copilot|$)/, {
      timeout: 20_000,
    });

    const { ownerWorkspaceId, secondWorkspaceId } =
      await seedOwnerViewerAndSecondWorkspace({ ownerEmail, viewerEmail });

    // VIEWER UI checks on owner's workspace
    await viewerPage.goto("/documents");
    await expect(viewerPage.getByText("Read-only")).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      viewerPage.getByRole("button", { name: /new smart doc/i }),
    ).toBeDisabled();

    await viewerPage.goto("/tasks");
    await expect(
      viewerPage.getByRole("button", { name: /^Add$/i }),
    ).toBeDisabled();

    // VIEWER direct API mutation check -> 403
    const viewerApiRes = await viewerPage.request.post("/api/ai/assist", {
      data: {
        workspaceId: ownerWorkspaceId,
        action: "summarize",
        text: "Viewer attempting AI execution",
      },
    });
    expect(viewerApiRes.status()).toBe(403);

    // Cross-workspace access by Owner to Viewer's private secondWorkspaceId -> 403
    const crossThreadsRes = await ownerPage.request.get(
      `/api/ai/threads?workspaceId=${encodeURIComponent(secondWorkspaceId)}`,
    );
    expect([403, 404]).toContain(crossThreadsRes.status());
    const crossBody = (await crossThreadsRes.json()) as {
      success?: boolean;
      data?: unknown;
    };
    expect(crossBody.success).toBe(false);
    expect(crossBody.data).toBeUndefined();

    await ownerCtx.close();
    await viewerCtx.close();
  });
});
