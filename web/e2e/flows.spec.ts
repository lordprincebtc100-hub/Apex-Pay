import { expect, test } from "@playwright/test";

test("sandbox banner, onboarding, fund, send, receive, quotes, statement", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText(
    "Sandbox: test money only, not an authorised payment service.",
  );

  const onboard = page.getByRole("button", { name: "Create sandbox account" });
  const hello = page.getByRole("heading", { name: /Hello,/ });
  await expect(onboard.or(hello)).toBeVisible({ timeout: 15000 });
  if (await onboard.isVisible()) {
    await page.getByLabel("Display name").fill("Sandbox Director");
    await page.getByLabel("Handle").fill(`dir${Date.now().toString().slice(-6)}${test.info().project.name.slice(0, 3)}`);
    await onboard.click();
  }

  await expect(hello).toBeVisible();
  await page.getByLabel("Amount").first().fill("2500");
  await page.getByRole("button", { name: "Add test funds" }).click();
  await expect(page.getByText("Sandbox ledger updated.")).toBeVisible();

  await page.getByRole("button", { name: "Send" }).first().click();
  await page.getByLabel("Recipient handle").fill("sandbox.ada");
  await page.getByRole("main").getByLabel("Amount").fill("100");
  await page.getByRole("main").getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Sandbox ledger updated.")).toBeVisible();

  await page.getByRole("button", { name: "Receive" }).first().click();
  await page.getByRole("main").getByLabel("Amount").fill("50");
  await page.getByRole("button", { name: "Record sandbox receive" }).click();
  await expect(page.getByText("Sandbox ledger updated.")).toBeVisible();

  await page.getByRole("button", { name: "Quotes" }).first().click();
  await expect(page.getByRole("heading", { name: "Indicative quotes" })).toBeVisible();

  await page.getByRole("button", { name: "Activity" }).first().click();
  await expect(page.getByRole("link", { name: "Download CSV statement" })).toBeVisible();

  await page.getByRole("button", { name: "Settings" }).first().click();
  await expect(page.getByText("Loans:")).toBeVisible();
  await expect(page.getByText("not available").first()).toBeVisible();
});
