import type { Page } from "@playwright/test";

import { reserveCodeRequests } from "./support/code-pace";
import { expect, expectAccessible, refuseInTurnstile, test } from "./support/fixtures";
import { freshMobile, SITE_URL } from "./support/local-api";
import { fillDetails } from "./support/sign-in";

/*
 * AMPM's own check on the public forms (D-334): a visitor Cloudflare Turnstile takes for a robot, or whose
 * browser blocks it, still opens the website's demo (D-442) and signs in to the hotel form.
 */

const PASSED = /^Security check passed\./;

/** Stands in for the portal, which this run doesn't start: the site leaves for its `/demo` with the way in. */
const standInPortal = (page: Page) =>
  page.route("**/demo", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>The portal (e2e stand-in)</h1>" }),
  );

test("a visitor Turnstile refuses still gets a code and goes into the demo", async ({ page }) => {
  await refuseInTurnstile(page);
  await standInPortal(page);
  await page.goto(`${SITE_URL}/contact?type=demo`);
  await expect(page.getByText(PASSED)).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByRole("textbox", { name: "Mobile number" }).fill(freshMobile());
  // Nothing carries a code to a mobile here, as before AMPM has its WhatsApp keys.
  await page.getByRole("textbox", { name: "Email" }).fill(`asha.${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Use this code" }).click();
  await page.getByRole("button", { name: "Open my demo" }).click();
  await page.waitForURL(/\/demo#token=.+/);
});

test("a visitor whose browser blocks Turnstile still asks for a demo", async ({ page }) => {
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());
  await page.goto(`${SITE_URL}/contact?type=demo`);
  await expect(page.getByText(PASSED)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send me a code" })).toBeEnabled();
});

test("a hotel's staff Turnstile refuses still sign in to the form", async ({ page, formLink }) => {
  await reserveCodeRequests(1);
  await refuseInTurnstile(page);
  await page.goto(formLink.url);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText(PASSED)).toBeVisible();
  await fillDetails(page, {
    fullName: "Asha Rao",
    designation: "Chief Engineer",
    mobile: freshMobile(),
  });
  await page.getByRole("button", { name: "Send me a code" }).click();
  await page.getByRole("button", { name: "Use this code" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(`${SITE_URL}/hotel-form/overview`);
});
