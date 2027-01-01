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
import { BOARD, FULL, LAKE, personFixture, teamMe } from "../rooming/rooming.test-utils";
import { ANIL, GOING_HOME, SUNITA } from "../travel/travel.test-utils";
import { DeparturesScreen } from "./departures-screen";
import {
  DEPARTURES,
  departuresApi,
  departuresFixture,
  JOSHIS,
  LEFT_AT,
  leavingPerson,
  RAOS,
  seeOffMe,
} from "./departures.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const show = async (role: StaffRoleCode, api: WeddingsApi = departuresApi(seeOffMe(role))) => {
  await renderWithApi(<DeparturesScreen weddingId={WEDDING_ID} />, api.fetch);
  return api;
};
const press = async (name: string | RegExp) =>
  fireEvent.press(await screen.findByRole("button", { name }));
/** The day's figures in one line, each with its word: "2Left1Still to leave". */
const figures = () => screen.getByTestId("departures-bar");
const openRaos = async () => {
  await fireEvent.press(await screen.findByTestId(`leaving-${GOING_HOME.id}`));
  return screen.findByTestId("leaving-sheet");
};

beforeEach(() => setToday("2027-02-15T10:52:00+05:30"));

describe("the days the guests go home (TW-55, D-424)", () => {
  it("has who goes today with their time, their room and what takes them", async () => {
    await show("HL");
    expect(
      await screen.findByLabelText(/^Rao family, 2\. 19:05\. 6E 2132 to Mumbai\. Room 214/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Joshi family, 1\. Nobody wrote down how/)).toBeOnTheScreen();
    expect(screen.getByText("Nobody has left yet. 3 are still to leave.")).toBeOnTheScreen();
  });

  it("marks a household as gone with one press", async () => {
    const api = await show("RG");
    await press("Rao family: left");
    await waitFor(() => expect(figures()).toHaveTextContent("2Left1Still to leave"));
    const guestIds = [ANIL.guestId, SUNITA.guestId];
    expect(written(api)).toMatchObject([
      { method: "PUT", path: DEPARTURES, body: { guestIds, outcome: "left" } },
    ]);
    expect(screen.queryByRole("button", { name: "Rao family: left" })).toBeNull();
    expect(screen.getByText("Left 10:52")).toBeOnTheScreen();
  });

  it("says it of some of them, and takes it back for one", async () => {
    const api = await show("HL");
    const sheet = await openRaos();
    expect(within(sheet).getByText("Who goes now")).toBeOnTheScreen();
    await fireEvent.press(within(sheet).getByTestId(`leaving-tick-${SUNITA.guestId}`));
    await press("1 of them never came");
    await waitFor(() =>
      expect(written(api)[0]?.body).toEqual({ guestIds: [ANIL.guestId], outcome: "never_came" }),
    );
    expect(await screen.findByText("1 of 2 gone")).toBeOnTheScreen();
    await openRaos();
    await press(`${ANIL.name}: still here`);
    await waitFor(() =>
      expect(written(api)[1]?.body).toEqual({ guestIds: [ANIL.guestId], outcome: null }),
    );
    await waitFor(() => expect(figures()).toHaveTextContent("0Left3Still to leave"));
  });

  it("checks their room out at the hotel's desk, from the same pop-up", async () => {
    const people = [{ ...personFixture("0101", ANIL.name), guestId: ANIL.guestId }];
    const room = { ...FULL, status: "checked_in" as const, checkedInAt: LEFT_AT, people };
    const desk = `${BOARD}/${room.id}/desk`;
    const hotels = [{ id: LAKE.id, name: LAKE.name }];
    const api = departuresApi(seeOffMe("HL"), departuresFixture(), {
      [`${BOARD}/homes/${RAOS.household.id}`]: () =>
        ok({ needsRoom: "yes", wishes: null, hotels, rooms: [room] }),
      [desk]: () => ok({ rooms: [{ ...room, status: "checked_out", checkedOutAt: LEFT_AT }] }),
    });
    await show("HL", api);
    await openRaos();
    await fireEvent.press(await screen.findByTestId(`desk-check-out-${room.id}`));
    await waitFor(() => expect(written(api)).toMatchObject([{ method: "PUT", path: desk }]));
    expect(await screen.findByText(/checked out$/)).toBeOnTheScreen();
  });

  it("leads to those of the day before who are still here", async () => {
    const homes = [{ ...RAOS, date: "2027-02-14" }, JOSHIS];
    await show("HL", departuresApi(seeOffMe("HL"), departuresFixture(homes)));
    await press("2 still here from Sun 14 Feb");
    expect(await screen.findByRole("button", { name: "Rao family: left" })).toBeOnTheScreen();
  });

  it("marks nobody before the wedding begins, and says from when", async () => {
    setToday("2027-02-10T10:00:00+05:30");
    await show("HL");
    expect(await screen.findByText(/^Who has left is marked here from 11 Feb/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Rao family: left" })).toBeNull();
    // None of them has come yet, so nobody is "still here".
    expect(screen.queryByText(/still here/i)).toBeNull();
  });

  it("is read by the Project Manager, who marks nobody", async () => {
    const homes = [{ ...RAOS, people: [leavingPerson(ANIL, { standing: "never_came" })] }, JOSHIS];
    await show("PM", departuresApi(seeOffMe("PM"), departuresFixture(homes)));
    expect(await screen.findByLabelText(/^Rao family, 1\. 19:05\. Never came/)).toBeOnTheScreen();
    expect(screen.queryByText("They’ve left")).toBeNull();
    await openRaos();
    expect(screen.queryByTestId("leaving-left")).toBeNull();
    expect(screen.queryByRole("button", { name: /still here$/ })).toBeNull();
  });

  it("says why when it can't be read, and that there is nobody yet", async () => {
    const routes = { [DEPARTURES]: () => failure("internal", 500) };
    const view = departuresApi(seeOffMe("HL"), departuresFixture(), routes);
    const rendered = await renderWithApi(<DeparturesScreen weddingId={WEDDING_ID} />, view.fetch);
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
    await rendered.unmount();
    await show("HL", departuresApi(seeOffMe("HL"), departuresFixture([])));
    expect(await screen.findByTestId("departures-none")).toBeOnTheScreen();
  });

  it("isn't there while the wedding day is switched off, nor for a role without it", async () => {
    const rendered = await renderWithApi(
      <DeparturesScreen weddingId={WEDDING_ID} />,
      departuresApi(teamMe("HL")).fetch,
    );
    expect(await screen.findByTestId("guests-off")).toBeOnTheScreen();
    await rendered.unmount();
    await show("CD");
    expect(await screen.findByTestId("guests-off")).toBeOnTheScreen();
  });
});
