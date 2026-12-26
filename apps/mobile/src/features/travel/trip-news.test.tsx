import type { Journey, StaffRoleCode } from "@ampm/core";

import { everyAnswer, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { renderWithApi, TODAY, WEDDING_ID, written } from "../guests/guests.test-utils";
import { teamMe } from "../rooming/rooming.test-utils";
import { TravelScreen } from "./travel-screen";
import {
  GOING_HOME,
  JOSHI_FLIGHT,
  JOSHIS,
  RAO_FLIGHT,
  RAOS,
  TRAVEL,
  travelApi,
  travelFixture,
} from "./travel.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const HERE = "2027-02-12T05:22:00.000Z";
const LATE = { lateBy: 40 } as const;

/** Opens the flight of those on it, as this role. */
async function open(journeys: Journey[], role: StaffRoleCode = "RG") {
  const [first] = journeys;
  const late = `${TRAVEL}/${first?.id}/late`;
  const routes = { [late]: () => ok({ journeys: [] }) };
  const api = travelApi(teamMe(role), { travel: travelFixture({ journeys }), routes });
  const client = await renderWithApi(<TravelScreen weddingId={WEDDING_ID} />, api.fetch);
  await fireEvent.press(await screen.findByRole("button", { name: /6E ?213/ }));
  const sheet = within(await screen.findByTestId("trip-sheet"));
  await everyAnswer(client);
  return { api, sheet };
}

beforeEach(() => setToday("2027-02-12T09:00:00+05:30"));

describe("what is new of a flight, on the travel page (D-390)", () => {
  it("says when it is expected now, and who of it is here", async () => {
    const here = { ...RAO_FLIGHT, ...LATE, arrivedAt: HERE };
    const { sheet } = await open([here, { ...JOSHI_FLIGHT, ...LATE }]);
    expect(screen.getByText("2 of 3 here")).toBeOnTheScreen();
    expect(sheet.getByText("Lands at")).toBeOnTheScreen();
    expect(sheet.getByText("11:20")).toBeOnTheScreen();
    expect(sheet.getByText("40 min late")).toBeOnTheScreen();
    // How somebody came is not changed once they are here.
    expect(sheet.queryByTestId(`trip-change-${RAOS.id}`)).toBeNull();
    expect(sheet.getByTestId(`trip-change-${JOSHIS.id}`)).toBeOnTheScreen();
  });

  it("gives a flight home another time too, and says that it is on time after all", async () => {
    setToday("2027-02-15T12:00:00+05:30");
    const { api } = await open([{ ...GOING_HOME, ...LATE }]);
    await fireEvent.press(screen.getByRole("button", { name: "It comes at another time" }));
    expect(await screen.findByText("It was to leave at 19:05.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("late-time"), "29:9");
    await fireEvent.press(screen.getByTestId("late-save"));
    expect(await screen.findByText("Enter a time, such as 19:30")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await fireEvent.press(screen.getByRole("button", { name: "It’s on time after all" }));
    await waitFor(() => expect(written(api)[0]?.body).toEqual({ time: null }));
    expect(await screen.findByText("6E 2132: on time")).toBeOnTheScreen();
  });

  it("asks for no news of one that is weeks away, nor of whoever may only read", async () => {
    setToday(TODAY);
    const { sheet } = await open([RAO_FLIGHT]);
    expect(sheet.queryByText("It comes at another time")).toBeNull();
  });

  it("is only read by the Project Manager", async () => {
    const { sheet } = await open([{ ...RAO_FLIGHT, ...LATE }], "PM");
    expect(sheet.getByText("40 min late")).toBeOnTheScreen();
    expect(sheet.queryByText("It comes at another time")).toBeNull();
  });
});
