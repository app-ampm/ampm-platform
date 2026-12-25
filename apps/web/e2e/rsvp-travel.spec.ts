import type { Page } from "@playwright/test";

import { expect, expectAccessible, test } from "./support/fixtures";
import { SITE_URL } from "./support/local-api";

/*
 * How a household travels and whether it needs a room, some of it with the reply and the rest later through the same link
 * (GR-05, D-387): a real browser, the built site and a local API. Made-up guests on the seeded wedding.
 */

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const way = (page: Page, name: string) => page.getByRole("group", { name });

/** The wedding's last day, on which one can both arrive and leave. */
async function fillLastDay(page: Page): Promise<void> {
  const last = (await page.getByLabel(/Day you arrive/u).getAttribute("max")) ?? "";
  await page.getByLabel(/Day you arrive/u).fill(last);
}

test("a journey is told with the reply, and the way home later, each once (AC-10.13)", async ({
  page,
  travelling: { own },
}) => {
  await page.goto(own.url);
  await press(page, "Reply to the invitation");
  await press(page, "Yes, that’s us");
  await press(page, "Next, meals");
  for (const name of ["Rohan", "Meera"]) {
    const food = way(page, `What ${name} eats`);
    await food.getByRole("radio", { name: "Veg", exact: true }).check();
  }
  await press(page, "Next, how you travel");

  await expect(heading(page, "How are you getting there?")).toBeFocused();
  await expect(page.getByRole("img", { name: "Step 5 of 7" })).toBeVisible();
  await way(page, "The way there").getByRole("radio", { name: "Train" }).check();
  await press(page, "Next, check it all");
  // The day is what is missing: the focus goes to it, and it says so.
  await expect(page.getByLabel(/Day you arrive/u)).toBeFocused();
  await expect(page.getByLabel(/Day you arrive/u)).toHaveAccessibleDescription("Choose the day");
  await fillLastDay(page);
  await page.getByRole("textbox", { name: /Train number/u }).fill("12951");
  await press(page, "Next, check it all");
  await expect(page.getByText(/^Train 12951, arrives /u)).toBeVisible();
  await press(page, "Send our reply");
  await expect(heading(page, "See you in")).toBeVisible();

  // Another day, on another phone: the same link.
  await page.evaluate(() => window.sessionStorage.clear());
  await page.goto(`${SITE_URL}/`);
  await page.goto(own.url);
  await press(page, "Reply to the invitation");
  await press(page, "Yes, that’s us");
  await expect(page).toHaveURL(`${SITE_URL}/rsvp/done`);
  await expectAccessible(page);
  await page.getByRole("link", { name: "Tell us how you travel" }).click();
  await expect(way(page, "The way there").getByRole("radio")).toHaveCount(0);
  await expect(page.getByText(/^Train 12951, arrives /u)).toBeVisible();
  await way(page, "The way home").getByRole("radio", { name: "By road" }).check();
  const leaving = page.getByLabel(/Day you leave/u);
  await leaving.fill((await leaving.getAttribute("max")) ?? "");
  await way(page, "Do you need a room?").getByRole("radio", { name: "No", exact: true }).check();
  await expectAccessible(page);
  await press(page, "Send to the RSVP team");

  await expect(page).toHaveURL(`${SITE_URL}/rsvp/done`);
  await expect(page.getByText(/^By road, leaving /u)).toBeVisible();
  await expect(page.getByText("You don’t need a room")).toBeVisible();
  await expect(page.getByRole("link", { name: "Tell us how you travel" })).toHaveCount(0);
  await page.goto(`${SITE_URL}/rsvp/travel`);
  await expect(page).toHaveURL(`${SITE_URL}/rsvp/done`);
});
