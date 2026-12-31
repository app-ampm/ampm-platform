import type { HouseholdRooms } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  ok,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  written,
} from "../guests/guests.test-utils";
import { HouseholdRoomsPanel } from "./household-rooms-panel";
import { BOARD, FULL, LAKE, roomingApi, teamMe } from "./rooming.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const KAPOORS = { id: FULL.people[0]?.household.id ?? "", projectId: WEDDING_ID, name: "Kapoor" };
const PATH = `${BOARD}/homes/${KAPOORS.id}`;
const sleep = (overrides: Partial<HouseholdRooms> = {}): HouseholdRooms => ({
  needsRoom: "yes",
  wishes: "A cot, please",
  hotels: [{ id: LAKE.id, name: LAKE.name }],
  rooms: [FULL],
  ...overrides,
});

async function show(given: () => Response = () => ok(sleep()), canWrite = true) {
  const api = roomingApi(teamMe("RG"), { routes: { [PATH]: given } });
  await renderWithApi(<HouseholdRoomsPanel household={KAPOORS} canWrite={canWrite} />, api.fetch);
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("where a household sleeps (TW-51, D-383)", () => {
  it("has its rooms with who is in each, and what it asked for", async () => {
    await show();
    const panel = within(await screen.findByTestId("household-rooms"));
    for (const text of [
      "Room 211, confirmed",
      "Rohan Kapoor, Meera Kapoor, Ved Kapoor",
      "Lake-view suite, Lake wing, Second floor. 11 to 15 February 2027, 4 nights",
      "They asked for",
      "A cot, please",
    ]) {
      expect(await panel.findByText(text)).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByTestId("household-rooms-board"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/rooms",
      params: { wedding: WEDDING_ID },
    });
  });

  it("says that they have none, and whether they need one", async () => {
    await show(() => ok(sleep({ rooms: [], wishes: null, needsRoom: "no" })));
    expect(await screen.findByText("No room yet. They sleep elsewhere.")).toBeOnTheScreen();
    expect(screen.queryByText("They asked for")).toBeNull();
  });

  it("keeps what they told the team", async () => {
    const api = await show();
    await fireEvent.press(await screen.findByTestId("stay-edit"));
    await fireEvent.press(await screen.findByTestId("stay-needs-room"));
    await fireEvent.press(await screen.findByRole("radio", { name: "They sleep elsewhere" }));
    await fireEvent.changeText(await screen.findByTestId("stay-wishes"), "  ");
    await fireEvent.press(screen.getByTestId("stay-save"));
    await waitFor(() =>
      expect(written(api).map(({ method, path, body }) => ({ method, path, body }))).toEqual([
        { method: "PUT", path: PATH, body: { needsRoom: "no", wishes: null } },
      ]),
    );
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
  });

  it("is only read by whoever may not write it, and can be asked for again", async () => {
    await show(() => ok(sleep()), false);
    expect(await screen.findByText("Room 211, confirmed")).toBeOnTheScreen();
    expect(screen.queryByTestId("stay-edit")).toBeNull();
    await show(() => failure("INTERNAL", 500));
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });
});
