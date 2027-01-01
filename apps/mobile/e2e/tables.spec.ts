import { expect, test, type Page } from "@playwright/test";

import type { Person } from "./support/local-copy";
import { open } from "./support/portal";

/*
 * A table stands in its columns on a laptop, with every one of them in sight. A table beside the menus, or beside a side
 * column, has a good deal less room than the window, and what didn't fit used to be out of sight at its right edge, with
 * nothing to say so.
 */

/** Who opens a page, and the narrowest window it has its table in, where that is not every one. */
const PAGES: readonly (readonly [Person, string, from?: number])[] = [
  // The roles are a list of their names on a tablet.
  ["admin", "/admin/roles", 1280],
  ["admin", "/admin/users"],
  ["admin", "/weddings"],
  ["admin", "/guests"],
  ["admin", "/hotels-admin/{hotel}/details"],
  ["admin", "/weddings/{wedding}/budget"],
  ["admin", "/weddings/{wedding}/files"],
  ["admin", "/weddings/{wedding}/payments"],
  ["admin", "/weddings/{wedding}/vendors"],
  ["hotels", "/hotels-admin"],
  ["hotels", "/hotels-admin/{hotel}/rates"],
];

/** A tablet on its side, where the menus leave the page the least, and the two commonest laptops. */
const WIDTHS = [1024, 1280, 1366];

/** The tables in columns that are in sight. */
const tablesOf = (page: Page) => page.getByTestId("data-table-columns").filter({ visible: true });

/** What each of them has out of sight, in pixels, once the page has arranged itself for its new width and stands still. */
async function outOfSight(page: Page): Promise<number[]> {
  let before: string | undefined;
  for (;;) {
    const sizes = await tablesOf(page).evaluateAll((tables) =>
      tables.map(({ scrollWidth, clientWidth }) => [clientWidth, scrollWidth - clientWidth]),
    );
    if (JSON.stringify(sizes) === before) return sizes.map(([, hidden = 0]) => hidden);
    before = JSON.stringify(sizes);
    await page.waitForTimeout(250);
  }
}

for (const [person, address, from = 0] of PAGES) {
  test(`${address} at a desk`, async ({ page }, { project }) => {
    test.skip(project.name === "phone", "a phone shows a table's rows as blocks");
    await open(page, person, address);
    await expect(tablesOf(page).first()).toBeVisible();
    for (const width of WIDTHS.filter((each) => each >= from)) {
      await page.setViewportSize({ width, height: 900 });
      const hidden = await outOfSight(page);
      expect.soft(hidden.length, `in columns at ${width}`).toBeGreaterThan(0);
      expect.soft(Math.max(0, ...hidden), `out of sight at ${width}`).toBeLessThanOrEqual(1);
    }
  });
}
