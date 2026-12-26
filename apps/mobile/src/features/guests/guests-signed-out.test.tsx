import type { ReactElement } from "react";

import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { ArrivalsScreen } from "../arrivals/arrivals-screen";
import { DeparturesScreen } from "../departures/departures-screen";
import { FindGuestScreen } from "../find-guest/find-guest-screen";
import { GuestDataScreen } from "../guest-data/guest-data-screen";
import { GuestHelpScreen } from "../guest-help/guest-help-screen";
import { GuestLinksScreen } from "../guest-links/guest-links-screen";
import { RoomingScreen } from "../rooming/rooming-screen";
import { TravelScreen } from "../travel/travel-screen";
import { GuestImportScreen } from "./guest-import-screen";
import { GuestsListScreen } from "./guests-list-screen";
import { failure, guestsApi, guestsMe, ok, renderWithApi, TODAY } from "./guests.test-utils";
import { HeadcountScreen } from "./headcount-screen";
import { HouseholdFormScreen } from "./household-form-screen";

/* Every page about the guests, for somebody whose session is over: the way to sign in, never a page that waits. */

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  }),
}));

const THE_WEDDINGS = "/projects-admin/weddings";
const signedOut = () => failure("unauthenticated", 401);
/** With every part of a wedding switched on, the day itself too. */
const ASHA = guestsMe(["SA"], { features: ["weddings", "guests", "wedding_day"] });

type Page = readonly [name: string, page: ReactElement, signIn: string];
/** The pages that open on the soonest wedding of whoever looks. */
const OF_A_WEDDING: readonly Page[] = [
  ["the guests", <GuestsListScreen key="guests" />, "Sign in to view the guests"],
  ["the headcount", <HeadcountScreen key="headcount" />, "Sign in to view the headcount"],
  ["the rooms", <RoomingScreen key="rooms" />, "Sign in to view the rooms"],
  ["the travel", <TravelScreen key="travel" />, "Sign in to view the travel"],
  ["the arrivals", <ArrivalsScreen key="arrivals" />, "Sign in to view the arrivals"],
  ["the departures", <DeparturesScreen key="departures" />, "Sign in to view the departures"],
  ["find a guest", <FindGuestScreen key="find" />, "Sign in to find a guest"],
  ["guest help", <GuestHelpScreen key="help" />, "Sign in to see who needs help"],
  ["the calls and links", <GuestLinksScreen key="links" />, "Sign in to view the calls and links"],
  ["a new household", <HouseholdFormScreen key="household" />, "Sign in to add a household"],
  ["an import", <GuestImportScreen key="import" />, "Sign in to import guests"],
];
const THEIR_DETAILS: Page = [
  "guests’ details",
  <GuestDataScreen key="details" />,
  "Sign in to find a guest",
];

beforeEach(() => {
  setToday(TODAY);
  mockReplace.mockClear();
});

it.each([...OF_A_WEDDING, THEIR_DETAILS])(
  "asks a signed-out person to sign in: %s",
  async (_name, page, signIn) => {
    await renderWithApi(page, guestsApi(ASHA, { "/me": signedOut }).fetch);
    expect(await screen.findByText(signIn)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  },
);

it.each(OF_A_WEDDING)(
  "asks somebody whose session ends while the app is open, too: %s",
  async (_name, page, signIn) => {
    const api = guestsApi(ASHA, { [THE_WEDDINGS]: signedOut });
    // Both lists of weddings are refused, those that are closing too.
    const fetch: typeof api.fetch = (input, init) =>
      String(input).includes("view=closing")
        ? Promise.resolve(signedOut())
        : api.fetch(input, init);
    await renderWithApi(page, fetch);
    expect(await screen.findByText(signIn)).toBeOnTheScreen();
    expect(screen.queryByText(/^No wedding/)).toBeNull();
  },
);

it("offers to try again when who is asking, or their weddings, could not be read", async () => {
  let isDown = true;
  const down = (data: unknown) => () => (isDown ? failure("internal", 500) : ok(data));
  const routes = {
    "/me": down(ASHA),
    [THE_WEDDINGS]: down({ items: [], nextCursor: null }),
  };
  await renderWithApi(<HeadcountScreen />, guestsApi(ASHA, routes).fetch);
  const again = await screen.findByRole("button", { name: /try again/i });
  isDown = false;
  await fireEvent.press(again);
  expect(await screen.findByTestId("headcount-no-wedding")).toBeOnTheScreen();
});
