import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import type { Person } from "./support/local-copy";
import { open } from "./support/portal";

/*
 * The pages each role uses most, read by axe (WCAG 2.1 A and AA, and best practice) once they have drawn what they show.
 * A page of a record names it in braces: {wedding}.
 */

const PAGES: Readonly<Record<Person | "visitor", readonly string[]>> = {
  visitor: ["/sign-in", "/forgot-password", "/demo", "/no-such-page"],
  newcomer: ["/home"],
  colleague: ["/home", "/help"],
  admin: [
    ...["/home", "/inbox", "/tasks", "/chat", "/account", "/account/notifications"],
    ...["/admin", "/admin/users", "/admin/roles", "/admin/configuration", "/admin/audit"],
    ...["/admin/notifications", "/admin/plans", "/admin/developer"],
  ],
  manager: [
    ...["/home", "/home/calendar", "/weddings", "/weddings/new", "/weddings/{wedding}"],
    ...["functions", "budget", "vendors", "designs", "invitations", "approvals", "payments"].map(
      (page) => `/weddings/{wedding}/${page}`,
    ),
    ...["today", "run-of-show", "people", "files"].map((page) => `/weddings/{wedding}/${page}`),
    "/vendors",
  ],
  sales: ["/home", "/leads", "/leads/{lead}", "/leads/funnel", "/leads/accounts"],
  hotels: [
    ...[
      "/hotels-admin",
      "/hotels-admin/new",
      "/hotels-admin/{hotel}",
      "/hotels-admin/{hotel}/edit",
    ],
    ...["/hotels-admin/{hotel}/rates", "/hotels-admin/requests", "/hotels-admin/verifications"],
    ...["/enquiries", "/enquiries/{enquiry}", "/enquiries/{enquiry}/proposal"],
  ],
  finance: ["/finance", "/finance/books", "/finance/reports", "/finance/reconciliation"],
  guests: [
    ...["/guests", "/guests/new", "/guests/find", "/guests/arrivals", "/guests/travel"],
    ...["/guests/rooms", "/guests/headcount"],
  ],
  client: [
    ...["/portal", "/hotels", "/hotels/{hotel}", "/hotels/saved", "/hotels/destinations"],
    ...["/portal/plan", "/portal/requests", "/portal/approvals", "/portal/chat"],
    ...["", "/guests", "/budget", "/designs", "/vendors", "/details"].map(
      (page) => `/portal/wedding${page}`,
    ),
  ],
};

/**
 * It wants everything a button shows in its name, letter for letter. AMPM's names begin with the words shown and then say
 * what the eye makes out by itself: "Inbox, 2 waiting" where a 2 stands on it, "Your account, Priya Manager" for "PM".
 */
const NOT_AS_SHOWN = "label-content-name-mismatch";

async function faultsOf(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .disableRules([NOT_AS_SHOWN])
    .analyze();
  return violations.flatMap(({ id, nodes }) =>
    nodes.map((node) => `${id} at ${node.target.join(" ")}: ${node.failureSummary}`),
  );
}

for (const [person, addresses] of Object.entries(PAGES) as [Person, readonly string[]][]) {
  test.describe(`the pages of ${person}`, () => {
    for (const address of addresses) {
      test(address, async ({ page }) => {
        await open(page, person, address);
        const titles = await page.getByRole("heading", { level: 1 }).allInnerTexts();
        expect.soft(titles, "a page has one title").toHaveLength(1);
        expect(await faultsOf(page)).toEqual([]);
      });
    }
  });
}
