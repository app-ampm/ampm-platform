import type { HotelRoomingList, StaffRoleCode } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  ok,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { GIVEN, listFixture, LISTS, TAKEN } from "./rooming-lists.test-utils";
import { RoomingScreen } from "./rooming-screen";
import { boardFixture, FORT, roomingApi, teamMe } from "./rooming.test-utils";

const mockDownload = jest.fn();
let mockSaves = true;
jest.mock("../admin/download-file", () => ({
  get CAN_SAVE_FILES() {
    return mockSaves;
  },
  downloadFile: (...file: unknown[]) => mockDownload(...file),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

interface Shown {
  readonly role?: StaffRoleCode;
  /** The lists as they are read, one after another; the last one stays. */
  readonly lists?: readonly (readonly HotelRoomingList[])[];
  readonly answer?: () => Response;
}

const FILE = { listId: TAKEN.id, fileName: "ampm-2027-014-rooms.xlsx", workbook: btoa("excel") };

/** The board with the list for the hotel open on it. */
async function show({ role = "HL", lists = [[listFixture()]], answer }: Shown = {}) {
  let read = 0;
  const hotels = () => lists[Math.min(read++, lists.length - 1)];
  const api = roomingApi(teamMe(role), {
    routes: {
      [LISTS]: (init) =>
        init?.method === "POST"
          ? (answer?.() ?? ok({ ...FILE, rowCount: 12 }))
          : ok({ hotels: hotels() }),
      [`${LISTS}/${TAKEN.id}/given`]: () => answer?.() ?? ok({ hotels: hotels() }),
    },
  });
  await renderWithApi(<RoomingScreen weddingId={WEDDING_ID} />, api.fetch);
  await fireEvent.press(await screen.findByRole("button", { name: "List for the hotel" }));
  return { api, sheet: within(await screen.findByTestId("lists-sheet")) };
}

/** What was sent there. */
const bodies = (api: WeddingsApi, path: string) =>
  written(api).flatMap((sent) => (sent.path === path ? [sent.body] : []));

beforeEach(() => {
  setToday(TODAY);
  mockDownload.mockClear();
  mockSaves = true;
});

describe("the list for the hotel (AC-30.4, D-385)", () => {
  it("is downloaded, and written down as given to whoever has it", async () => {
    const taken = listFixture({ taken: { ...TAKEN, isCurrent: true } });
    const given = listFixture({ given: [GIVEN], since: { added: 0, changed: 0, gone: 0 } });
    const { api, sheet } = await show({ lists: [[listFixture()], [taken], [given]] });
    expect(await sheet.findByText("12 rooms, 31 guests")).toBeOnTheScreen();
    expect(sheet.getByText("Not given yet")).toBeOnTheScreen();
    expect(sheet.queryByLabelText("Who has it")).toBeNull();
    await fireEvent.press(sheet.getByRole("button", { name: "Download for Excel" }));
    await waitFor(() => expect(mockDownload).toHaveBeenCalledTimes(1));
    expect(mockDownload.mock.calls[0]?.[0]).toBe(FILE.fileName);
    expect(bodies(api, LISTS)).toEqual([{ hotelId: listFixture().hotel.id }]);
    // It is there to be given now, and to nobody without a name.
    const who = await sheet.findByLabelText("Who has it");
    await fireEvent.press(sheet.getByRole("button", { name: "The hotel has it" }));
    expect(sheet.getByText("Say who has it")).toBeOnTheScreen();
    await fireEvent.changeText(who, " Reservations ");
    await fireEvent.press(sheet.getByRole("button", { name: "The hotel has it" }));
    expect(await screen.findByText("Written down: the hotel has it")).toBeOnTheScreen();
    expect(bodies(api, `${LISTS}/${TAKEN.id}/given`)).toEqual([{ givenTo: "Reservations" }]);
  });

  it("says when the hotel’s own is out of date, and when a download is", async () => {
    const old = listFixture({
      given: [GIVEN],
      since: { added: 4, changed: 2, gone: 0 },
      taken: { ...TAKEN, isCurrent: false },
    });
    const { sheet } = await show({ lists: [[old]] });
    expect(await sheet.findByText("Out of date")).toBeOnTheScreen();
    expect(sheet.getByText("4 rooms added, 2 changed since.")).toBeOnTheScreen();
    expect(sheet.getByTestId("list-stale")).toHaveTextContent(/download it again\.$/);
    // What is out of date is not written down as given.
    expect(sheet.queryByLabelText("Who has it")).toBeNull();
    expect(sheet.getByRole("button", { name: "Download for Excel" })).toBeOnTheScreen();
  });

  it("has a part for each hotel, and nothing to download while no room is confirmed", async () => {
    const none = listFixture({
      hotel: { id: FORT.id, name: FORT.name },
      now: { rooms: 0, guests: 0, apart: 0 },
      leftOut: { unconfirmed: 2, kept: 0, leavers: 0 },
    });
    const { sheet } = await show({ lists: [[listFixture(), none]] });
    const fort = within(await sheet.findByTestId(`list-${FORT.id}`));
    expect(fort.getByRole("header", { name: FORT.name })).toBeOnTheScreen();
    expect(fort.getByText(/^2 rooms aren’t confirmed/)).toBeOnTheScreen();
    expect(fort.queryByTestId("list-take")).toBeNull();
  });

  it("says why it could not be made, and can be read again", async () => {
    const words = "No room at this hotel is confirmed yet";
    const { sheet } = await show({ answer: () => failure("conflict", 409, words) });
    await fireEvent.press(await sheet.findByTestId("list-take"));
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it("sends whoever has the phone app to a browser", async () => {
    mockSaves = false;
    const { sheet } = await show();
    expect(
      await sheet.findByText("To download the list, open AMPM in a browser."),
    ).toBeOnTheScreen();
    expect(sheet.queryByTestId("list-take")).toBeNull();
  });
});

describe("whose list it is", () => {
  it.each(["RG", "PM"] as const)("%s reads it, and takes none", async (role) => {
    const lists = [[listFixture({ taken: { ...TAKEN, isCurrent: true } })]];
    const { sheet } = await show({ role, lists });
    expect(await sheet.findByText("12 rooms, 31 guests")).toBeOnTheScreen();
    expect(sheet.queryByTestId("list-take")).toBeNull();
    expect(sheet.queryByTestId("list-taken")).toBeNull();
  });

  it("is not offered to the Hotel team, nor while there is no room", async () => {
    const hotels = roomingApi(teamMe("HT"));
    await renderWithApi(<RoomingScreen weddingId={WEDDING_ID} />, hotels.fetch);
    expect(await screen.findByText("Ground floor")).toBeOnTheScreen();
    expect(screen.queryByTestId("rooming-lists")).toBeNull();
    await screen.unmount();
    const empty = roomingApi(teamMe("HL"), { board: boardFixture({ rooms: [] }) });
    await renderWithApi(<RoomingScreen weddingId={WEDDING_ID} />, empty.fetch);
    expect(await screen.findByTestId("rooming-none")).toBeOnTheScreen();
    expect(screen.queryByTestId("rooming-lists")).toBeNull();
  });
});
