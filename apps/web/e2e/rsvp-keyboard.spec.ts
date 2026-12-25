import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./support/fixtures";

/*
 * A whole reply with the keyboard alone (AC-16.3; D-371): everything to press is reached with Tab, in the window when it
 * is, and says what it is. What a screen reader says of it aloud is walked by hand on a phone.
 */

/** More stops than any of the pages has. */
const MOST_STOPS = 60;

/** Goes on with Tab until the focus is on `target`, each stop on the way being somewhere the reader can see. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let stop = 0; stop < MOST_STOPS; stop += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
    const focused = page.locator(":focus");
    if ((await focused.count()) > 0) await expect(focused).toBeInViewport();
  }
  throw new Error(`Tab never reached ${String(target)}`);
}

async function pressByKey(page: Page, target: Locator, key: "Enter" | "Space"): Promise<void> {
  await tabTo(page, target);
  await page.keyboard.press(key);
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const eats = (page: Page, name: string) => page.getByRole("group", { name: `What ${name} eats` });

/** Chooses the first food for somebody: Tab goes into the group, Space takes it. */
async function chooseVeg(page: Page, name: string): Promise<void> {
  const veg = eats(page, name).getByRole("radio", { name: "Veg", exact: true });
  await pressByKey(page, veg, "Space");
  await expect(veg).toBeChecked();
}

test("a household replies with the keyboard alone, and hears where it is and what is missing", async ({
  page,
  household: { own, functions },
}) => {
  const [first = ""] = functions;
  await page.goto(own.url);
  await expect(button(page, "Reply to the invitation")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await pressByKey(page, button(page, "Reply to the invitation"), "Enter");

  // Each step starts at its heading, so a screen reader says it, and tells how far along it is.
  await expect(heading(page, "Is this you?")).toBeFocused();
  await expect(page.getByRole("img", { name: "Step 2 of 6" })).toBeVisible();
  await pressByKey(page, button(page, "Yes, that’s us"), "Enter");

  await expect(heading(page, "Who’s coming to what?")).toBeFocused();
  const answer = button(page, `${first}, Meera`);
  await pressByKey(page, answer, "Space");
  await expect(answer).toHaveAttribute("aria-pressed", "false");
  await pressByKey(page, button(page, "Next, meals"), "Enter");

  await expect(heading(page, "What does everyone eat?")).toBeFocused();
  await pressByKey(page, button(page, "Next, check"), "Enter");
  // The first choice that is missing takes the focus, and says what it needs and of whom.
  const missing = eats(page, "Rohan").getByRole("radio").first();
  await expect(missing).toBeFocused();
  await expect(missing).toHaveAccessibleDescription("Choose what they eat");
  await chooseVeg(page, "Rohan");
  await chooseVeg(page, "Meera");
  await pressByKey(page, button(page, "Add an allergy or need, for Meera"), "Enter");
  await tabTo(page, page.getByLabel("Allergies, or food to avoid"));
  await page.keyboard.type("Peanuts");
  await pressByKey(page, button(page, "Next, check"), "Enter");

  await expect(heading(page, "Is this right?")).toBeFocused();
  await pressByKey(page, button(page, "Send our reply"), "Enter");
  await expect(heading(page, "See you in")).toBeFocused();
  await expect(page.getByText("Both of you are on the list.")).toBeVisible();
});
