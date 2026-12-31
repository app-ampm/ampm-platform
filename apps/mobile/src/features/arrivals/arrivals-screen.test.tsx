import type { StaffRoleCode } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  ok,
  renderWithApi,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import {
  BOARD,
  FULL,
  LAKE,
  personFixture,
  roomFixture,
  teamMe,
} from "../rooming/rooming.test-utils";
import { ANIL, JOSHI_FLIGHT, RAO_FLIGHT, TRAIN, TRAVEL } from "../travel/travel.test-utils";
import { ArrivalsScreen } from "./arrivals-screen";
import { arrivalsApi } from "./arrivals.test-utils";

const ANIL_IN = { ...personFixture("0101", ANIL.name), guestId: ANIL.guestId };
const LAKE_NAMED = { id: LAKE.id, name: LAKE.name };
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const show = async (role: StaffRoleCode, api: WeddingsApi = arrivalsApi(teamMe(role))) => {
  await renderWithApi(<ArrivalsScreen weddingId={WEDDING_ID} />, api.fetch);
  return api;
};
const row = (journey: { readonly id: string }) => screen.findByTestId(`arrival-${journey.id}`);
const press = async (name: string) => fireEvent.press(await screen.findByRole("button", { name }));
/** The day's figures in one line, each with its word: "0Here4Still to come0Late". */
const figures = () => screen.getByTestId("arrivals-bar");
/** Every household on the list, top to bottom. */
const order = () =>
  screen
    .getAllByTestId(/^arrival-018f/)
    .map((button) => String(button.props.accessibilityLabel).split(",")[0]);

beforeEach(() => {
  // The flight's half hour has begun.
  setToday("2027-02-12T10:20:00+05:30");
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the day the guests come (TW-56, D-390)", () => {
  it("has who comes with their time, their room and their car", async () => {
    await show("HL");
    // The rooms and the cars are read by themselves, and come a moment after the row.
    expect(
      await screen.findByLabelText(
        /6E 2131 from Mumbai\. Room 214; Lake Suite, no number yet, Van 1/,
      ),
    ).toBe(await row(RAO_FLIGHT));
    expect(screen.getByText("Nobody is here yet. 4 are still to come.")).toBeOnTheScreen();
    expect(figures()).toHaveTextContent("0Here4Still to come0Late");
    expect(order()).toEqual(["Joshi family", "Rao family", "Iyer"]);
  });

  it("marks a household as here with one press, and keeps its place under the finger", async () => {
    const api = await show("HL");
    await row(RAO_FLIGHT);
    await press("Joshi family: here");
    await waitFor(() => expect(figures()).toHaveTextContent("1Here3Still to come0Late"));
    expect(written(api)).toEqual([
      expect.objectContaining({
        path: `${TRAVEL}/${JOSHI_FLIGHT.id}/arrived`,
        body: { isHere: true },
      }),
    ]);
    expect(order()).toEqual(["Joshi family", "Rao family", "Iyer"]);
    expect(screen.queryByRole("button", { name: "Joshi family: here" })).toBeNull();
    expect(screen.getByRole("button", { name: "Rao family: here" })).toBeOnTheScreen();
  });

  it("takes it back from the household's own pop-up", async () => {
    const here = { ...RAO_FLIGHT, arrivedAt: "2027-02-12T05:22:00.000Z" };
    const api = await show("RG", arrivalsApi(teamMe("RG"), { journeys: [here, TRAIN] }));
    await fireEvent.press(await row(RAO_FLIGHT));
    const sheet = await screen.findByTestId("arrival-sheet");
    expect(within(sheet).getByText("10:52")).toBeOnTheScreen();
    expect(within(sheet).queryByText("It comes at another time")).toBeNull();
    await press("They’re not here yet");
    await waitFor(() => expect(written(api)[0]?.body).toEqual({ isHere: false }));
    expect(await screen.findByRole("button", { name: "Rao family: here" })).toBeOnTheScreen();
  });

  it("checks a household into its room at the hotel's desk, on the wedding's days (D-423)", async () => {
    const me = teamMe("HL");
    const theirs = { ...FULL, number: null, checkIn: "2027-02-12", people: [ANIL_IN] };
    // Of the same household, and on another journey.
    const others = roomFixture({ status: "confirmed", people: [personFixture("0999", "Dev Rao")] });
    const desk = `${BOARD}/${theirs.id}/desk`;
    const api = arrivalsApi(
      { ...me, features: [...(me.features ?? []), "wedding_day"] },
      {
        routes: {
          [`${BOARD}/homes/${RAO_FLIGHT.household.id}`]: () =>
            ok({ needsRoom: "yes", wishes: null, hotels: [LAKE_NAMED], rooms: [theirs, others] }),
          [desk]: () => ok({ rooms: [{ ...theirs, status: "checked_in", number: "214" }] }),
        },
      },
    );
    await show("HL", api);
    await fireEvent.press(await row(RAO_FLIGHT));
    expect(await screen.findByTestId(`desk-check-in-${theirs.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`desk-check-in-${others.id}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`desk-check-in-${theirs.id}`));
    await fireEvent.changeText(await screen.findByTestId("check-in-number"), "214");
    await press("They have the key");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { path: desk, body: { seen: "confirmed", status: "checked_in", number: "214" } },
      ]),
    );
    expect(await screen.findByText("Room 214: checked in")).toBeOnTheScreen();
  });

  it("says whom to ring, and gives the whole flight a new time", async () => {
    const api = await show("HL");
    await fireEvent.press(await row(RAO_FLIGHT));
    const sheet = await screen.findByTestId("arrival-sheet");
    expect(await within(sheet).findByText("Sunita Rao")).toBeOnTheScreen();
    expect(await within(sheet).findByRole("button", { name: "Call Mahesh" })).toBeOnTheScreen();
    expect(within(sheet).getByText("Lake Suite, no number yet")).toBeOnTheScreen();
    await press("It comes at another time");
    expect(await screen.findByText(/^It was to come at 10:40\. .*3 people, 2 house/)).toBeVisible();
    await fireEvent.changeText(screen.getByTestId("late-time"), "11:20");
    expect(screen.getByText("40 min late")).toBeOnTheScreen();
    await press("Save");
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          path: `${TRAVEL}/${JOSHI_FLIGHT.id}/late`,
          body: { time: "11:20" },
        }),
      ]),
    );
    await waitFor(() => expect(figures()).toHaveTextContent("0Here1Still to come3Late"));
    expect(await screen.findByText("6E2131: 40 min late")).toBeOnTheScreen();
  });

  it("shows whom each car waits for, on a phone under the households with a way down to it", async () => {
    mockWindow.width = 390;
    await show("HL");
    await row(RAO_FLIGHT);
    expect(screen.getByTestId("arrivals-to-cars")).toBeOnTheScreen();
    const car = await screen.findByTestId(/^car-arrival-/);
    expect(within(car).getByText("Van 1")).toBeOnTheScreen();
    expect(within(car).getByText("Mahesh. 0 of 2 here")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Call Mahesh" })).toBeOnTheScreen();
  });

  it("leads to those of the day before whom nobody marked", async () => {
    setToday("2027-02-13T09:00:00+05:30");
    const saturday = { ...TRAIN, date: "2027-02-13" };
    await show("HL", arrivalsApi(teamMe("HL"), { journeys: [RAO_FLIGHT, saturday] }));
    expect(await screen.findByText("Saturday 13 February")).toBeOnTheScreen();
    await press("2 not marked on Fri 12 Feb");
    expect(await screen.findByText("Friday 12 February")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Rao family: here" })).toBeOnTheScreen();
  });

  it("is read by the Project Manager, who marks nobody", async () => {
    await show("PM");
    await fireEvent.press(await row(RAO_FLIGHT));
    await screen.findByTestId("arrival-sheet");
    expect(screen.queryByText("They’re here")).toBeNull();
    expect(screen.queryByText("It comes at another time")).toBeNull();
  });

  it("is no page of the Creative Director's", async () => {
    await show("CD");
    expect(await screen.findByText("Arrivals aren’t part of your role")).toBeOnTheScreen();
  });

  it("still lists who comes when the rooms and numbers could not be read", async () => {
    const routes = { [`${TRAVEL}/arrivals`]: () => failure("INTERNAL", 500) };
    await show("HL", arrivalsApi(teamMe("HL"), { routes }));
    expect(await screen.findByText(/Rooms and phone numbers/)).toBeOnTheScreen();
    expect(await row(RAO_FLIGHT)).toBeOnTheScreen();
  });

  it("says that nobody has told yet, and nothing while guests are switched off", async () => {
    await show("HL", arrivalsApi(teamMe("HL"), { journeys: [] }));
    expect(await screen.findByTestId("arrivals-none")).toBeOnTheScreen();
  });
});
