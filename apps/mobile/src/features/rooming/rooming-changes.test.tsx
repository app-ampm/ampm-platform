import { setToday } from "../../test/clock";
import { fireEvent, pressWhenReady as press, screen, waitFor, within } from "../../test/render";
import {
  failure,
  ok,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { RoomingScreen } from "./rooming-screen";
import {
  BOARD,
  boardFixture,
  EMPTY,
  FULL,
  HERITAGE_ID,
  KEPT,
  LATA,
  LEFT,
  MEERA,
  RAO,
  ROHAN,
  roomingApi,
  STEP_FREE,
  teamMe,
  VED,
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
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: string | RegExp) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name }));
};
const sentTo = (api: WeddingsApi) =>
  written(api).map(({ method, path, body }) => ({ method, path, body }));
const waitForSent = async (api: WeddingsApi, ...sent: object[]) =>
  waitFor(() => expect(sentTo(api)).toEqual(sent));

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("a room for a family", () => {
  it("is one of those they fit in, and all of them go", async () => {
    const home = { ...RAO, people: RAO.people.slice(0, 2) };
    const api = await show(
      roomingApi(teamMe("RG"), { waiting: waitingFixture({ items: [home] }) }),
    );
    await press(`roomless-${RAO.household.id}`);
    expect(await screen.findByText("They asked: The ground floor, please")).toBeOnTheScreen();
    expect(screen.getByTestId("place-submit")).toBeDisabled();
    await choose("place-room", /^Room 14/);
    await fireEvent.press(await screen.findByText("Put them in room 14"));
    await waitForSent(api, {
      method: "PUT",
      path: `${BOARD}/${STEP_FREE.id}/people`,
      body: { guestIds: home.people.map(({ guestId }) => guestId), isMove: false },
    });
    expect(await screen.findByText("Rao family: in room 14")).toBeOnTheScreen();
  });

  it("may be two rooms, when no one room has a bed for each", async () => {
    const api = await show(roomingApi(teamMe("RG")));
    await press(`roomless-${RAO.household.id}`);
    expect(await screen.findByTestId("place-none")).toBeOnTheScreen();
    for (const { name } of RAO.people.slice(2)) {
      await fireEvent.press(screen.getByRole("checkbox", { name }));
    }
    await choose("place-room", /^Room 14/);
    await press("place-submit");
    await waitForSent(api, {
      method: "PUT",
      path: `${BOARD}/${STEP_FREE.id}/people`,
      body: { guestIds: RAO.people.slice(0, 2).map(({ guestId }) => guestId), isMove: false },
    });
  });

  it("is none, when nobody is ticked", async () => {
    await show(roomingApi(teamMe("RG")));
    await press(`roomless-${RAO.household.id}`);
    for (const { name } of RAO.people) {
      await fireEvent.press(await screen.findByRole("checkbox", { name }));
    }
    expect(screen.getByText("Tick who goes in the room.")).toBeOnTheScreen();
    expect(screen.getByTestId("place-submit")).toBeDisabled();
  });

  it("joins those who are in it already, but not somebody off the guest list", async () => {
    const gone = { ...ROHAN, standing: "gone" } as const;
    const board = boardFixture({ rooms: [{ ...FULL, people: [gone, MEERA] }] });
    const api = await show(roomingApi(teamMe("HL"), { board }));
    await press(`roomless-${LATA.household.id}`);
    await choose("place-room", /^Room 211/);
    await press("place-submit");
    await waitForSent(api, {
      method: "PUT",
      path: `${BOARD}/${FULL.id}/people`,
      body: { guestIds: [MEERA.guestId, LATA.people[0]?.guestId], isMove: false },
    });
  });

  it("is not needed when they sleep elsewhere, and what they asked for stays", async () => {
    const stay = `${BOARD}/homes/${RAO.household.id}`;
    const rooms = { needsRoom: "no", wishes: RAO.wishes, hotels: [], rooms: [] };
    const api = await show(roomingApi(teamMe("RG"), { routes: { [stay]: () => ok(rooms) } }));
    await press(`roomless-${RAO.household.id}`);
    await fireEvent.press(await screen.findByText("They sleep elsewhere"));
    await waitForSent(api, {
      method: "PUT",
      path: stay,
      body: { needsRoom: "no", wishes: RAO.wishes },
    });
    expect(await screen.findByText("Rao family: no room needed")).toBeOnTheScreen();
  });

  it("says why when somebody else took it first", async () => {
    const path = `${BOARD}/${STEP_FREE.id}/people`;
    const api = roomingApi(teamMe("RG"), {
      routes: { [path]: () => failure("CONFLICT", 409, "Lata Iyer has room 211 already.") },
    });
    await show(api);
    await press(`roomless-${LATA.household.id}`);
    await choose("place-room", /^Room 14/);
    await press("place-submit");
    expect(await screen.findByText("Lata Iyer has room 211 already.")).toBeOnTheScreen();
    expect(screen.getByTestId("place-sheet")).toBeOnTheScreen();
  });
});

describe("a room that is opened", () => {
  it("says who is in it, for which nights, and lets Hospitality confirm it", async () => {
    const board = boardFixture({
      rooms: [{ ...FULL, status: "proposed", notes: "A cot by the window", extraBeds: 1 }],
    });
    const api = await show(roomingApi(teamMe("HL"), { board }));
    await press(`room-${FULL.id}`);
    const sheet = within(await screen.findByTestId("room-sheet"));
    for (const text of [
      "To confirm",
      "Rohan Kapoor",
      "Lake-view suite, Lake wing, Second floor",
      "11 to 15 February 2027, 4 nights",
      "2 of 4",
      "A cot by the window",
    ]) {
      expect(sheet.getByText(text)).toBeOnTheScreen();
    }
    await press("room-confirm");
    await waitForSent(api, {
      method: "POST",
      path: `${BOARD}/status`,
      body: { roomIds: [FULL.id], status: "confirmed" },
    });
    expect(await screen.findByText("Room 211: confirmed")).toBeOnTheScreen();
  });

  it("lets somebody go to another room, or out of it", async () => {
    const api = await show(roomingApi(teamMe("PM")));
    await fireEvent.press(await roomsAre());
    await press(`room-move-${ROHAN.guestId}`);
    expect(await screen.findByText("Move Rohan Kapoor")).toBeOnTheScreen();
    await choose("place-room", /^Room 212/);
    await press("place-submit");
    const moved = {
      method: "PUT",
      path: `${BOARD}/${EMPTY.id}/people`,
      body: { guestIds: [ROHAN.guestId], isMove: true },
    };
    await waitForSent(api, moved);
    // The sheet covers the board until the move has its answer.
    await waitFor(() => expect(screen.queryByText("Move Rohan Kapoor")).toBeNull());
    await fireEvent.press(await roomsAre());
    await press(`room-take-out-${MEERA.guestId}`);
    await waitForSent(api, moved, {
      method: "PUT",
      path: `${BOARD}/${FULL.id}/people`,
      body: { guestIds: [ROHAN.guestId, VED.guestId] },
    });
    expect(await screen.findByText("Meera Kapoor has no room now")).toBeOnTheScreen();
  });

  it("is on the gold band when somebody in it no longer comes, and one press takes them out", async () => {
    const api = await show(roomingApi(teamMe("RG")));
    const band = within(await screen.findByTestId("rooming-look-again"));
    expect(band.getByText("Nikhil Joshi is not coming and still has room 111.")).toBeOnTheScreen();
    await press("rooming-fix");
    await fireEvent.press(await screen.findByText("Take Nikhil Joshi out"));
    await waitForSent(api, {
      method: "PUT",
      path: `${BOARD}/${LEFT.id}/people`,
      body: { guestIds: [] },
    });
  });

  it("is taken off the board after a yes, which says what it costs", async () => {
    const api = await show(roomingApi(teamMe("PM")));
    await fireEvent.press(await roomsAre());
    await press("room-take-off");
    expect(await screen.findByText("Take room 211 off the board?")).toBeOnTheScreen();
    expect(
      screen.getByText("Rohan, Meera and Ved will have no room. The hotel hears it from you."),
    ).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await fireEvent.press(screen.getByRole("button", { name: "Take it off" }));
    await waitForSent(api, {
      method: "POST",
      path: `${BOARD}/status`,
      body: { roomIds: [FULL.id], status: "cancelled" },
    });
  });
});

describe("rooms on the board", () => {
  it("are added by their numbers, for the nights the hotel holds them", async () => {
    const api = await show(roomingApi(teamMe("HL")));
    await press("rooming-add");
    await choose("room-kind", /^Heritage room/);
    await type("room-numbers", "115-116");
    await type("room-wing", "Lake wing");
    await fireEvent.press(await screen.findByRole("checkbox", { name: /Step-free/ }));
    await press("room-submit");
    await waitForSent(api, {
      method: "POST",
      path: BOARD,
      body: {
        categoryId: HERITAGE_ID,
        checkIn: "2027-02-11",
        checkOut: "2027-02-15",
        wing: "Lake wing",
        floor: null,
        extraBeds: 0,
        isStepFree: true,
        isApart: false,
        keptFor: null,
        notes: null,
        numbers: ["115", "116"],
      },
    });
    expect(await screen.findByText("2 rooms on the board")).toBeOnTheScreen();
  });

  it("are not added without a kind", async () => {
    const api = await show(roomingApi(teamMe("SA")));
    await press("rooming-add");
    await press("room-submit");
    expect(await screen.findByText("Choose a kind of room")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });

  it("are changed one by one, and only what changed is sent", async () => {
    const api = await show(roomingApi(teamMe("PM")));
    await press(`room-${EMPTY.id}`);
    await press("room-edit");
    await type("room-extra-beds", "1");
    await press("room-submit");
    await waitForSent(api, {
      method: "PATCH",
      path: `${BOARD}/${EMPTY.id}`,
      body: { extraBeds: 1 },
    });
    expect(await screen.findByText("Room 212: saved")).toBeOnTheScreen();
  });

  it("are confirmed a wing at a time, without one that needs a look", async () => {
    const proposed = { ...FULL, status: "proposed" } as const;
    const board = boardFixture({ rooms: [proposed, EMPTY, KEPT, LEFT] });
    const api = await show(roomingApi(teamMe("HL"), { board }));
    await fireEvent.press(await screen.findByText("Confirm 2 rooms"));
    await waitForSent(api, {
      method: "POST",
      path: `${BOARD}/status`,
      body: { roomIds: [FULL.id, KEPT.id], status: "confirmed" },
    });
  });

  it("are asked for while there are none, or where they are held first", async () => {
    const board = boardFixture({ rooms: [] });
    const view = await renderWithApi(
      <RoomingScreen weddingId={WEDDING_ID} />,
      roomingApi(teamMe("RG"), { board }).fetch,
    );
    expect(await screen.findByTestId("rooming-none")).toBeOnTheScreen();
    expect(screen.queryByTestId("rooming-add")).toBeNull();
    await fireEvent.press(await screen.findByRole("button", { name: "Add rooms" }));
    expect(await screen.findByTestId("room-form-sheet")).toBeOnTheScreen();
    view.clear();
  });

  it("send whoever comes too early to the rooms that are held", async () => {
    await show(roomingApi(teamMe("RG"), { board: boardFixture({ rooms: [], held: [] }) }));
    expect(await screen.findByTestId("rooming-none-held")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("See the wedding’s rooms"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/rooms",
      params: { projectId: WEDDING_ID },
    });
  });
});
