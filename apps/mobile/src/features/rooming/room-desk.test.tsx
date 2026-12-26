import type { HouseholdRooms, MeResponse, RoomOnBoard } from "@ampm/core";

import { failure, ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, pressWhenReady as press, screen } from "../../test/render";
import { renderWithApi, WEDDING_ID, written } from "../guests/guests.test-utils";
import { HouseholdRoomsPanel } from "./household-rooms-panel";
import { RoomingScreen } from "./rooming-screen";
import { BOARD, boardFixture, FULL, LAKE, roomingApi, teamMe } from "./rooming.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const CAME = "2027-02-11T08:35:00.000Z";
const DESK = `${BOARD}/${FULL.id}/desk`;
const KAPOORS = { id: FULL.people[0]?.household.id ?? "", projectId: WEDDING_ID, name: "Kapoor" };
const UNNUMBERED: RoomOnBoard = { ...FULL, number: null };
const IN: RoomOnBoard = { ...FULL, status: "checked_in", checkedInAt: CAME };
const OUT: RoomOnBoard = { ...IN, status: "checked_out", checkedOutAt: "2027-02-11T09:00:00.000Z" };

const onTheDay = (role: Parameters<typeof teamMe>[0]): MeResponse => {
  const me = teamMe(role);
  return { ...me, features: [...(me.features ?? []), "wedding_day"] };
};

/** The hotel's desk: what is pressed is how the room then stands, wherever it is read. */
function deskApi(me: MeResponse, first: RoomOnBoard, refuses?: Route) {
  let room = first;
  const home = (): HouseholdRooms => ({
    ...{ needsRoom: "yes", wishes: null, hotels: [{ id: LAKE.id, name: LAKE.name }] },
    rooms: [room],
  });
  return roomingApi(me, {
    board: boardFixture({ rooms: [room] }),
    routes: {
      [BOARD]: () => ok(boardFixture({ rooms: [room] })),
      [`${BOARD}/homes/${KAPOORS.id}`]: () => ok(home()),
      [DESK]: (init) => {
        if (refuses) return refuses(init);
        const { status, number = room.number } = JSON.parse(String(init?.body));
        const stood = { checked_in: IN, checked_out: OUT, confirmed: FULL }[String(status)] ?? room;
        room = { ...stood, number };
        return ok({ rooms: [room] });
      },
    },
  });
}

const showHome = async (role: Parameters<typeof teamMe>[0], room: RoomOnBoard) => {
  const api = deskApi(onTheDay(role), room);
  await renderWithApi(<HouseholdRoomsPanel household={KAPOORS} canWrite />, api.fetch);
  return api;
};
const sent = (api: Awaited<ReturnType<typeof showHome>>) =>
  written(api).map(({ method, path, body }) => ({ method, path, body }));

beforeEach(() => setToday("2027-02-11T15:00:00+05:30"));

describe("a household at the hotel's desk (TW-56, D-423)", () => {
  it("gets its key with the number the hotel gives, and gives it back", async () => {
    const api = await showHome("HL", UNNUMBERED);
    await press(`desk-check-in-${FULL.id}`);
    const field = await screen.findByTestId("check-in-number");
    // On the page, and in the sheet for whoever gives them the key.
    expect(screen.getAllByText("Rohan Kapoor, Meera Kapoor, Ved Kapoor")).toHaveLength(2);
    await fireEvent.changeText(field, " 214 ");
    await press("check-in-save");
    expect(await screen.findByText("Room 214, they are here")).toBeOnTheScreen();
    expect(screen.getByText(/Here since 14:05$/)).toBeOnTheScreen();
    await press(`desk-check-out-${FULL.id}`);
    expect(await screen.findByText("Room 214, they have left")).toBeOnTheScreen();
    expect(sent(api)).toEqual([
      {
        method: "PUT",
        path: DESK,
        body: { seen: "confirmed", status: "checked_in", number: "214" },
      },
      { method: "PUT", path: DESK, body: { seen: "checked_in", status: "checked_out" } },
    ]);
  });

  it("keeps the number that is there while nobody writes another", async () => {
    const api = await showHome("HL", FULL);
    await press(`desk-check-in-${FULL.id}`);
    expect((await screen.findByTestId("check-in-number")).props.value).toBe("211");
    await press("check-in-save");
    expect(await screen.findByText("Room 211, they are here")).toBeOnTheScreen();
    expect(sent(api)[0]?.body).toMatchObject({ number: "211" });
  });

  it("is put back from either, for a press by mistake", async () => {
    const api = await showHome("HL", OUT);
    await press(`desk-back-${FULL.id}`);
    expect(await screen.findByText("Room 211, they are here")).toBeOnTheScreen();
    await fireEvent.press(
      await screen.findByRole("button", { name: "Not checked in yet: Room 211" }),
    );
    expect(await screen.findByText("Room 211, confirmed")).toBeOnTheScreen();
    expect(sent(api).map(({ body }) => body)).toEqual([
      { seen: "checked_out", status: "checked_in" },
      { seen: "checked_in", status: "confirmed" },
    ]);
  });

  it("says on the field that another room has that number", async () => {
    const taken = "Room 214 is on the board for these nights already";
    const api = deskApi(onTheDay("HL"), FULL, () =>
      failure("validation_failed", 400, "Validation failed", [{ path: "number", message: taken }]),
    );
    await renderWithApi(<HouseholdRoomsPanel household={KAPOORS} canWrite />, api.fetch);
    await press(`desk-check-in-${FULL.id}`);
    await press("check-in-save");
    expect(await screen.findByText(taken)).toBeOnTheScreen();
    expect(screen.getByTestId("check-in-sheet")).toBeOnTheScreen();
  });

  it("is nobody else's, and nobody's before the day the room opens", async () => {
    await showHome("PM", FULL);
    expect(await screen.findByText("Room 211, confirmed")).toBeOnTheScreen();
    expect(screen.queryByTestId(`desk-check-in-${FULL.id}`)).toBeNull();
    await screen.unmount();
    setToday("2027-02-10T15:00:00+05:30");
    await showHome("HL", FULL);
    expect(await screen.findByText("Room 211, confirmed")).toBeOnTheScreen();
    expect(screen.queryByTestId(`desk-check-in-${FULL.id}`)).toBeNull();
  });

  it("has no buttons while the wedding day is switched off", async () => {
    const api = deskApi(teamMe("HL"), FULL);
    await renderWithApi(<HouseholdRoomsPanel household={KAPOORS} canWrite />, api.fetch);
    expect(await screen.findByText("Room 211, confirmed")).toBeOnTheScreen();
    expect(screen.queryByTestId(`desk-check-in-${FULL.id}`)).toBeNull();
  });
});

describe("a room of the board, on its day", () => {
  it("is checked in from its own sheet, and then only the desk moves it", async () => {
    const api = deskApi(onTheDay("HL"), FULL);
    await renderWithApi(<RoomingScreen weddingId={WEDDING_ID} />, api.fetch);
    await press(`room-${FULL.id}`);
    expect(await screen.findByTestId("room-edit")).toBeOnTheScreen();
    await press(`desk-check-in-${FULL.id}`);
    await press("check-in-save");
    expect(await screen.findByText("Room 211: checked in")).toBeOnTheScreen();
    await press(`room-${FULL.id}`);
    expect(await screen.findByTestId(`desk-check-out-${FULL.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("room-edit")).toBeNull();
    expect(screen.queryByTestId("room-take-off")).toBeNull();
  });
});
