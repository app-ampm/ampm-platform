import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { ME_DEMO } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import {
  familyGuestsApi,
  KAPOOR,
  TRAVEL_NUMBERS,
  TRAVEL_PATH,
  withGuests,
  type GuestsShown,
} from "./family-guests.fixtures";

/* How the guests come and go home, on the family's page of them (CP-31, CP-32, D-391). */

jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);

async function show(shown: GuestsShown = {}) {
  const api = familyGuestsApi(shown);
  await renderWithApi(<WeddingScreen section="guests" />, api.fetch);
  await screen.findByRole("header", { name: "251 are coming" });
  return api;
}
const openKapoors = async () => {
  await fireEvent.press(await screen.findByLabelText(/^Kapoor family/));
  return within(await screen.findByTestId("household-sheet"));
};

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2027-02-11T09:30:00.000Z");
});

it("says how many come on which day, and how many are here", async () => {
  await show();
  const card = within(await screen.findByTestId("family-travel"));
  expect(card.getByRole("header", { name: "When they come" })).toBeOnTheScreen();
  expect(card.getByLabelText("7 people here")).toBeOnTheScreen();
  expect(card.getByText("7 people are here. 4 are still to come.")).toBeOnTheScreen();
  expect(card.getByLabelText("Fri 12 Feb: 4 come, 1 goes home")).toBeOnTheScreen();
  expect(card.getByText(/^240 people haven’t said yet/)).toBeOnTheScreen();
});

it("says nothing of it before anybody told", async () => {
  await show({ travel: { ...TRAVEL_NUMBERS, told: 0, here: 0, days: [] } });
  await screen.findByTestId("households-card");
  expect(screen.queryByTestId("family-travel")).toBeNull();
});

it("has a household's journeys on its sheet", async () => {
  await show();
  const sheet = await openKapoors();
  expect(await sheet.findByText("How they travel")).toBeOnTheScreen();
  expect(sheet.getByText("Not said yet")).toBeOnTheScreen();
  expect(
    sheet.getByLabelText(/^Coming, flight from Mumbai: Thursday 11 February, 10:40, Meera/),
  ).toBeOnTheScreen();
});

it("leaves the guests readable when the journeys can't be read", async () => {
  await show({
    extra: {
      [`GET ${TRAVEL_PATH}`]: () => failure("internal", 500, "no"),
      [`GET ${TRAVEL_PATH}/households/${KAPOOR.id}`]: () => failure("internal", 500, "no"),
    },
  });
  expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  const sheet = await openKapoors();
  expect(await sheet.findByText("Meera Kapoor")).toBeOnTheScreen();
  expect(await sheet.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
});

it("asks for none of it for a demo", async () => {
  const { asked } = await show({ me: withGuests(ME_DEMO) });
  expect(asked.some(({ pathname }) => pathname.startsWith(TRAVEL_PATH))).toBe(false);
  expect(screen.queryByTestId("family-travel")).toBeNull();
});
