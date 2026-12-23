import { reserveCodeRequests } from "./support/code-pace";
import { expect, expectAccessible, refuseInTurnstile, test } from "./support/fixtures";
import { freshMobile, SITE_URL } from "./support/local-api";
import { fillDetails } from "./support/sign-in";

/*
 * AMPM's own check on the public forms (D-334): a visitor Cloudflare Turnstile takes for a robot, or whose
 * browser blocks it, still sends the website's enquiry and signs in to the hotel form.
 */

const PASSED = /^Security check passed\./;

test("a visitor Turnstile refuses still asks for a demo", async ({ page }) => {
  await refuseInTurnstile(page);
  await page.goto(`${SITE_URL}/contact?type=demo`);
  await expect(page.getByText(PASSED)).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByLabel("Mobile number").fill(freshMobile());
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("We’ve got it, Asha. Thank you.")).toBeVisible();
});

test("a visitor whose browser blocks Turnstile still asks for a demo", async ({ page }) => {
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());
  await page.goto(`${SITE_URL}/contact?type=demo`);
  await expect(page.getByText(PASSED)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send request" })).toBeEnabled();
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
