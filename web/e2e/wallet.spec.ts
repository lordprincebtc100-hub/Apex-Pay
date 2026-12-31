/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { expect, test } from "@playwright/test";

test("marketing pages credit the founder and keep the sandbox banner", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText(
    "Sandbox: test money only, not an authorised payment service.",
  );
  await expect(page.getByRole("heading", { name: /clear wallet for test money/i })).toBeVisible();

  await page.getByRole("link", { name: "About" }).click();
  await expect(page.getByText("Prince Festus, Founder")).toBeVisible();
  await expect(page.getByText("Apex Pay is a Lumina Tech product")).toBeVisible();

  await page.getByRole("link", { name: "Features" }).click();
  await expect(page.getByText("Loans: not available")).toBeVisible();

  await page.getByRole("link", { name: "Contact" }).click();
  await page.getByLabel("Email address").fill(`waitlist-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Join waitlist" }).click();
  await expect(page.getByText("You are on the waitlist")).toBeVisible();

  await page.getByRole("navigation", { name: "Legal" }).getByRole("link", { name: "Privacy notice" }).click();
  await expect(page.getByText("We use that email only to contact you about Apex Pay")).toBeVisible();
});

test("sandbox wallet flows", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByRole("status")).toHaveText(
    "Sandbox: test money only, not an authorised payment service.",
  );
  await expect(page.getByText("Apex")).toBeVisible();

  const onboard = page.getByRole("heading", { name: "Sandbox onboarding" });
  if (await onboard.isVisible().catch(() => false)) {
    await page.getByLabel("Display name").fill("Preview User");
    await page.getByLabel("Handle").fill(`u${Date.now().toString().slice(-8)}`);
    await page.getByRole("button", { name: "Save profile" }).click();
  }

  await page.getByRole("button", { name: "Add funds" }).click();
  await page.getByLabel("Amount").fill("25.00");
  await page.getByRole("button", { name: "Add test funds" }).click();
  await expect(page.getByText("Test funds added")).toBeVisible();

  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.getByLabel("Recipient handle").fill("bob");
  await page.getByLabel("Amount").fill("5.00");
  await page.getByRole("button", { name: "Send money" }).click();
  await expect(page.getByText("Sandbox transfer posted")).toBeVisible();

  await page.getByRole("button", { name: "Activity" }).click();
  await expect(page.getByRole("link", { name: "Download statement" })).toBeVisible();
  await expect(page.locator("table")).toContainText("transfer");
});
