import path from "node:path";

import type { Page } from "@playwright/test";

import { expect, test } from "./support/fixtures";
import { expectAccessibleAtBothWidths, openSection } from "./support/form-pages";
import { freshMobile, REPO_ROOT } from "./support/local-api";
import { signIn } from "./support/sign-in";

/*
 * Uploads on the hotel form end to end (D-197, Slice 9b): a real browser, the built site and a local API
 * (stub antivirus, local storage). A fact sheet PDF and a photo are chosen through the page's own
 * buttons, sent, checked and kept; the photo takes a caption; each page passes axe at a phone's width and
 * a desktop's, and a picture of the section is kept at 390, 768 and 1440 wide for the review.
 */

const CONTENT = path.join(REPO_ROOT, "apps/api/test/fixtures/content");
const SECTION = "Fact sheet, photos and floor plans";

/** Chooses a file through a slot's own button, as a person would, the file picker answered. */
async function choose(page: Page, buttonName: RegExp, file: string): Promise<void> {
  const picker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: buttonName }).click();
  await (await picker).setFiles(path.join(CONTENT, file));
}

/** A picture of the whole page at a width, kept with the run's results. */
async function pictureAt(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.screenshot({ path: `test-results/uploads-${width}.png`, fullPage: true });
}

test("9b: a fact sheet and a photo are sent, checked and kept; the photo takes a caption", async ({
  page,
  formLink,
}) => {
  await signIn(page, formLink.url, {
    fullName: "Asha Rao",
    designation: "Sales Manager",
    mobile: freshMobile(),
  });
  await openSection(page, SECTION);
  const sheet = page.getByRole("group", { name: "Property fact sheet" });
  await expect(sheet.getByText("Nothing sent yet.")).toBeVisible();
  await expectAccessibleAtBothWidths(page);

  await choose(page, /^Choose files: Property fact sheet/, "reportlab-5.0.0-plain.pdf");
  const kept = sheet.getByRole("listitem").filter({ hasText: "reportlab-5.0.0-plain.pdf" });
  await expect(kept.getByText("Kept", { exact: true })).toBeVisible();
  await expect(
    kept.getByRole("button", { name: "Remove reportlab-5.0.0-plain.pdf" }),
  ).toBeVisible();

  const photos = page.getByRole("group", { name: "Photos of the property" });
  await choose(page, /^Choose photos: Photos of the property/, "pillow-12.2.0.jpg");
  const photo = photos.getByRole("listitem").first();
  await expect(photo.getByText("Kept", { exact: true })).toBeVisible();
  await photo.getByLabel("Caption").fill("Lobby at dusk");
  const saved = page.waitForResponse((answer) => answer.request().method() === "PATCH");
  await page.keyboard.press("Tab");
  expect((await saved).status()).toBe(200);
  // The picture is still there once the caption is saved, and it loads (a thumbnail link from the
  // API, which the page's CSP allows), named by its caption.
  const picture = photo.getByRole("img", { name: "Lobby at dusk" });
  await expect(picture).toBeVisible();
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expectAccessibleAtBothWidths(page);

  for (const width of [390, 768, 1440]) await pictureAt(page, width);

  await page.reload();
  await expect(sheet.getByText("reportlab-5.0.0-plain.pdf")).toBeVisible();
  await expect(photos.getByRole("img", { name: "Lobby at dusk" })).toBeVisible();
});
