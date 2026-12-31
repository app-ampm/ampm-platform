import type { StaffRoleCode, WeddingCars } from "@ampm/core";

import { everyAnswer } from "../../test/api";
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
import { teamMe } from "../rooming/rooming.test-utils";
import { TravelScreen } from "../travel/travel-screen";
import {
  ANIL,
  CARS,
  FIRST_DAY,
  JOSHI_FLIGHT,
  RAO_FLIGHT,
  SUNITA,
  TRAIN,
  travelApi,
  travelFixture,
} from "../travel/travel.test-utils";
import {
  carsFixture,
  RAO_RIDE,
  rideFixture,
  riderFixture,
  RIDES,
  VAN_1,
  VAN_2,
} from "./cars.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

interface Shown {
  readonly role?: StaffRoleCode;
  readonly cars?: WeddingCars;
  /** What the server says to a write; all the cars, unless a test says otherwise. */
  readonly answer?: () => Response;
}

const NOBODY_YET = carsFixture({ rides: [] });

async function show({ role = "HL", cars = carsFixture(), answer }: Shown = {}) {
  const saved = () => answer?.() ?? ok(carsFixture());
  const api = travelApi(teamMe(role), {
    travel: travelFixture({
      journeys: [RAO_FLIGHT, { ...JOSHI_FLIGHT, needsPickup: true }, TRAIN],
    }),
    cars,
    routes: {
      [CARS]: (init) => (init?.method === "POST" ? saved() : ok(cars)),
      [`${CARS}/${VAN_1.id}`]: saved,
      [RIDES]: saved,
      [`${RIDES}/${RAO_RIDE.id}`]: saved,
    },
  });
  const client = await renderWithApi(<TravelScreen weddingId={WEDDING_ID} />, api.fetch);
  await screen.findByTestId("cars");
  await everyAnswer(client);
  return api;
}

const give = () => screen.findByTestId("travel-give");

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
});

describe("which car meets whom (AC-11.3, D-389)", () => {
  it("has the day's cars and their rides, and who on a flight still has none", async () => {
    await show();
    const cars = within(screen.getByTestId("cars"));
    expect(cars.getByText("Friday 12 February")).toBeOnTheScreen();
    expect(cars.getByLabelText("Van 1, 10:40 to 12:40. Meets 2 people")).toBeOnTheScreen();
    expect(cars.getByText("2 of 6 seats. Meets 2 people, back at 12:40")).toBeOnTheScreen();
    expect(cars.getByText("Suresh, 12 seats")).toBeOnTheScreen();
    expect(cars.getByText("Free")).toBeOnTheScreen();
    expect(screen.getByText("1 has no car")).toBeOnTheScreen();
  });

  it("puts those without one on a card of their own, with the car that is free then", async () => {
    await show();
    const card = within(screen.getByTestId("travel-no-car"));
    expect(card.getByText("Joshi family has no car")).toBeOnTheScreen();
    expect(
      card.getByText(
        "They land at 10:40, on 6E2131 from Mumbai. Van 2 is free all day, with 12 seats.",
      ),
    ).toBeOnTheScreen();
    expect(card.getByRole("button", { name: "Send this car" })).toBeOnTheScreen();
  });

  it("has no such card for a day that is over", async () => {
    setToday("2027-02-20T09:00:00+05:30");
    await show({ cars: NOBODY_YET });
    expect(screen.queryByTestId("travel-no-car")).toBeNull();
  });

  it("gives everybody on a flight a car in one go", async () => {
    const api = await show({ cars: NOBODY_YET });
    await fireEvent.press(await give());
    const form = within(await screen.findByTestId("ride-form-sheet"));
    expect(form.getByText("Rao family, 2")).toBeOnTheScreen();
    await fireEvent.changeText(form.getByTestId("ride-notes"), "A sign for the Raos");
    await fireEvent.press(form.getByTestId("ride-save"));
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: RIDES,
      method: "POST",
      body: {
        ...{ carId: VAN_1.id, direction: "arrival", date: FIRST_DAY, time: "10:40", minutes: 120 },
        notes: "A sign for the Raos",
        guestIds: expect.arrayContaining([ANIL.guestId, SUNITA.guestId]),
      },
    });
    expect(await screen.findByText("Van 1 meets 3 people")).toBeOnTheScreen();
  });

  it("sends a car for only some of a family", async () => {
    const api = await show({ cars: NOBODY_YET });
    await fireEvent.press(await give());
    await fireEvent.press(await screen.findByRole("button", { name: "Only some of Rao family" }));
    await fireEvent.press(await screen.findByTestId(`ride-pick-${SUNITA.guestId}`));
    expect(screen.getByText("Rao family, 1 of 2")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("ride-save"));
    await waitFor(() => expect(written(api)).toHaveLength(1));
    const { guestIds } = written(api)[0]?.body as { guestIds: string[] };
    expect(guestIds).toContain(ANIL.guestId);
    expect(guestIds).not.toContain(SUNITA.guestId);
  });

  it("does not send a car with too few seats, or for nobody", async () => {
    const api = await show({ cars: { cars: [{ ...VAN_1, seats: 1 }], rides: [] } });
    await fireEvent.press(await give());
    await fireEvent.press(await screen.findByTestId("ride-save"));
    expect(await screen.findByText("Choose a car")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("ride-car"));
    await fireEvent.press(await screen.findByText("Van 1, 1 seat"));
    expect(await screen.findByText("Van 1 has 1 seat, and these are 3")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("ride-save"));
    expect(written(api)).toEqual([]);
  });

  it("says what the server said when somebody else was first", async () => {
    const said = "Van 1 is out from 10:00 to 12:00 then";
    await show({ cars: NOBODY_YET, answer: () => failure("conflict", 409, said) });
    await fireEvent.press(await give());
    await fireEvent.press(await screen.findByTestId("ride-save"));
    expect(await screen.findByText(said)).toBeOnTheScreen();
    expect(screen.getByTestId("ride-save")).toBeOnTheScreen();
  });
});

describe("a car that somebody has to look at again", () => {
  const people = [
    riderFixture(ANIL, { change: "moved" }),
    riderFixture(SUNITA, { change: "moved" }),
  ];
  const cars = carsFixture({ rides: [rideFixture({ time: "09:10", people })] });

  it("is said on the flight and on the car, and settled by saving it", async () => {
    const api = await show({ cars });
    expect(await screen.findAllByText("Look again")).toHaveLength(2);
    await fireEvent.press(
      screen.getByLabelText("Van 1, 09:10 to 11:10. Meets 2 people. Look again"),
    );
    const ride = within(await screen.findByTestId("ride-sheet"));
    expect(ride.getByTestId("ride-look-again")).toBeOnTheScreen();
    expect(ride.getAllByText("Their journey moved")).toHaveLength(2);
    await fireEvent.press(ride.getByTestId("ride-change"));
    await fireEvent.changeText(await screen.findByTestId("ride-time"), "10:40");
    await fireEvent.press(screen.getByTestId("ride-save"));
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: `${RIDES}/${RAO_RIDE.id}`,
      method: "PUT",
      body: { carId: VAN_1.id, time: "10:40", guestIds: [ANIL.guestId, SUNITA.guestId] },
    });
  });

  it("is called off after a question", async () => {
    const api = await show({ cars });
    await fireEvent.press(screen.getByTestId(`ride-${RAO_RIDE.id}`));
    await fireEvent.press(await screen.findByTestId("ride-call-off"));
    expect(await screen.findByText("Call off Van 1, 09:10?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Call it off" }));
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({ path: `${RIDES}/${RAO_RIDE.id}`, method: "DELETE" }),
      ]),
    );
  });
});

describe("the wedding's cars", () => {
  it("are none at first, and the first is one press away", async () => {
    const api = await show({ cars: { cars: [], rides: [] } });
    expect(screen.queryByTestId("travel-add-pickup")).toBeNull();
    await fireEvent.press(screen.getByTestId("cars-add"));
    await fireEvent.press(await screen.findByTestId("car-save"));
    expect(await screen.findByText("Say how many guests it takes")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("car-seats"), "12");
    await fireEvent.changeText(screen.getByTestId("car-driver"), "Suresh");
    await fireEvent.press(screen.getByTestId("car-save"));
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          path: CARS,
          method: "POST",
          body: {
            ...{ name: "Van 1", seats: 12, registration: null },
            ...{ driverName: "Suresh", driverPhone: null },
          },
        }),
      ]),
    );
  });

  it("lead on to the flight the first was wanted for (D-396)", async () => {
    const saved = carsFixture({ rides: [] });
    const api = await show({ cars: { cars: [], rides: [] }, answer: () => ok(saved) });
    await fireEvent.press(await give());
    await fireEvent.changeText(await screen.findByTestId("car-seats"), "12");
    await fireEvent.press(screen.getByTestId("car-save"));
    await fireEvent.press(await screen.findByTestId("ride-save"));
    await waitFor(() => expect(written(api).map(({ path }) => path)).toEqual([CARS, RIDES]));
    expect(written(api)[1]?.body).toMatchObject({ carId: expect.any(String) });
  });

  it("are changed, and taken off after a question", async () => {
    const api = await show();
    await fireEvent.press(screen.getByTestId(`car-${VAN_1.id}`));
    await fireEvent.press(await screen.findByTestId("car-remove"));
    expect(await screen.findByText("Take Van 1 off the wedding?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Take it off" }));
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({ path: `${CARS}/${VAN_1.id}`, method: "DELETE" }),
      ]),
    );
  });

  it("say why they could not be read, beside the flights that could", async () => {
    const api = travelApi(teamMe("HL"), {
      routes: { [CARS]: () => failure("internal_error", 500, "Something went wrong") },
    });
    await renderWithApi(<TravelScreen weddingId={WEDDING_ID} />, api.fetch);
    expect(await screen.findByText("Train 12963 from Delhi")).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });
});

describe("whose cars they are", () => {
  const offered = async (role: StaffRoleCode) => {
    await show({ role });
    const canGive = screen.queryByTestId("travel-give") !== null;
    const canAddCar = screen.queryByTestId("cars-add") !== null;
    await fireEvent.press(screen.getByTestId(`ride-${RAO_RIDE.id}`));
    await screen.findByTestId("ride-sheet");
    return {
      ...{ canGive, canAddCar },
      canChange: screen.queryByTestId("ride-change") !== null,
      canCallOff: screen.queryByTestId("ride-call-off") !== null,
    };
  };

  it.each([
    ["HL", { canGive: true, canAddCar: true, canChange: true, canCallOff: true }],
    ["SA", { canGive: true, canAddCar: true, canChange: true, canCallOff: true }],
    ["PM", { canGive: false, canAddCar: false, canChange: true, canCallOff: false }],
    ["RG", { canGive: false, canAddCar: false, canChange: false, canCallOff: false }],
  ] as const)("offers the %s what the matrix gives", async (role, expected) => {
    expect(await offered(role)).toEqual(expected);
  });

  it("does not offer the drivers’ sheet where nothing can be saved", async () => {
    await show({ cars: { cars: [VAN_1, VAN_2], rides: [RAO_RIDE] } });
    expect(screen.queryByTestId("travel-print")).toBeNull();
  });
});
