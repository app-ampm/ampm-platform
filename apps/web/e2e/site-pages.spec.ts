import type { Page } from "@playwright/test";
import { z } from "zod";

import { expectNoSidewaysScroll } from "./support/fits";
import { expect, expectAccessible, test } from "./support/fixtures";
import { freshMobile, staffCall } from "./support/local-api";
import { showPlace, type ShownPlace } from "./support/places";

/*
 * The site's own pages, which anybody can open: each read by axe on a phone and at a desk once it has all it shows,
 * each fitting a narrow window, and the way from the homepage to an enquiry in AMPM's leads.
 */

const PAGES = [
  ...["/", "/about", "/hotel-consultancy", "/expertise", "/destinations", "/ampmverse"],
  ...["/how-it-works", "/access", "/contact", "/contact?type=demo"],
  ...["/privacy", "/terms", "/refunds", "/access-help", "/no-such-page"],
];
/** The last is what a browser at 200% leaves of a 1280 window. */
const WIDTHS = {
  phone: { width: 412, height: 839 },
  desk: { width: 1280, height: 900 },
  zoomed: { width: 640, height: 450 },
};
const NARROW = { width: 320, height: 640 };
const A_PLACE = "a place's own page";

let place: ShownPlace;
test.beforeAll(async () => {
  place = await showPlace();
});
test.afterAll(() => place.putBack());

/** Opens the page and goes down it once, so that the pictures below the fold are there. */
async function open(page: Page, address: string): Promise<void> {
  await page.goto(address === A_PLACE ? place.address : address);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, 0));
}

for (const [name, viewport] of Object.entries(WIDTHS)) {
  test.describe(`at a ${name}'s width`, () => {
    test.use({ viewport });

    for (const address of [...PAGES, A_PLACE]) {
      test(address, async ({ page }) => {
        await open(page, address);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expectAccessible(page);
        await expectNoSidewaysScroll(page, `${address} at ${viewport.width}`);
      });
    }
  });
}

test.describe("on a narrow phone", () => {
  test.use({ viewport: NARROW });

  test("no page is wider than its window, and none shows a fact AMPM still owes", async ({
    page,
  }) => {
    for (const address of [...PAGES, A_PLACE]) {
      await open(page, address);
      await expectNoSidewaysScroll(page, `${address} at ${NARROW.width}`);
      expect(await page.locator("body").innerText(), address).not.toMatch(/\[[^\]]*\]/);
    }
  });
});

test("an address that moved still arrives, and one with nothing real to show doesn't open", async ({
  page,
}) => {
  await page.goto("/services");
  await expect(page).toHaveURL(/\/expertise$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Five services, one plan.");
  for (const address of ["/our-work", "/insights"])
    expect((await page.goto(address))?.status()).toBe(404);
});

test("the phone's menu opens on the keyboard, holds it, and gives it back", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const button = page.getByRole("button", { name: /menu/i });
  await button.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("dialog");
  await expect(menu).toBeVisible();
  await expectAccessible(page);
  for (let step = 0; step < 25; step += 1) {
    await page.keyboard.press("Tab");
    await expect(menu.locator(":focus")).toHaveCount(1);
  }
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
});

const leads = z.object({
  data: z.object({ items: z.array(z.object({ name: z.string() })) }),
});

test("an enquiry begun on the homepage reaches AMPM's leads", async ({ page }) => {
  const family = `Asha Rao ${Date.now()}`;
  await page.goto("/");
  await page.getByRole("textbox", { name: "Destination" }).fill("Coorg");
  await page.getByLabel("Guest count").fill("300");
  await page.getByRole("button", { name: "Request a consultation" }).click();
  await expect(page).toHaveURL(/\/contact\?/);
  await expect(page.getByRole("spinbutton", { name: /Guest count/ })).toHaveValue("300");
  await page.getByLabel("Your name").fill(family);
  await page.getByRole("textbox", { name: "Mobile number" }).fill(freshMobile());
  await page.getByRole("textbox", { name: "Email" }).fill(`asha.${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thank you, Asha.");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expectAccessible(page);
  const { items } = (await staffCall("/crm/leads?limit=20", leads)).data;
  expect(items.map(({ name }) => name)).toContain(family);
});
