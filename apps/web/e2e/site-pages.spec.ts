import { expect, expectAccessible, test } from "./support/fixtures";
import { showPlace, type ShownPlace } from "./support/places";

/*
 * The site's own pages, which anybody can open, each read by axe on a phone and at a desk once it has all it shows.
 */

const PAGES = [
  ...["/", "/about", "/services", "/how-it-works", "/destinations", "/contact"],
  ...["/privacy", "/terms", "/refunds", "/access-help", "/no-such-page"],
];
const WIDTHS = { phone: { width: 412, height: 839 }, desk: { width: 1280, height: 900 } };
const A_PLACE = "a place's own page";

let place: ShownPlace;
test.beforeAll(async () => {
  place = await showPlace();
});
test.afterAll(() => place.putBack());

for (const [name, viewport] of Object.entries(WIDTHS)) {
  test.describe(`at a ${name}'s width`, () => {
    test.use({ viewport });

    for (const address of [...PAGES, A_PLACE]) {
      test(address, async ({ page }) => {
        await page.goto(address === A_PLACE ? place.address : address);
        await page.waitForLoadState("networkidle");
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expectAccessible(page);
      });
    }
  });
}
