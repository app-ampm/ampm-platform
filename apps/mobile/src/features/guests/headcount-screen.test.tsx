import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  guestsApi,
  guestsMe,
  HALDI_ID,
  headcountFixture,
  KAPOOR_ID,
  MEERA_ID,
  ok,
  OTHER_WEDDING_ID,
  renderWithApi,
  SANGEET_ID,
  TODAY,
  TWO_WEDDINGS,
  WEDDING,
  WEDDING_ID,
  type WeddingsApi,
} from "./guests.test-utils";
import { HeadcountScreen } from "./headcount-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const COUNT = `${WEDDING}/guests/headcount`;
const NONE = { items: [], nextCursor: null };

const show = async (api: WeddingsApi, weddingId?: string) => {
  await renderWithApi(<HeadcountScreen weddingId={weddingId} />, api.fetch);
  return api;
};
const paths = ({ sent }: WeddingsApi): string[] => sent.map(({ path }) => path);

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("the headcount (TW-52)", () => {
  it("has a card for each function: how many come, what they eat, and who has still to answer", async () => {
    await show(guestsApi(guestsMe(["PM"])));
    const haldi = within(await screen.findByTestId(`headcount-${HALDI_ID}`));
    for (const words of [
      "Haldi",
      "Fri 12 Feb, 10:00",
      "22",
      "3 can’t come, 1 maybe, 4 to answer",
    ]) {
      expect(haldi.getByText(words)).toBeOnTheScreen();
    }
    for (const words of ["Veg", "14", "Non-veg", "8", "Children", "5"]) {
      expect(haldi.getByText(words)).toBeOnTheScreen();
    }
    const sangeet = within(screen.getByTestId(`headcount-${SANGEET_ID}`));
    expect(sangeet.getByText("Sat 13 Feb")).toBeOnTheScreen();
    expect(
      screen.getByText("Ananya & Kabir. 25 of 40 people coming, 3 households to answer"),
    ).toBeOnTheScreen();
  });

  it("leads from a function to the guests who come to it", async () => {
    await show(guestsApi(guestsMe(["HL"])));
    await fireEvent.press(await screen.findByTestId(`headcount-${HALDI_ID}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests",
      params: { wedding: WEDDING_ID, function: HALDI_ID, answer: "attending" },
    });
  });

  it("lists what those who come need, for whoever may read it, each leading to the household", async () => {
    await show(guestsApi(guestsMe(["RG"])));
    const row = await screen.findByTestId(`headcount-need-${MEERA_ID}`);
    const need = within(row);
    // Counted by a screen reader as an item of the list, though it is a link itself.
    expect(row.parent?.props["role"]).toBe("listitem");
    for (const words of ["Allergic to Peanuts", "Meera Kapoor, Kapoor", "Haldi"]) {
      expect(need.getByText(words)).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByTestId(`headcount-need-${MEERA_ID}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/[projectId]/[householdId]",
      params: { projectId: WEDDING_ID, householdId: KAPOOR_ID },
    });
  });

  it("changes the wedding, and counts that one", async () => {
    const other = `/projects-admin/weddings/${OTHER_WEDDING_ID}/guests/headcount`;
    const routes = { ...TWO_WEDDINGS, [other]: () => ok(headcountFixture({ functions: [] })) };
    const api = await show(guestsApi(guestsMe(["PM"]), routes));
    await screen.findByTestId(`headcount-${HALDI_ID}`);
    await fireEvent.press(screen.getByTestId("guests-wedding"));
    await fireEvent.press(await screen.findByTestId(`guests-wedding-option-${OTHER_WEDDING_ID}`));
    expect(await screen.findByTestId("headcount-none")).toBeOnTheScreen();
    expect(paths(api)).toContain(other);
  });
});

describe("for each role", () => {
  it("asks for no needs for somebody who may not read them (AC-10.7)", async () => {
    const custom = guestsMe([], {
      customCapabilities: [
        "guests.family_groups_guests_standard.read:assigned",
        "guests.attendance.read:assigned",
        "projects.wedding_projects.read:assigned",
      ],
    });
    const api = await show(guestsApi(custom));
    await screen.findByTestId(`headcount-${HALDI_ID}`);
    expect(screen.queryByTestId("headcount-needs")).toBeNull();
    expect(paths(api)).not.toContain(`${COUNT}/needs`);
  });

  it("is closed to a role without guests, and while the guest list is off", async () => {
    const closed = await show(guestsApi(guestsMe(["SM"])));
    expect(await screen.findByTestId("guests-off")).toBeOnTheScreen();
    expect(paths(closed)).not.toContain(COUNT);
  });
});

describe("its other states", () => {
  it("offers another go when it could not be counted", async () => {
    let isUp = false;
    const routes = {
      [COUNT]: () => (isUp ? ok(headcountFixture()) : failure("internal_error", 500, "No")),
    };
    await show(guestsApi(guestsMe(["PM"]), routes));
    const again = await screen.findByRole("button", { name: /try again/i });
    isUp = true;
    await fireEvent.press(again);
    expect(await screen.findByTestId(`headcount-${HALDI_ID}`)).toBeOnTheScreen();
  });

  it("says when there is no wedding to count", async () => {
    await show(guestsApi(guestsMe(["PM"]), { "/projects-admin/weddings": () => ok(NONE) }));
    await waitFor(() => expect(screen.getByTestId("headcount-no-wedding")).toBeOnTheScreen());
  });
});
