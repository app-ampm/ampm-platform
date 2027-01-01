import type { ErasedGuest, FoundGuest } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  guestsApi,
  guestsMe,
  KAPOOR_ID,
  renderWithApi,
  ROHAN_ID,
  WEDDING_ID,
  written,
} from "../guests/guests.test-utils";
import { GuestDataScreen } from "./guest-data-screen";

/* The page about guests' details (AC-27.2, D-394). Everybody in it is made up. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));
let mockCanSave = true;
const mockSaved = jest.fn((..._file: unknown[]) => true);
jest.mock("@/features/admin/download-file", () => ({
  get CAN_SAVE_FILES() {
    return mockCanSave;
  },
  downloadFile: (...file: unknown[]) => mockSaved(...file),
}));

const DATA = "/guests-admin/data";
const HIS = `${DATA}/weddings/${WEDDING_ID}/guests/${ROHAN_ID}`;
const ROHAN: FoundGuest = {
  ...{ id: ROHAN_ID, name: "Rohan Kapoor", reach: "+919820055501", isOnList: true },
  wedding: { id: WEDDING_ID, name: "Kapoor & Shah" },
  household: { id: KAPOOR_ID, name: "Kapoors" },
  ...{ nextContact: "Meera Kapoor", householdAfter: "stays" },
};

interface Given {
  readonly items?: readonly FoundGuest[];
  readonly isMore?: boolean;
  readonly went?: ErasedGuest["household"];
  readonly routes?: Readonly<Record<string, Route>>;
  readonly me?: ReturnType<typeof guestsMe>;
}

async function show({ items = [ROHAN], isMore = false, went = "stays", ...given }: Given = {}) {
  const api = guestsApi(given.me ?? guestsMe(["SA"]), {
    [`${DATA}/guests`]: () => ok({ items, isMore }),
    [`${HIS}/held`]: () => ok({ fileName: "what-ampm-holds.pdf", pdf: "JVBERi0=" }),
    [`${HIS}/erase`]: () => ok({ guestId: ROHAN_ID, household: went }),
    ...given.routes,
  });
  await renderWithApi(<GuestDataScreen />, api.fetch);
  return api;
}

async function find(words = "Rohan"): Promise<void> {
  await fireEvent.changeText(await screen.findByLabelText("Name, number or email"), words);
}

async function open(): Promise<void> {
  await find();
  await fireEvent.press(
    await screen.findByLabelText("Rohan Kapoor, Kapoors, Kapoor & Shah, on the list"),
  );
  await screen.findByTestId("guest-data-sheet");
}

beforeEach(() => {
  mockWindow.width = 1440;
  mockCanSave = true;
  mockSaved.mockClear();
});

describe("GuestDataScreen", () => {
  it("asks who it is about first, and nothing below two letters", async () => {
    const api = await show();
    await find("R");
    expect(screen.getByText("Who is asking?")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path === `${DATA}/guests`)).toBe(false);
  });

  it("shows whose guest somebody is, before anything is done with what is held", async () => {
    await show({ isMore: true });
    await open();
    expect(screen.getByText(/There are more/)).toBeOnTheScreen();
    const sheet = within(screen.getByTestId("guest-data-sheet"));
    expect(sheet.getByText("Kapoor & Shah")).toBeOnTheScreen();
    expect(sheet.getByText("+919820055501")).toBeOnTheScreen();
    expect(sheet.getByText("On the list")).toBeOnTheScreen();
    expect(sheet.getByText(/Make sure it is them who asks/)).toBeOnTheScreen();
  });

  it("saves the file under a name that says nobody's", async () => {
    await show();
    await open();
    await fireEvent.press(screen.getByTestId("guest-data-save"));
    expect(await screen.findByText("Downloaded. It is for Rohan Kapoor alone.")).toBeOnTheScreen();
    expect(mockSaved).toHaveBeenCalledWith(
      ...(["what-ampm-holds.pdf", expect.anything(), "application/pdf"] as const),
    );
  });

  it("offers no file on a phone, which can't save one", async () => {
    mockCanSave = false;
    await show();
    await open();
    expect(screen.queryByTestId("guest-data-save")).toBeNull();
    expect(screen.getByText(/open AMPM in a browser/)).toBeOnTheScreen();
  });

  it("erases somebody only once it is said who asked, and says what became of the household", async () => {
    const api = await show();
    await open();
    await fireEvent.press(screen.getByTestId("guest-data-erase"));
    const points = within(await screen.findByTestId("guest-data-points"));
    expect(points.getByText(/^No headcount changes/)).toBeOnTheScreen();
    expect(points.getByText(/^Kapoors stays with the others/)).toBeOnTheScreen();
    expect(points.getByText("From now on we write to Meera Kapoor.")).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId("guest-data-confirm-confirm"));
    expect(await screen.findByText("Say who asked for it")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);

    await fireEvent.press(screen.getByTestId("guest-data-asked-family"));
    await fireEvent.press(screen.getByTestId("guest-data-confirm-confirm"));
    expect(await screen.findByText("Rohan Kapoor is erased")).toBeOnTheScreen();
    expect(screen.getByText("Kapoors stays with the others.")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "POST", path: `${HIS}/erase`, body: { askedBy: "family" } },
    ]);
    await waitFor(() => expect(screen.queryByTestId("guest-data-points")).toBeNull());
    const asked = api.sent.filter(({ path }) => path === `${DATA}/guests`);
    expect(asked.length).toBeGreaterThan(1);
  });

  it("says so when it could not be done, and leaves the sheet open", async () => {
    await show({
      routes: { [`${HIS}/erase`]: () => failure("unavailable", 503, "Try again in a minute") },
    });
    await open();
    await fireEvent.press(screen.getByTestId("guest-data-erase"));
    await fireEvent.press(await screen.findByTestId("guest-data-asked-guest"));
    await fireEvent.press(screen.getByTestId("guest-data-confirm-confirm"));
    expect(await screen.findByText("Try again in a minute")).toBeOnTheScreen();
    expect(screen.getByTestId("guest-data-points")).toBeOnTheScreen();
  });

  it("has the same of each on a phone, one under another", async () => {
    mockWindow.width = 390;
    await show({ items: [{ ...ROHAN, isOnList: false }] });
    await find();
    const table = within(await screen.findByTestId("guest-data-table"));
    for (const said of ["Rohan Kapoor", "Kapoors", "Kapoor & Shah", "Taken off the list"]) {
      expect(table.getByText(said)).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByTestId(`guest-data-row-${ROHAN_ID}`));
    expect(await screen.findByTestId("guest-data-sheet")).toBeOnTheScreen();
  });

  it("says when AMPM holds nobody by those words", async () => {
    await show({ items: [] });
    await find("Nobody");
    expect(await screen.findByText("We hold nobody like that")).toBeOnTheScreen();
  });

  it("has nothing to search while the guest list is off", async () => {
    await show({ me: guestsMe(["SA"], { features: ["weddings"] }) });
    expect(await screen.findByTestId("guests-off")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Name, number or email")).toBeNull();
  });
});
