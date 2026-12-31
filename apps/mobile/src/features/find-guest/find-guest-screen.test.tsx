import type { HouseholdRooms, StaffRoleCode } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { carsFixture } from "../cars/cars.test-utils";
import {
  failure,
  GUESTS,
  guestsMe,
  KAPOOR,
  KAPOOR_ID,
  lataListed,
  renderWithApi,
  rohanListed,
  WEDDING_ID,
  written,
} from "../guests/guests.test-utils";
import { FULL, teamMe } from "../rooming/rooming.test-utils";
import { homeFixture, RAO_FLIGHT, TRAVEL, travelApi } from "../travel/travel.test-utils";
import { FindGuestScreen } from "./find-guest-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const STAY: HouseholdRooms = {
  hotels: [],
  needsRoom: "yes",
  wishes: null,
  rooms: [{ ...FULL, number: "213" }],
};
const found = (...items: readonly unknown[]): Route => {
  return () => ok({ items, nextCursor: null });
};

interface Given {
  readonly me?: ReturnType<typeof teamMe>;
  readonly routes?: Readonly<Record<string, Route>>;
}

async function show(role: StaffRoleCode, { me = teamMe(role), routes = {} }: Given = {}) {
  const api = travelApi(me, {
    cars: carsFixture(),
    homes: { [KAPOOR_ID]: homeFixture() },
    routes: {
      [GUESTS]: found(rohanListed),
      [`${WEDDING_ROOMS}/${KAPOOR_ID}`]: () => ok(STAY),
      [`${TRAVEL}/${RAO_FLIGHT.id}/arrived`]: () => ok({ journeys: [] }),
      ...routes,
    },
  });
  await renderWithApi(<FindGuestScreen weddingId={WEDDING_ID} />, api.fetch);
  return api;
}
const WEDDING_ROOMS = KAPOOR.replace(`/households/${KAPOOR_ID}`, "/rooms/homes");
const search = async (words: string) =>
  fireEvent.changeText(await screen.findByTestId("find-guest-search"), words);
/** What the list was searched for, one after the other. */
const searches = ({ sent }: Awaited<ReturnType<typeof show>>) =>
  sent
    .filter(({ path }) => path === GUESTS)
    .map(({ query }) => [query.get("projectId"), query.get("search")]);

beforeEach(() => {
  setToday("2027-02-12T10:20:00+05:30");
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("finding a guest (TW-50, D-391)", () => {
  it("asks for nobody before a word is typed", async () => {
    const api = await show("HL");
    expect(await screen.findByText("Who are you looking for?")).toBeOnTheScreen();
    expect(searches(api)).toEqual([]);
  });

  it("opens the one household it finds: who, their food, room, journey, car and number", async () => {
    const api = await show("HL");
    await search("kapoor");
    expect(await screen.findByText("Room 213, groom’s side")).toBeOnTheScreen();
    expect(screen.getByText("Rohan Kapoor")).toBeOnTheScreen();
    expect(await screen.findByText("Allergic to Peanuts")).toBeOnTheScreen();
    expect(await screen.findByText("Coming, 6E 2131 from Mumbai")).toBeOnTheScreen();
    expect(await screen.findByText(/Van 1, Mahesh/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Call Rohan Kapoor" })).toBeOnTheScreen();
    expect(searches(api)).toEqual([[WEDDING_ID, "kapoor"]]);
  });

  it("keeps what they are allergic to in the team’s own box, and out of sight for the others", async () => {
    await show("HL");
    await search("kapoor");
    const box = await screen.findByTestId("found-needs");
    expect(within(box).getByText("Allergic to Peanuts")).toBeOnTheScreen();
    expect(within(box).getByText(/Clients never see this/)).toBeOnTheScreen();
  });

  it("has no such box for somebody who may not read it", async () => {
    const me = guestsMe([], {
      customCapabilities: [
        "guests.family_groups_guests_standard.read:assigned",
        "projects.wedding_projects.read:assigned",
      ],
    });
    const api = await show("HL", { me });
    await search("kapoor");
    expect(await screen.findByText("Groom’s side, Family, 3 people")).toBeOnTheScreen();
    expect(screen.queryByTestId("found-needs")).toBeNull();
    expect(api.sent.map(({ path }) => path)).not.toContain(`${KAPOOR}/needs`);
  });

  it("says with one press that they are here", async () => {
    const api = await show("HL");
    await search("kapoor");
    await fireEvent.press(await screen.findByTestId(`found-here-${RAO_FLIGHT.id}`));
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          path: `${TRAVEL}/${RAO_FLIGHT.id}/arrived`,
          body: { isHere: true },
        }),
      ]),
    );
  });

  it("offers that to nobody who only reads the travel", async () => {
    await show("PM");
    await search("kapoor");
    expect(await screen.findByText("Coming, 6E 2131 from Mumbai")).toBeOnTheScreen();
    expect(screen.queryByTestId(`found-here-${RAO_FLIGHT.id}`)).toBeNull();
  });

  it("opens the household that is pressed when it finds several", async () => {
    await show("HL", { routes: { [GUESTS]: found(rohanListed, lataListed) } });
    await search("a");
    expect(await screen.findByTestId(`found-${lataListed.household.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("found-card")).toBeNull();
    await fireEvent.press(screen.getByTestId(`found-${KAPOOR_ID}`));
    expect(await screen.findByTestId("found-card")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("found-open"));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, householdId: KAPOOR_ID } }),
    );
  });

  it("keeps the list beside the open household at a desk", async () => {
    mockWindow.width = 1440;
    await show("HL", { routes: { [GUESTS]: found(rohanListed, lataListed) } });
    await search("a");
    expect(await screen.findByText(/Press one to see/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`found-${KAPOOR_ID}`));
    expect(await screen.findByTestId("found-card")).toBeOnTheScreen();
    expect(screen.getByTestId(`found-${KAPOOR_ID}`)).toBeSelected();
    expect(screen.getByTestId(`found-${lataListed.household.id}`)).not.toBeSelected();
  });

  it("says so when it finds nobody", async () => {
    await show("HL", { routes: { [GUESTS]: found() } });
    await search("zzz");
    expect(await screen.findByText("Nobody like that is on the list")).toBeOnTheScreen();
  });

  it("can be tried again when the search fails", async () => {
    await show("HL", { routes: { [GUESTS]: () => failure("internal_error", 500) } });
    await search("kapoor");
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });

  it("keeps the rest when their rooms can’t be read", async () => {
    await show("HL", {
      routes: { [`${WEDDING_ROOMS}/${KAPOOR_ID}`]: () => failure("internal_error", 500) },
    });
    await search("kapoor");
    expect(await screen.findByText("Coming, 6E 2131 from Mumbai")).toBeOnTheScreen();
    expect(await screen.findByText(/Their rooms/)).toBeOnTheScreen();
  });

  it("is not there while the guests are switched off", async () => {
    await show("HL", { me: { ...teamMe("HL"), features: ["weddings"] } });
    expect(await screen.findByTestId("guests-off")).toBeOnTheScreen();
    expect(screen.queryByTestId("find-guest-search")).toBeNull();
  });
});
