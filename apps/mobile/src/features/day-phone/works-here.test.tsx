import type { PhoneStanding } from "@ampm/api-client";

import { dayMe } from "@/features/wedding-readiness/readiness.test-utils";

import { offlineFetch, renderWithApi } from "../../test/api";
import { act, screen } from "../../test/render";
import { needsSignalFor, worksHere } from "./kept-words";
import { keeperOf } from "./keeper.test-utils";
import { WorksHere } from "./works-here";

/* D-412: a page says that it goes on without a signal only where that is so. */

const standing = (opens: number): PhoneStanding => ({
  ...{ heardAt: "2027-02-13T15:00:00.000Z", signInEndsAt: null, opens },
  ...{ waiting: [], notTaken: [] },
});
const open = (kept: PhoneStanding | null) =>
  renderWithApi(<WorksHere text="The guest list is on your phone." />, offlineFetch, {
    kept: keeperOf(kept).kept,
  });

it("says so on a phone that keeps a wedding just now", async () => {
  await open(standing(1));
  expect(await screen.findByText("Works without a signal")).toBeOnTheScreen();
});

it.each([
  ["keeps none", standing(0)],
  ["keeps nothing at all", null],
])("says nothing where the phone %s", async (_name, kept) => {
  await open(kept);
  await act(async () => undefined);
  expect(screen.queryByTestId("works-here")).toBeNull();
});

it("names only what is the reader's (AmOffline)", () => {
  const withGuests = { ...dayMe("PM"), features: ["weddings", "guests", "wedding_day"] };
  expect(worksHere(withGuests)).toEqual([
    "Run of show",
    "Guest list and check-in",
    "Roster, checks and incidents",
    "Who arrives",
    "Artists and the stage",
    "Your own tasks",
  ]);
  expect(needsSignalFor(withGuests).map(({ key }) => key)).toEqual(["papers", "chat"]);
  // While the guests are switched off nothing of theirs is named.
  expect(worksHere(dayMe("PM"))).not.toContain("Guest list and check-in");
  // The accounts read nothing of a wedding's day but its functions.
  expect(worksHere(dayMe("FA")).join()).not.toMatch(/ncidents/);
});
