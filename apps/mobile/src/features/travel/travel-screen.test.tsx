import type { StaffRoleCode } from "@ampm/core";

import { everyAnswer } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { teamMe } from "../rooming/rooming.test-utils";
import { TravelScreen } from "./travel-screen";
import {
  ANIL,
  FIRST_DAY,
  JOSHI_FLIGHT,
  JOSHIS,
  KHANS,
  RAO_FLIGHT,
  RAOS,
  SUNITA,
  TRAVEL,
  travelApi,
  travelFixture,
} from "./travel.test-utils";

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
  await renderWithApi(<TravelScreen weddingId={WEDDING_ID} />, api.fetch);
  return api;
};
const FLIGHT =
  "10:40. 6E2131 from Mumbai. Joshi family and Rao family, 3. No car yet. Lata Joshi is not coming";
const flight = () => screen.findByRole("button", { name: FLIGHT });
beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("how the guests come and go home (TW-56, D-386)", () => {
  it("has a day's flights and trains beside who has not said yet", async () => {
    await show(travelApi(teamMe("RG")));
    expect(await flight()).toBeOnTheScreen();
    expect(
      await screen.findByText("4 guests have said how they come. 5 have not."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Arriving Friday 12 February")).toBeOnTheScreen();
    expect(screen.getByText("Joshi family and Rao family, 3")).toBeOnTheScreen();
    expect(screen.getByText("No time yet")).toBeOnTheScreen();
    expect(await screen.findByText("Khan family, 2")).toBeOnTheScreen();
    expect(screen.queryByText("6E 2132 to Mumbai")).toBeNull();
    await fireEvent.press(screen.getByText("Mon 15 Feb"));
    expect(screen.getByText("Going home Monday 15 February")).toBeOnTheScreen();
    expect(screen.getByText("6E 2132 to Mumbai")).toBeOnTheScreen();
  });

  it("opens on today's while the wedding is on", async () => {
    setToday("2027-02-14T09:00:00+05:30");
    await show(travelApi(teamMe("RG")));
    expect(await screen.findByText("Going home Monday 15 February")).toBeOnTheScreen();
  });

  it("has the day first on a phone, then who has not said yet", async () => {
    mockWindow.width = 390;
    await show(travelApi(teamMe("RG")));
    expect(await screen.findByText("6E2131 from Mumbai")).toBeOnTheScreen();
    expect(await screen.findByText("Khan family, 2")).toBeOnTheScreen();
  });

  it("shows the first homes that have not said, and the others at a press", async () => {
    const homes = Array.from({ length: 8 }, (_unused, at) => ({
      ...KHANS,
      household: { id: `018f0000-0000-7000-8000-00000080070${at}`, name: `Home ${at}` },
    }));
    await show(travelApi(teamMe("RG"), { untold: { items: homes, nextCursor: null } }));
    expect(await screen.findByText("Home 5, 2")).toBeOnTheScreen();
    expect(screen.queryByText("Home 6, 2")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Show 2 more homes" }));
    expect(screen.getByText("Home 7, 2")).toBeOnTheScreen();
  });

  it("asks who has not said how they go home", async () => {
    const api = await show(travelApi(teamMe("RG")));
    await screen.findByText("Khan family, 2");
    await fireEvent.press(screen.getByRole("tab", { name: /^Going home/ }));
    await waitFor(() =>
      expect(api.sent.some(({ query }) => query.get("direction") === "departure")).toBe(true),
    );
  });

  it("says that nobody has told yet", async () => {
    await show(travelApi(teamMe("RG"), { travel: travelFixture({ journeys: [] }) }));
    expect(await screen.findByText("Nobody has said how they come yet")).toBeOnTheScreen();
  });
});

describe("one flight", () => {
  it("has every family on it, who of them does not come, and what was noted", async () => {
    await show(travelApi(teamMe("RG")));
    await fireEvent.press(await flight());
    const sheet = within(await screen.findByTestId("trip-sheet"));
    for (const text of ["Saturday 24 April", "Fort"]) expect(sheet.queryByText(text)).toBeNull();
    for (const text of ["Friday 12 February", "Lands at", "Udaipur", "Anil Rao", "Six suitcases"]) {
      expect(sheet.getByText(text)).toBeOnTheScreen();
    }
    const joshis = within(sheet.getByTestId(`trip-home-${JOSHIS.id}`));
    expect(joshis.getByText("Not coming")).toBeOnTheScreen();
    expect(joshis.queryByText("Meet them with a car")).toBeNull();
    await fireEvent.press(sheet.getByTestId(`trip-household-${JOSHIS.id}`));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, householdId: JOSHIS.id } }),
    );
  });

  it("changes one family's part of it, and sends only that", async () => {
    const api = await show(travelApi(teamMe("RG")));
    await fireEvent.press(await flight());
    await fireEvent.press(await screen.findByTestId(`trip-change-${RAOS.id}`));
    await fireEvent.press(await screen.findByTestId(`journey-who-${SUNITA.guestId}`));
    await fireEvent.changeText(screen.getByTestId("journey-time"), "11:15");
    await fireEvent.press(screen.getByTestId("journey-save"));
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          path: `${TRAVEL}/${RAO_FLIGHT.id}`,
          method: "PATCH",
          body: { time: "11:15", guestIds: [ANIL.guestId] },
        }),
      ]),
    );
    expect(await screen.findByText("Rao family: saved")).toBeOnTheScreen();
  });

  it("closes without a word to the server when nothing was changed", async () => {
    const api = await show(travelApi(teamMe("RG")));
    await fireEvent.press(await flight());
    await fireEvent.press(await screen.findByTestId(`trip-change-${RAOS.id}`));
    await screen.findByTestId(`journey-who-${SUNITA.guestId}`);
    await fireEvent.press(screen.getByTestId("journey-save"));
    await waitFor(() => expect(screen.queryByTestId("journey-save")).toBeNull());
    expect(written(api)).toEqual([]);
  });

  it("takes a family off it, after a question", async () => {
    const api = await show(travelApi(teamMe("RG")));
    await fireEvent.press(await flight());
    await fireEvent.press(await screen.findByTestId(`trip-change-${RAOS.id}`));
    await fireEvent.press(await screen.findByTestId("journey-call-off"));
    expect(await screen.findByText("Take Rao family off 6E 2131?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Take them off" }));
    await waitFor(() =>
      expect(written(api).map(({ path }) => path)).toEqual([`${TRAVEL}/${RAO_FLIGHT.id}/cancel`]),
    );
    expect(await screen.findByText("Rao family: taken off")).toBeOnTheScreen();
  });
});

describe("writing down how a family comes", () => {
  const open = async (api: WeddingsApi) => {
    await show(api);
    await fireEvent.press(await screen.findByTestId(`untold-${KHANS.household.id}`));
    await screen.findByTestId(`journey-who-${KHANS.people[0]?.guestId}`);
  };

  it("sends who travels, on what and when", async () => {
    const api = travelApi(teamMe("RG"));
    await open(api);
    await fireEvent.press(screen.getByRole("tab", { name: "Train" }));
    await fireEvent.changeText(screen.getByLabelText("Train number"), "12963");
    await fireEvent.changeText(screen.getByLabelText("Coming from"), "Delhi");
    await fireEvent.press(screen.getByTestId("journey-pickup"));
    await fireEvent.press(screen.getByTestId("journey-save"));
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          path: TRAVEL,
          method: "POST",
          body: {
            householdId: KHANS.household.id,
            direction: "arrival",
            mode: "train",
            number: "12963",
            from: "Delhi",
            to: null,
            date: FIRST_DAY,
            time: null,
            needsPickup: true,
            notes: null,
            guestIds: KHANS.people.map(({ guestId }) => guestId),
          },
        }),
      ]),
    );
  });

  it("does not save one for nobody, or with a time that is none", async () => {
    const api = travelApi(teamMe("RG"));
    await open(api);
    for (const { guestId } of KHANS.people) {
      await fireEvent.press(screen.getByTestId(`journey-who-${guestId}`));
    }
    await fireEvent.changeText(screen.getByTestId("journey-time"), "29:9");
    await fireEvent.press(screen.getByTestId("journey-save"));
    expect(await screen.findByText("Tick who travels")).toBeOnTheScreen();
    expect(screen.getByText("Enter a time, such as 19:30, or leave it empty")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });

  it("asks for no number and no station of those who drive", async () => {
    await open(travelApi(teamMe("RG")));
    await fireEvent.press(screen.getByRole("tab", { name: "By road" }));
    expect(screen.queryByTestId("journey-number")).toBeNull();
    expect(screen.queryByTestId("journey-station")).toBeNull();
    expect(screen.getByTestId("journey-city")).toBeOnTheScreen();
  });

  it("says why it could not read the household, and tries again", async () => {
    const path = `${TRAVEL}/homes/${KHANS.household.id}`;
    const api = travelApi(teamMe("RG"), {
      routes: { [path]: () => failure("internal_error", 500, "Something went wrong") },
    });
    await show(api);
    await fireEvent.press(await screen.findByTestId(`untold-${KHANS.household.id}`));
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
    expect(screen.getByTestId("journey-save")).toBeDisabled();
  });
});

describe("whose page it is", () => {
  const offered = async (role: StaffRoleCode) => {
    const page = <TravelScreen weddingId={WEDDING_ID} />;
    const client = await renderWithApi(page, travelApi(teamMe(role)).fetch);
    await fireEvent.press(await flight());
    await screen.findByTestId("trip-sheet");
    await everyAnswer(client);
    return {
      canChange: screen.queryByTestId(`trip-change-${RAOS.id}`) !== null,
      seesUntold: screen.queryByTestId("untold") !== null,
    };
  };

  it.each([
    ["RG", { canChange: true, seesUntold: true }],
    ["HL", { canChange: true, seesUntold: true }],
    ["PM", { canChange: false, seesUntold: true }],
  ] as const)("offers the %s what the matrix gives", async (role, expected) => {
    expect(await offered(role)).toEqual(expected);
  });

  it("is not for a role that does not read travel", async () => {
    const api = await show(travelApi(teamMe("CD")));
    expect(await screen.findByText("Travel isn’t part of your role")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path.startsWith(TRAVEL))).toBe(false);
  });

  it("asks to sign in again once the session has ended", async () => {
    const ended = () => failure("unauthenticated", 401, "Sign in to continue");
    await show(travelApi(teamMe("RG"), { routes: { [TRAVEL]: ended } }));
    expect(await screen.findByText("Sign in to view the travel")).toBeOnTheScreen();
  });

  it("says when the guests are not open", async () => {
    const me = teamMe("RG");
    await show(travelApi({ ...me, features: ["weddings"] }));
    expect(await screen.findByTestId("guests-off")).toBeOnTheScreen();
    expect(screen.getByText("The guest list isn’t open yet")).toBeOnTheScreen();
  });

  it("keeps the other family's notes in its own part", async () => {
    await show(travelApi(teamMe("PM")));
    await fireEvent.press(await flight());
    const raos = within(await screen.findByTestId(`trip-home-${RAOS.id}`));
    expect(raos.queryByText(JOSHI_FLIGHT.notes ?? "")).toBeNull();
    expect(raos.getByText("Meet them with a car")).toBeOnTheScreen();
  });
});
