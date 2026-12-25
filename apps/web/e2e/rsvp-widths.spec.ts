import type { Page } from "@playwright/test";

import { expectNoSidewaysScroll, expectTouchable } from "./support/fits";
import { expect, expectAccessible, test } from "./support/fixtures";
import { stopLink } from "./support/guests-api";
import { walkBeside, walkReply, type LookAt, type WalkLanguage } from "./support/rsvp-walk";

/*
 * Every page a guest can come to, on a phone, a tablet and a desk, in English and in Hindi (AC-16.1, AC-16.2, AC-16.4;
 * D-371): it passes axe, doesn't scroll sideways and has nothing too small to press. Made-up guests on the seeded
 * wedding. A picture of each page is kept in test-results/rsvp/.
 */

const WIDTHS = [
  { width: 375, height: 812 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
] as const;
const LANGUAGES: readonly { readonly language: WalkLanguage; readonly called: string }[] = [
  { language: "en", called: "English" },
  { language: "hi", called: "Hindi" },
];

/** Checks a page as it stands, and keeps a picture of it. */
const looking =
  (page: Page, kept: string): LookAt =>
  async (at) => {
    await expectAccessible(page);
    await expectNoSidewaysScroll(page, at);
    await expectTouchable(page, at);
    const path = `test-results/rsvp/${kept}-${at.replace(/\W+/gu, "-")}.png`;
    await page.screenshot({ path, fullPage: true });
  };

/** The typefaces the page has fetched. */
const facesIn = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    const fetched = [...document.fonts].filter(({ status }) => status === "loaded");
    return fetched.map(({ family }) => family.replaceAll('"', "")).join(", ");
  });

test("the typeface Hindi is read in is fetched by who reads Hindi, and nobody else", async ({
  page,
  household,
}) => {
  await page.goto(household.own.url);
  await expect(page.getByRole("button", { name: "Reply to the invitation" })).toBeVisible();
  expect(await facesIn(page)).toMatch(/Manrope/u);
  expect(await facesIn(page)).not.toMatch(/Noto Sans Devanagari/u);
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect.poll(() => facesIn(page)).toMatch(/Noto Sans Devanagari/u);
});

for (const viewport of WIDTHS) {
  for (const { language, called } of LANGUAGES) {
    test.describe(`${viewport.width} wide, in ${called}`, () => {
      test.use({ viewport });
      const kept = `${language}-${viewport.width}`;

      test("a whole reply", async ({ page, travelling }) => {
        await walkReply({
          page,
          household: travelling,
          language,
          look: looking(page, `${kept}-reply`),
        });
      });

      test("the pages beside a reply", async ({ page, household }) => {
        const walk = { page, household, language, look: looking(page, `${kept}-beside`) };
        await walkBeside(walk, () => stopLink(household));
      });
    });
  }
}
