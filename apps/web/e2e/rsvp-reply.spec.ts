import type { Page } from "@playwright/test";

import { expect, expectAccessible, test } from "./support/fixtures";
import type { GuestHousehold } from "./support/guests-api";
import { API_URL, SITE_URL } from "./support/local-api";

/*
 * A guest's reply from what everybody eats to the thank you (GR-04, GR-06, GR-07, GR-09; D-369): a real browser, the
 * built site and a local API. Each page is checked with axe as it stands. Made-up guests on the seeded wedding.
 */

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

/** From the link to who comes to what. */
async function openReply(page: Page, { own }: GuestHousehold): Promise<void> {
  await page.goto(own.url);
  await page.getByRole("button", { name: "Reply to the invitation" }).click();
  await page.getByRole("button", { name: "Yes, that’s us" }).click();
  await expect(heading(page, "Who’s coming to what?")).toBeFocused();
}

const eats = (page: Page, name: string, food: string) =>
  page
    .getByRole("group", { name: `What ${name} eats` })
    .getByRole("radio", { name: food, exact: true })
    .check();

test("a household replies once, for everybody, and may bring somebody along (AC-10.1, AC-10.4)", async ({
  page,
  household,
}) => {
  const [first = ""] = household.functions;
  await openReply(page, household);
  await page.getByRole("button", { name: `${first}, Meera`, exact: true }).click();
  await page.getByRole("button", { name: "Add somebody" }).click();
  await expect(page.getByLabel("Their name")).toBeFocused();
  await expectAccessible(page);
  await page.getByLabel("Their name").fill("Priya Nair");
  await page.getByRole("button", { name: "Add them" }).click();
  await expect(page.getByText("Your invitation has no more room.", { exact: false })).toBeFocused();
  await page.getByRole("button", { name: "Next, meals" }).click();

  await expect(heading(page, "What does everyone eat?")).toBeFocused();
  await eats(page, "Rohan", "Veg");
  await page.getByRole("button", { name: "Next, check" }).click();
  await expect(page.getByText("Choose what they eat")).toHaveCount(2);
  await expectAccessible(page);
  await eats(page, "Meera", "Jain");
  await eats(page, "Priya Nair", "Vegan");
  await page.getByRole("button", { name: "Add an allergy or need, for Rohan" }).click();
  await page.getByLabel("Allergies, or food to avoid").fill("Peanuts");
  await page.reload();
  await expect(page.getByRole("button", { name: "Peanuts, for Rohan" })).toBeVisible();
  await page.getByRole("button", { name: "Next, check" }).click();

  await expect(heading(page, "Is this right?")).toBeFocused();
  await expect(page.getByText(`Not coming to ${first}`)).toBeVisible();
  await expect(page.getByText("Allergies: Peanuts")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Send our reply" }).click();

  await expect(page).toHaveURL(`${SITE_URL}/rsvp/done`);
  await expect(page.getByText("All three of you are on the list.")).toBeVisible();
  // What a guest needs is for the hospitality team: no page shows it again.
  await expect(page.getByText("Peanuts")).toHaveCount(0);
  await expectAccessible(page);

  // Sent once: every page that makes a reply leads to what was sent (AC-10.13).
  await page.goto(`${SITE_URL}/rsvp/meals`);
  await expect(page).toHaveURL(`${SITE_URL}/rsvp/done`);
});

test("the thank you gives the days as files, and takes a correction (GR-07, GR-09)", async ({
  page,
  household,
}) => {
  await openReply(page, household);
  await page.getByRole("button", { name: "Next, meals" }).click();
  await eats(page, "Rohan", "Veg");
  await eats(page, "Meera", "Veg");
  await page.getByRole("button", { name: "Next, check" }).click();
  await page.getByRole("button", { name: "Send our reply" }).click();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add to my calendar" }).click();
  const file = await download;
  expect(new URL(file.url()).origin).toBe(API_URL);
  expect(file.suggestedFilename()).toMatch(/\.ics$/u);
  await expect(heading(page, "See you in")).toBeVisible();

  await page.getByRole("link", { name: "Ask for a correction" }).click();
  await expect(heading(page, "What’s changed?")).toBeFocused();
  await expectAccessible(page);
  await page.getByLabel("Your message").fill("Meera isn’t coming to the sangeet.");
  await page.getByRole("radio", { name: "Call", exact: true }).check();
  await page.getByRole("button", { name: "Send to the RSVP team" }).click();
  await expect(heading(page, "The RSVP team has your message")).toBeFocused();
  await expectAccessible(page);
  await page.getByRole("link", { name: "Back to your reply" }).click();
  await expect(page).toHaveURL(`${SITE_URL}/rsvp/done`);
});
