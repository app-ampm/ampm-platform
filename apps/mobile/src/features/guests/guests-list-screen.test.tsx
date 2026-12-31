import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { GuestsListScreen, type GuestsListScreenProps } from "./guests-list-screen";
import {
  failure,
  GUESTS,
  guestsApi,
  guestsMe,
  HALDI_ID,
  KAPOOR_ID,
  LATA_ID,
  lataListed,
  ok,
  OTHER_WEDDING_ID,
  renderWithApi,
  ROHAN_ID,
  SANGEET_ID,
  TODAY,
  TWO_WEDDINGS,
  WEDDING,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "./guests.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

// The window's width decides between the table and a phone's rows.
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const NONE = { items: [], nextCursor: null };
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

const asked = ({ sent }: WeddingsApi, path: string): string =>
  sent
    .filter((each) => each.path === path)
    .at(-1)
    ?.query.toString() ?? "";

const show = async (
  api: WeddingsApi,
  weddingId?: string,
  narrowed: Pick<GuestsListScreenProps, "functionId" | "answer"> = {},
) => {
  await renderWithApi(<GuestsListScreen weddingId={weddingId} {...narrowed} />, api.fetch);
  return api;
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the list (TW-50)", () => {
  it("opens on the soonest wedding: who they came with, their side, food and functions", async () => {
    const api = await show(guestsApi(guestsMe(["RG"])));
    const table = within(await screen.findByTestId("guests-table"));
    for (const words of ["Rohan Kapoor", "Haldi", "Sangeet", "Kapoor, groom’s side", "Veg"]) {
      expect(await table.findByText(words)).toBeOnTheScreen();
    }
    // A mark for each function they are asked to, and none for the one asked to none.
    expect(table.getAllByLabelText("Not answered")).toHaveLength(2);
    expect(table.getAllByLabelText("Not asked")).toHaveLength(2);
    expect(screen.getByTestId("guests-legend")).toBeOnTheScreen();
    expect(table.getByText("Not replied")).toBeOnTheScreen();
    expect(table.getByText("Not asked")).toBeOnTheScreen();
    expect(await screen.findByRole("header", { name: "Guests and RSVP" })).toBeOnTheScreen();
    expect(screen.getByText("340 guests in 118 households")).toBeOnTheScreen();
    expect(screen.getByText("Ananya & Kabir, 12 to 14 February 2027")).toBeOnTheScreen();
    expect(asked(api, GUESTS)).toBe(`projectId=${WEDDING_ID}&sort=name&limit=100`);
    await fireEvent.press(screen.getByLabelText(/^Rohan Kapoor\. Kapoor, 3 people/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/[projectId]/[householdId]",
      params: { projectId: WEDDING_ID, householdId: KAPOOR_ID },
    });
  });

  it("is a row each on a phone", async () => {
    mockWindow.width = 390;
    await show(guestsApi(guestsMe(["RG"])));
    const row = within(await screen.findByTestId(`guest-row-${ROHAN_ID}`));
    expect(row.getByText("Kapoor, 3 people")).toBeOnTheScreen();
    expect(row.getByText("Not replied")).toBeOnTheScreen();
    expect(screen.queryByTestId("guests-table")).toBeNull();
  });

  it("shows one wedding or all of them, whose guests then say whose they are", async () => {
    const api = await show(guestsApi(guestsMe(["RG"]), TWO_WEDDINGS), OTHER_WEDDING_ID);
    await screen.findByTestId("guests-table");
    expect(asked(api, GUESTS)).toContain(`projectId=${OTHER_WEDDING_ID}`);
    await press("guests-wedding");
    await press("guests-wedding-option-every");
    await waitFor(() => expect(asked(api, GUESTS)).toBe("sort=name&limit=100"));
    const table = within(await screen.findByTestId("guests-table"));
    expect(await table.findByText("Wedding")).toBeOnTheScreen();
    expect(table.getAllByText("Ananya & Kabir")).toHaveLength(2);
    // Functions are one wedding's, so nobody is asked to any from here.
    expect(screen.queryByTestId("guests-pick")).toBeNull();
    expect(screen.queryByTestId("guests-asking")).toBeNull();
  });
});

describe("how they answer (AGuests)", () => {
  it("says how many have replied, function by function, and shows who has not with a press", async () => {
    mockWindow.width = 390;
    const api = await show(guestsApi(guestsMe(["RG"])));
    const band = within(await screen.findByTestId("guests-replies-band"));
    expect(band.getByText("of 40 guests have replied")).toBeOnTheScreen();
    expect(band.getByText("Haldi")).toBeOnTheScreen();
    await press("guests-quiet");
    await waitFor(() => expect(asked(api, GUESTS)).toContain("attendance=no_response"));
    expect(screen.getByTestId("guests-not-replied")).toBeSelected();
    // A second press on the chip takes it off again.
    await press("guests-not-replied");
    await waitFor(() => expect(asked(api, GUESTS)).not.toContain("attendance"));
  });
});

describe("narrowing it", () => {
  it("asks the server for a search, a side, a food, a group, a function and an order", async () => {
    const api = await show(guestsApi(guestsMe(["RG"])));
    await fireEvent.changeText(await screen.findByTestId("guests-search"), "kapoor");
    await waitFor(() => expect(asked(api, GUESTS)).toContain("search=kapoor"));
    await press("guests-side-groom");
    await waitFor(() => expect(asked(api, GUESTS)).toContain("side=groom"));
    // Each side says how many it has, so the counts are never of one side alone.
    expect(asked(api, `${GUESTS}/counts`)).not.toContain("side=");
    await press("guests-filters-toggle");
    const choose = async (select: string, option: string) => {
      await press(select);
      await press(`${select}-option-${option}`);
    };
    await choose("guests-filter-food", "jain");
    await choose("guests-filter-tier", "Family");
    await choose("guests-filter-function", HALDI_ID);
    await choose("guests-sort", "household");
    await waitFor(() => {
      const query = asked(api, GUESTS);
      for (const part of [
        "dietaryPreference=jain",
        "tier=Family",
        `functionId=${HALDI_ID}`,
        "sort=household",
      ]) {
        expect(query).toContain(part);
      }
    });
  });

  it("opens on who gave one answer for one function, where the headcount leads", async () => {
    const narrowed = { functionId: HALDI_ID, answer: "attending" };
    const api = await show(guestsApi(guestsMe(["HL"])), WEDDING_ID, narrowed);
    await screen.findByTestId("guests-table");
    const query = asked(api, GUESTS);
    expect(query).toContain(`functionId=${HALDI_ID}`);
    expect(query).toContain("attendance=attending");
    // The filters are out, so what the list is narrowed to is on the page.
    await press("guests-filter-answer");
    await press("guests-filter-answer-option-tentative");
    await waitFor(() => expect(asked(api, GUESTS)).toContain("attendance=tentative"));
  });

  it("asks for no answer there is none of", async () => {
    const api = await show(guestsApi(guestsMe(["RG"])), WEDDING_ID, { answer: "perhaps" });
    await screen.findByTestId("guests-table");
    expect(asked(api, GUESTS)).not.toContain("attendance");
  });

  it("says when none match, and takes the filters off", async () => {
    await show(guestsApi(guestsMe(["RG"]), { [GUESTS]: () => ok(NONE) }));
    await screen.findByText("Nobody on the list yet");
    await press("guests-filters-toggle");
    await press("guests-filter-food");
    await press("guests-filter-food-option-vegan");
    expect(await screen.findByText("No guests match")).toBeOnTheScreen();
    await press("guests-filter-clear");
    expect(await screen.findByText("Nobody on the list yet")).toBeOnTheScreen();
  });
});

describe("many guests at once (AC-23.3)", () => {
  const askThemToSangeet = async () => {
    await press("guests-ask");
    await press(`ask-${SANGEET_ID}`);
    await press("ask-submit");
  };

  it("asks those picked to a function in a single request, then stops picking", async () => {
    const api = await show(guestsApi(guestsMe(["RG"])));
    await press("guests-pick");
    expect(screen.getByTestId("guests-ask")).toBeDisabled();
    await fireEvent.press(await screen.findByLabelText(/^Pick\. Lata Iyer/));
    expect(screen.getByTestId("guests-bulk-count")).toHaveTextContent("1 picked");
    await fireEvent.press(await screen.findByLabelText(/^Pick\. Rohan Kapoor/));
    await askThemToSangeet();
    expect(await screen.findByText("2 guests asked to Sangeet")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: `${WEDDING}/guests/functions`,
        body: { guestIds: [LATA_ID, ROHAN_ID], invite: [SANGEET_ID] },
      }),
    ]);
    await waitFor(() => expect(screen.queryByTestId("guests-bulk-bar")).toBeNull());
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("takes everyone the list is narrowed to off a function, by the filters and not by name", async () => {
    const api = await show(guestsApi(guestsMe(["PM"])));
    await press("guests-side-groom");
    await press("guests-pick");
    await press("guests-bulk-everyone");
    expect(screen.getByTestId("guests-bulk-count")).toHaveTextContent("160 picked");
    await press("guests-take-off");
    await press(`ask-${HALDI_ID}`);
    await press("ask-submit");
    expect(await screen.findByText("2 guests taken off Haldi")).toBeOnTheScreen();
    expect(written(api).map(({ body }) => body)).toEqual([
      { matching: { side: "groom" }, takeOff: [HALDI_ID] },
    ]);
  });

  it("says when nothing changed, and keeps what was picked when the server refuses", async () => {
    const functions = `${WEDDING}/guests/functions`;
    const answers = [
      failure("conflict", 409, "One of these guests is no longer on the list."),
      ok({ changed: 0 }),
    ];
    await show(guestsApi(guestsMe(["RG"]), { [functions]: () => answers.shift() ?? ok({}) }));
    await screen.findByTestId("guests-table");
    await press("guests-pick");
    await press("guests-bulk-shown");
    await askThemToSangeet();
    expect(
      await screen.findByText("One of these guests is no longer on the list."),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("guests-bulk-count")).toHaveTextContent("2 picked");
    await press("ask-submit");
    expect(await screen.findByText("They were asked to all of it already")).toBeOnTheScreen();
  });
});

describe("for each role", () => {
  it("lets Hospitality correct guests, but add none, ask none and set nothing", async () => {
    await show(guestsApi(guestsMe(["HL"])));
    await screen.findByTestId("guests-table");
    for (const id of ["guests-add", "guests-pick", "guests-asking"]) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
  });

  it("is closed to a role without guests, which asks for none", async () => {
    const api = await show(guestsApi(guestsMe(["VC"])));
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path.startsWith(GUESTS))).toBe(false);
  });

  it("is not there while the guest list is off, and asks for nothing", async () => {
    const api = await show(guestsApi(guestsMe(["SA"], { features: ["weddings"] })));
    expect(await screen.findByText("The guest list isn’t open yet")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path.startsWith(GUESTS))).toBe(false);
  });
});

describe("its other states", () => {
  it("offers another go when the list could not be read", async () => {
    await show(guestsApi(guestsMe(["RG"]), { [GUESTS]: () => failure("internal", 500) }));
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });

  it("reads one more page at a time", async () => {
    const api = await show(
      guestsApi(guestsMe(["RG"]), {
        [GUESTS]: () => ok({ items: [lataListed], nextCursor: LATA_ID }),
      }),
    );
    await press("guests-load-more");
    await waitFor(() => expect(asked(api, GUESTS)).toContain(`cursor=${LATA_ID}`));
  });

  it("leads to the first household while nobody is on the list", async () => {
    await show(guestsApi(guestsMe(["RG"]), { [GUESTS]: () => ok(NONE) }));
    // The button is there before the list has answered.
    expect(await screen.findByTestId("guests-none-yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("guests-add"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/new",
      params: { wedding: WEDDING_ID },
    });
  });
});
