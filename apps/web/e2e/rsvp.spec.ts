import {
  expect,
  expectAccessible,
  refreshNextRouter,
  test,
  turnstileActions,
} from "./support/fixtures";
import { stopLink } from "./support/guests-api";
import { API_URL, SITE_URL } from "./support/local-api";
import { everyRequest, expectSecretKept, sessionStorageValue } from "./support/secret-kept";

/*
 * A guest's pages from the link to who comes to what (GR-01 to GR-03, GR-08; D-364, D-367): a real browser, the built
 * site and a local API. Each page is checked with axe as it stands. Made-up guests on the seeded wedding.
 */

const LINK_KEY = "ampm.rsvp.link";
const SECRET_ROUTES = ["open", "start", "find", "new-link"].map(
  (route) => `${API_URL}/rsvp/${route}`,
);

test("a household opens its own link, says who comes to what, and a refresh loses nothing (AC-26.2)", async ({
  page,
  household: { own, wedding, functions },
}) => {
  const sent = everyRequest(page);
  await page.goto(own.url);
  await expect(page.getByRole("heading", { level: 1, name: wedding.name })).toBeVisible();
  await expect(page).toHaveURL(`${SITE_URL}/rsvp`);
  expect(await sessionStorageValue(page, LINK_KEY)).toBe(own.secret);
  await refreshNextRouter(page);
  expect(await page.evaluate(() => window.location.hash)).toBe("");
  await expectAccessible(page);

  await page.getByRole("button", { name: "Reply to the invitation" }).click();
  await expect(page).toHaveURL(`${SITE_URL}/rsvp/household`);
  await expect(page.getByRole("heading", { level: 1, name: "Is this you?" })).toBeFocused();
  await expect(page.getByText("The Kapoor household")).toBeVisible();
  // Nobody is named before they say it is them.
  await expect(page.getByText("Rohan")).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Yes, that’s us" }).click();
  await expect(page).toHaveURL(`${SITE_URL}/rsvp/coming`);
  const first = page.getByRole("button", { name: `${functions[0]}, Rohan`, exact: true });
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await expectAccessible(page);

  await page.reload();
  await expect(first).toHaveAttribute("aria-pressed", "false");
  const meera = page.getByRole("button", { name: `${functions[0]}, Meera`, exact: true });
  await expect(meera).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Is this you?" })).toBeVisible();
  await expectSecretKept(sent, { secret: own.secret, routes: SECRET_ROUTES });
});

test("a guest on a side’s link opens their household with the code they are sent (AC-10.11, AC-10.12)", async ({
  page,
  household: { shared, phone },
}) => {
  await page.goto(shared.url);
  await page.getByRole("button", { name: "Reply to the invitation" }).click();
  await page.getByLabel("Your name").fill("Rohan Kapoor");
  await page.getByLabel("Mobile number").fill(phone);
  await page.reload();
  await expect(page.getByLabel("Your name")).toHaveValue("Rohan Kapoor");
  await expect(page.getByLabel("Mobile number")).toHaveValue(phone);
  await expectAccessible(page);

  await page.getByRole("button", { name: "Find my invitation" }).click();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  await expect(page.getByText("The Kapoor household")).toHaveCount(0);
  await expectAccessible(page);
  // Never in production: there the code is only in the message.
  await page.getByRole("button", { name: "Use this code" }).click();
  await page.getByRole("button", { name: "Open my invitation" }).click();
  await expect(page.getByText("The Kapoor household")).toBeVisible();
  await expect(page.getByRole("button", { name: "Yes, that’s us" })).toBeVisible();
  expect(await turnstileActions(page)).toContain("rsvp_find");
  await expectAccessible(page);

  await page.getByLabel("Your name").fill("Someone Else");
  await expect(page.getByText("The Kapoor household")).toHaveCount(0);
  await page.getByRole("button", { name: "Find my invitation" }).click();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  await expect(page.getByRole("button", { name: "Use this code" })).toHaveCount(0);
  await page.getByRole("button", { name: "I didn’t get a code" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "We’ll confirm your invitation" }),
  ).toBeVisible();
  await expectAccessible(page);
});

test("a link that was stopped says so, and asks the RSVP team for another (GR-08)", async ({
  page,
  household,
}) => {
  await stopLink(household);
  await page.goto(household.own.url);
  await expect(
    page.getByRole("heading", { level: 1, name: "This link has stopped working" }),
  ).toBeVisible();
  await expect(page.getByText(household.wedding.name)).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Get a new link" }).click();
  await expect(page.getByLabel("Your name")).toBeFocused();
  await page.getByLabel("Your name").fill("Rohan Kapoor");
  await page.getByLabel("Mobile number").fill(household.phone);
  await page.getByRole("button", { name: "Ask for a new link" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "We’ve told the RSVP team" }),
  ).toBeVisible();
  await expectAccessible(page);
});

test.describe("at a desk", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("who comes to what is a table, a row for each person (Rsvp-Laptop)", async ({
    page,
    household: { own, functions },
  }) => {
    await page.goto(own.url);
    await page.getByRole("button", { name: "Reply to the invitation" }).click();
    await page.getByRole("button", { name: "Yes, that’s us" }).click();
    const row = page.getByRole("row", { name: /Rohan/ });
    await row.getByRole("button", { name: `Yes, ${functions[0]}, Rohan` }).click();
    await expect(row.getByRole("button", { name: `No, ${functions[0]}, Rohan` })).toBeVisible();
    await expect(page.getByRole("columnheader")).toHaveCount(functions.length + 1);
    await expectAccessible(page);
  });
});
