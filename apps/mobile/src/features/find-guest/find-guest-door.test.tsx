import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { CHECK_INS, doorOf } from "../check-ins/check-ins.test-utils";
import {
  GUESTS,
  householdFixture,
  KAPOOR,
  KAPOOR_ID,
  MEERA_ID,
  renderWithApi,
  ROHAN_ID,
  rohanListed,
  WEDDING_ID,
  written,
} from "../guests/guests.test-utils";
import { teamMe } from "../rooming/rooming.test-utils";
import { homeFixture, RAO_FLIGHT, travelApi } from "../travel/travel.test-utils";
import { FindGuestScreen } from "./find-guest-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const SANGEET = doorOf().function;
const answered = (status: "attending" | "no_response") => [
  { functionId: SANGEET.id, name: "Sangeet", kind: "sangeet" as const, status },
];
const HOME = householdFixture();
const guests = HOME.guests.map((guest) =>
  guest.id === ROHAN_ID || guest.id === MEERA_ID
    ? { ...guest, invitedTo: answered("attending") }
    : guest,
);
const MEERA_IN = { guestId: MEERA_ID, at: "2027-02-13T13:42:00.000Z", by: "Hanna Roy" };

/** Hospitality at a wedding whose Sangeet is on the 13th, with the day switched on. */
async function show(inside: (typeof MEERA_IN)[] = []) {
  const me = teamMe("HL");
  const door = doorOf({ expected: [ROHAN_ID, MEERA_ID], inside });
  const api = travelApi(
    { ...me, features: [...(me.features ?? []), "wedding_day"] },
    {
      homes: { [KAPOOR_ID]: homeFixture() },
      routes: {
        [GUESTS]: () => ok({ items: [rohanListed], nextCursor: null }),
        [KAPOOR]: () => ok({ ...HOME, guests }),
        [CHECK_INS]: () => ok({ functions: [door] }),
        [`${CHECK_INS}/${SANGEET.id}`]: () => ok(door),
      },
    },
  );
  await renderWithApi(<FindGuestScreen weddingId={WEDDING_ID} />, api.fetch);
  return api;
}
const search = async (words: string) =>
  fireEvent.changeText(await screen.findByTestId("find-guest-search"), words);

describe("finding a guest while a function’s guests come (D-422)", () => {
  beforeEach(() => setToday("2027-02-13T13:20:00.000Z"));

  it("says how many are in, and checks a household in with the gold button", async () => {
    const api = await show();
    expect(await screen.findByText("0 of 2 are in")).toBeOnTheScreen();
    await search("kapoor");
    await fireEvent.press(await screen.findByTestId(`check-in-all-${KAPOOR_ID}`));
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { path: `${CHECK_INS}/${SANGEET.id}`, body: { guestIds: [ROHAN_ID, MEERA_ID] } },
      ]),
    );
  });

  it("says since when somebody is in, and lets the other in alone", async () => {
    const api = await show([MEERA_IN]);
    await search("kapoor");
    expect(await screen.findByText("In, 19:12")).toBeOnTheScreen();
    expect(screen.queryByTestId(`check-in-all-${KAPOOR_ID}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`check-in-${ROHAN_ID}`));
    await waitFor(() =>
      expect(written(api)).toMatchObject([{ body: { guestIds: [ROHAN_ID], isIn: true } }]),
    );
  });

  it("is as it was on a day without a function", async () => {
    setToday("2027-02-11T10:20:00+05:30");
    await show();
    await search("kapoor");
    expect(await screen.findByTestId("found-card")).toBeOnTheScreen();
    expect(screen.queryByTestId("door-card")).toBeNull();
    expect(screen.queryByTestId(`check-in-${ROHAN_ID}`)).toBeNull();
    expect(RAO_FLIGHT.date > "2027-02-11").toBe(true);
  });
});
