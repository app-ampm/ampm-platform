import { expect, test } from "./support/fixtures";
import { SITE_URL } from "./support/local-api";
import { madeUpPassport } from "./support/made-up-passport";

/*
 * An ID for the hotel from a guest's own page (AC-10.9, D-393): a real browser, the built site and a local API with a
 * restricted store. Made-up guests on the seeded wedding, and an invented passport.
 */

test("an ID is sent after the reply, once, and nothing of it comes back", async ({
  page,
  travelling: { own },
}) => {
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await page.goto(own.url);
  await press("Reply to the invitation");
  await press("Yes, that’s us");
  await expect(page).toHaveURL(`${SITE_URL}/rsvp/coming`);
  // Before the reply there is nothing to send: the page leads back to it.
  await page.goto(`${SITE_URL}/rsvp/identity`);
  await expect(page).toHaveURL(`${SITE_URL}/rsvp/coming`);
  await press("Next, meals");
  for (const name of ["Rohan", "Meera"]) {
    const food = page.getByRole("group", { name: `What ${name} eats` });
    await food.getByRole("radio", { name: "Veg", exact: true }).check();
  }
  await press("Next, how you travel");
  await press("Next, check it all");
  await press("Send our reply");

  await page.getByRole("link", { name: "Send the ID" }).click();
  await page.getByLabel("Whose ID is it?").selectOption({ label: "Meera" });
  const kind = page.getByRole("group", { name: "What are you sending?" });
  await kind.getByRole("radio", { name: "Voter ID" }).check();
  await page.getByLabel("Last 4 characters of its number").fill("B456");
  await page.getByRole("checkbox", { name: /^Meera agrees/u }).check();
  const file = page.locator('input[type="file"]');
  const sheet = { name: "guests.csv", mimeType: "text/csv", buffer: Buffer.from("name\nMeera") };
  await file.setInputFiles(sheet);
  await press("Send the ID");
  await expect(page.getByText("Send a photo (JPEG or PNG) or a PDF.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose another" })).toBeFocused();
  // Only the file is chosen again: the rest is as it was.
  await file.setInputFiles(await madeUpPassport(page));
  await press("Send the ID");
  await expect(page.getByText("We have Meera’s ID. Now the next one.")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "Meera" })).toContainText("We have it");
  await expect(page.locator("body")).not.toContainText("B456");
  const kept = await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }));
  expect(kept).not.toMatch(/B456|voter/iu);
});
