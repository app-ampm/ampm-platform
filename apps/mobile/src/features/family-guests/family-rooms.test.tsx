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
  ROOM_NUMBERS,
  ROOMS_PATH,
  withGuests,
  type GuestsShown,
} from "./family-guests.fixtures";

/* Where the guests sleep, on the family's page of them (CP-31, CP-32, D-385). */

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
  setToday("2026-12-22T06:30:00.000Z");
});

it("says how many rooms are given out, and of which kind", async () => {
  await show();
  const card = within(await screen.findByTestId("family-rooms"));
  expect(card.getByRole("header", { name: "Rooms" })).toBeOnTheScreen();
  expect(card.getByLabelText("5 rooms given out")).toBeOnTheScreen();
  expect(card.getByLabelText("42 rooms left")).toBeOnTheScreen();
  expect(card.getByLabelText("Heritage room: 2 of 35 given out")).toBeOnTheScreen();
  expect(card.getByText(/^93 people have no room yet/)).toBeOnTheScreen();
});

it("says nothing of rooms before a hotel holds any", async () => {
  const none = { ...ROOM_NUMBERS, held: 0, given: 0, kinds: [] };
  await show({ rooms: none });
  await screen.findByTestId("households-card");
  expect(screen.queryByTestId("family-rooms")).toBeNull();
});

it("has a household's room, its people and nights on its sheet", async () => {
  await show();
  const sheet = await openKapoors();
  expect(await sheet.findByText("They have a room")).toBeOnTheScreen();
  expect(
    sheet.getByLabelText(/^Lake-view suite, The Lake Pavilion: Meera Kapoor, Rohan Kapoor/),
  ).toBeOnTheScreen();
});

it("leaves the guests readable when the rooms can't be read", async () => {
  await show({
    extra: {
      [`GET ${ROOMS_PATH}`]: () => failure("internal", 500, "no"),
      [`GET ${ROOMS_PATH}/households/${KAPOOR.id}`]: () => failure("internal", 500, "no"),
    },
  });
  expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  const sheet = await openKapoors();
  expect(await sheet.findByText("Meera Kapoor")).toBeOnTheScreen();
  expect(await sheet.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
});

it("asks for none of it for a demo", async () => {
  const { asked } = await show({ me: withGuests(ME_DEMO) });
  expect(asked.some(({ pathname }) => pathname.startsWith(ROOMS_PATH))).toBe(false);
  expect(screen.queryByTestId("family-rooms")).toBeNull();
});
