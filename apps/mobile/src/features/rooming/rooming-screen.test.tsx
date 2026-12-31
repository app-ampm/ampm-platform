import type { StaffRoleCode } from "@ampm/core";

import { everyAnswer } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  guestsMe,
  ok,
  renderWithApi,
  TODAY,
  TWO_WEDDINGS,
  WEDDING,
  WEDDING_ID,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { RoomingScreen } from "./rooming-screen";
import {
  BOARD,
  boardFixture,
  FULL,
  heldRoutes,
  LATA,
  MEERA,
  ROHAN,
  roomingApi,
  teamMe,
  waitingFixture,
} from "./rooming.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const show = async (api: WeddingsApi) => {
  await renderWithApi(<RoomingScreen weddingId={WEDDING_ID} />, api.fetch);
  return api;
};
const roomsAre = () => screen.findByTestId(`room-${FULL.id}`);
beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the rooming board (TW-55, D-383)", () => {
  it("has who waits beside the rooms by wing, kind and floor", async () => {
    await show(roomingApi(teamMe("RG")));
    const full = within(await roomsAre());
    expect(full.getByText("211")).toBeOnTheScreen();
    expect(full.getByText("2 of 3")).toBeOnTheScreen();
    expect(full.getByText("Rohan, Meera and Ved")).toBeOnTheScreen();
    expect(
      await screen.findByText("3 of 47 rooms given out. 5 guests have no room yet."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "No room yet, 5" })).toBeOnTheScreen();
    expect(screen.getByText("Rao family, 4")).toBeOnTheScreen();
    expect(screen.getByText("The ground floor, please")).toBeOnTheScreen();
    expect(screen.getByText("Heritage room")).toBeOnTheScreen();
    expect(screen.getAllByText(/^\d rooms?, sleeps \d$/)).toHaveLength(2);
    expect(screen.getByText("Ground floor")).toBeOnTheScreen();
    expect(screen.getByText("3 of 5 given out")).toBeOnTheScreen();
    expect(screen.queryByText("No number")).toBeNull();
    await fireEvent.press(screen.getByText("Garden wing"));
    expect(screen.getByText("No number")).toBeOnTheScreen();
    expect(screen.queryByText("211")).toBeNull();
  });

  it("says who comes before their room starts, and opens it", async () => {
    const day = { roomId: FULL.id, end: "comes_before", day: "2027-02-10" } as const;
    const daysWithoutRoom = [ROHAN, MEERA].map(({ guestId }) => ({ ...day, guestId }));
    await show(roomingApi(teamMe("RG"), { board: boardFixture({ daysWithoutRoom }) }));
    expect(await screen.findByText("2 guests have a night without a room")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("See who"));
    await fireEvent.press(await screen.findByTestId(`without-room-${FULL.id}`));
    const said = "Rohan and Meera: they come on Wed 10 Feb, room 211 starts on Thu 11 Feb.";
    expect(await screen.findByText(said)).toBeOnTheScreen();
  });

  it("has the rooms first on a phone, with a way down to who waits", async () => {
    mockWindow.width = 390;
    await show(roomingApi(teamMe("RG")));
    expect(await roomsAre()).toBeOnTheScreen();
    expect(await screen.findByText("See the 5 without a room")).toBeOnTheScreen();
    expect(await screen.findByText("Rao family, 4")).toBeOnTheScreen();
  });

  it("opens on the soonest wedding, and another one is picked over it", async () => {
    const api = roomingApi(teamMe("RG"), { routes: TWO_WEDDINGS });
    await renderWithApi(<RoomingScreen />, api.fetch);
    expect(await roomsAre()).toBeOnTheScreen();
    expect(screen.queryByText("All weddings")).toBeNull();
  });

  it("finds a family among many, and shows those who sleep elsewhere", async () => {
    const many = Array.from({ length: 8 }, (_unused, at) => ({
      ...LATA,
      household: { id: `018f0000-0000-7000-8000-00000070000${at}`, name: `Home ${at}` },
    }));
    const api = await show(roomingApi(teamMe("RG"), { waiting: waitingFixture({ items: many }) }));
    await fireEvent.changeText(await screen.findByLabelText("Find a family"), "rao");
    await waitFor(() =>
      expect(api.sent.some(({ query }) => query.get("search") === "rao")).toBe(true),
    );
    await fireEvent.press(screen.getByText("2 households sleep elsewhere"));
    await waitFor(() =>
      expect(api.sent.some(({ query }) => query.get("show") === "not_needed")).toBe(true),
    );
    expect(await screen.findByText("Sleeping elsewhere")).toBeOnTheScreen();
    expect(screen.getByText("Back to those without a room")).toBeOnTheScreen();
  });
});

describe("what the hotels hold, beside the board", () => {
  const heldRooms = async (role: StaffRoleCode) => {
    const api = roomingApi(teamMe(role), { routes: heldRoutes });
    const client = await renderWithApi(<RoomingScreen weddingId={WEDDING_ID} />, api.fetch);
    await screen.findByTestId("rooming-held");
    await everyAnswer(client);
    return api;
  };

  it("is locked, with what AMPM pays for whoever may read it", async () => {
    await heldRooms("HT");
    const panel = within(screen.getByTestId("rooming-held"));
    expect(panel.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(panel.getByText("35 rooms")).toBeOnTheScreen();
    expect(panel.getByText("12 more asked for")).toBeOnTheScreen();
    expect(panel.getByText("12 January")).toBeOnTheScreen();
    expect(panel.getByText("₹9,500 a night")).toBeOnTheScreen();
  });

  it("says nothing of a rate to anybody else, and never asks for one", async () => {
    const api = await heldRooms("HL");
    expect(screen.getByText("35 rooms")).toBeOnTheScreen();
    expect(screen.queryByText("We pay")).toBeNull();
    expect(api.sent.some(({ path }) => path.endsWith("/our-rates"))).toBe(false);
  });
});

describe("whose board it is", () => {
  /** What a role is offered on the board, and in a room that is given out. */
  const offered = async (role: StaffRoleCode) => {
    const board = boardFixture({ rooms: [{ ...FULL, status: "proposed" }] });
    const api = roomingApi(teamMe(role), { board });
    const client = await renderWithApi(<RoomingScreen weddingId={WEDDING_ID} />, api.fetch);
    await fireEvent.press(await roomsAre());
    await screen.findByTestId("room-sheet");
    await everyAnswer(client);
    const has = (testID: string) => screen.queryByTestId(testID) !== null;
    return {
      add: has("rooming-add"),
      waiting: api.sent.some(({ path }) => path === `${BOARD}/waiting`),
      move: has(`room-move-${ROHAN.guestId}`),
      edit: has("room-edit"),
      confirm: has("room-confirm"),
      takeOff: has("room-take-off"),
    };
  };
  const ALL = { add: true, waiting: true, move: true, edit: true, confirm: true, takeOff: true };

  it.each([
    ["SA", ALL],
    ["HL", ALL],
    ["RG", { ...ALL, confirm: false, takeOff: false }],
    ["PM", { ...ALL, add: false, confirm: false }],
    [
      "HT",
      { add: false, waiting: false, move: false, edit: false, confirm: false, takeOff: false },
    ],
  ] as const)("%s", async (role, expected) => {
    expect(await offered(role)).toEqual(expected);
  });

  it("is nobody else's, and nobody's while the guests are switched off", async () => {
    await show(roomingApi(teamMe("CD")));
    expect(await screen.findByText("The rooms aren’t part of your role")).toBeOnTheScreen();
    const off = roomingApi({ ...teamMe("RG"), features: ["weddings"] });
    await renderWithApi(<RoomingScreen weddingId={WEDDING_ID} />, off.fetch);
    expect(await screen.findByText("The guest list isn’t open yet")).toBeOnTheScreen();
    expect(off.sent.some(({ path }) => path === BOARD)).toBe(false);
  });

  it("shows nothing to somebody on no wedding", async () => {
    const none = { "/projects-admin/weddings": () => ok({ items: [], nextCursor: null }) };
    await renderWithApi(<RoomingScreen />, roomingApi(guestsMe(["RG"]), { routes: none }).fetch);
    expect(await screen.findByText("No wedding yet")).toBeOnTheScreen();
  });

  it("can be asked for again when it could not be read", async () => {
    let fails = true;
    const routes = {
      [BOARD]: () => (fails ? failure("INTERNAL", 500) : ok(boardFixture())),
    };
    await show(roomingApi(teamMe("RG"), { routes }));
    const retry = await screen.findByRole("button", { name: /try again/i });
    fails = false;
    await fireEvent.press(retry);
    expect(await roomsAre()).toBeOnTheScreen();
  });

  it("keeps the rooms when only the list of who waits fails", async () => {
    await show(
      roomingApi(teamMe("RG"), {
        routes: { [`${WEDDING}/rooms/waiting`]: () => failure("INTERNAL", 500) },
      }),
    );
    expect(await roomsAre()).toBeOnTheScreen();
    expect(await screen.findByText("3 of 47 rooms given out.")).toBeOnTheScreen();
  });
});
