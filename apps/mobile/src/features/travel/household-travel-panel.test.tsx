import type { WeddingCars } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { carsFixture } from "../cars/cars.test-utils";
import { renderWithApi, TODAY, WEDDING_ID, written } from "../guests/guests.test-utils";
import { teamMe } from "../rooming/rooming.test-utils";
import { HouseholdTravelPanel } from "./household-travel-panel";
import {
  GOING_HOME,
  homeFixture,
  ISHA,
  RAO_FLIGHT,
  RAOS,
  TRAVEL,
  travelApi,
} from "./travel.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

async function show(home = homeFixture(), canWrite = true, cars?: WeddingCars) {
  const api = travelApi(teamMe("RG"), { homes: { [RAOS.id]: home }, ...(cars && { cars }) });
  const household = { ...RAOS, projectId: WEDDING_ID };
  await renderWithApi(
    <HouseholdTravelPanel household={household} canWrite={canWrite} />,
    api.fetch,
  );
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("how a household travels (TW-51, D-386)", () => {
  it("has each way with who is on it, and leads to everybody's", async () => {
    await show(homeFixture({ journeys: [GOING_HOME, RAO_FLIGHT] }), false);
    const panel = within(await screen.findByTestId("household-travel"));
    expect(await panel.findByText("Coming, 6E 2131 from Mumbai")).toBeOnTheScreen();
    expect(panel.getByText("Friday 12 February, 10:40")).toBeOnTheScreen();
    expect(panel.getByText("Going home, 6E 2132 to Mumbai")).toBeOnTheScreen();
    expect(
      await panel.findByText("Anil Rao, Sunita Rao. Take them with a car. No car yet"),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId(`journey-edit-${RAO_FLIGHT.id}`)).toBeNull();
    expect(screen.queryByTestId("household-travel-add-arrival")).toBeNull();
    await fireEvent.press(screen.getByTestId("household-travel-all"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/travel",
      params: { wedding: WEDDING_ID },
    });
  });

  it("names the car that meets them (D-389)", async () => {
    await show(homeFixture({ journeys: [RAO_FLIGHT] }), true, carsFixture());
    expect(await screen.findByText(/Van 1, Mahesh/)).toBeOnTheScreen();
  });

  it("says that they are here, and changes how they came no more (D-390)", async () => {
    const here = { ...RAO_FLIGHT, arrivedAt: "2027-02-12T05:22:00.000Z" };
    await show(homeFixture({ journeys: [here, GOING_HOME] }));
    expect(await screen.findByText(/^Here since 10:52\. Anil Rao, Sunita Rao/)).toBeOnTheScreen();
    expect(screen.queryByTestId(`journey-edit-${RAO_FLIGHT.id}`)).toBeNull();
    expect(screen.getByTestId(`journey-edit-${GOING_HOME.id}`)).toBeOnTheScreen();
  });

  it("offers only the ways somebody has not told yet", async () => {
    const everybody = { ...RAO_FLIGHT, people: homeFixture().people };
    await show(homeFixture({ journeys: [everybody] }));
    expect(await screen.findByTestId("household-travel-add-departure")).toBeOnTheScreen();
    expect(screen.queryByTestId("household-travel-add-arrival")).toBeNull();
  });

  it("writes down how one who comes later does", async () => {
    const api = await show();
    await fireEvent.press(await screen.findByTestId("household-travel-add-arrival"));
    expect(await screen.findAllByText("On another one now: 6E 2131")).toHaveLength(2);
    await fireEvent.press(await screen.findByTestId("journey-save"));
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          path: TRAVEL,
          body: expect.objectContaining({ guestIds: [ISHA.guestId], householdId: RAOS.id }),
        }),
      ]),
    );
  });

  it("changes one from here too", async () => {
    await show();
    await fireEvent.press(await screen.findByTestId(`journey-edit-${RAO_FLIGHT.id}`));
    expect(await screen.findByDisplayValue("6E 2131")).toBeOnTheScreen();
    expect(screen.getByTestId("journey-call-off")).toBeOnTheScreen();
  });

  it("says that they have not told anything", async () => {
    await show(homeFixture({ journeys: [] }));
    expect(await screen.findByText("They have not said how they come.")).toBeOnTheScreen();
  });
});
