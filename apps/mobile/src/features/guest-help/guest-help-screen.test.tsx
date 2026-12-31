import { formRound } from "@ampm/ui/testing";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  guestsMe,
  KAPOOR_ID,
  NEW_HOUSEHOLD_ID,
  ok,
  OTHER_WEDDING_ID,
  renderWithApi,
  TODAY,
  TWO_WEDDINGS,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { GuestHelpScreen } from "./guest-help-screen";
import {
  AMAN_ID,
  changeCall,
  HELP,
  helpApi,
  KAPOORS,
  LINK_URL,
  linkCall,
  LINKS,
  linkFixture,
  notFoundCall,
  ROHAN_ASK_ID,
  SUNITA_ID,
  VIKRAM_ID,
} from "./guest-help.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const ALL = [notFoundCall(), linkCall, changeCall()];

const show = async (api: WeddingsApi, weddingId?: string) => {
  await renderWithApi(<GuestHelpScreen weddingId={weddingId} />, api.fetch);
  return api;
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const detail = () => within(screen.getByTestId("help-detail"));

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("guest help (TW-57)", () => {
  it("lists who needs help, with the first of them beside it at a desk", async () => {
    await show(helpApi(guestsMe(["RG"]), ALL));
    expect(await screen.findByText("Guests asking for help")).toBeOnTheScreen();
    const list = within(await screen.findByTestId("help-list"));
    for (const words of [
      "We couldn’t find Vikram Das",
      "Sunita Rao needs a new link",
      "Meera can’t come to the Haldi after all.",
    ]) {
      expect(list.getByText(words)).toBeOnTheScreen();
    }
    expect(detail().getByText("We couldn’t find Vikram Das")).toBeOnTheScreen();
    expect(detail().getByText(/^They gave \+911234567001/)).toBeOnTheScreen();
    await press(`help-${ROHAN_ASK_ID}`);
    expect(detail().getByText("Rohan Kapoor asks for a change")).toBeOnTheScreen();
    expect(detail().getByText(/They’d like a WhatsApp message/)).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("opens each on a page of its own on a phone", async () => {
    mockWindow.width = 390;
    await show(helpApi(guestsMe(["RG"]), ALL));
    await press(`help-${SUNITA_ID}`);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/help/[projectId]/[helpId]",
      params: { projectId: WEDDING_ID, helpId: SUNITA_ID },
    });
    expect(screen.queryByTestId("help-detail")).toBeNull();
  });

  it("asks for the reader's own, and for the settled ones", async () => {
    const api = await show(helpApi(guestsMe(["HL"]), ALL));
    await screen.findByTestId("help-list");
    await press("help-view-yours");
    await press("help-view-settled");
    const asked = () =>
      api.sent.filter(({ path }) => path === HELP).map(({ query }) => query.get("view"));
    await waitFor(() => expect(asked()).toEqual(["open", "yours", "settled"]));
  });

  it("changes the wedding, and shows that one's", async () => {
    const other = `/projects-admin/weddings/${OTHER_WEDDING_ID}/guest-help`;
    await show(
      helpApi(guestsMe(["PM"]), ALL, {
        ...TWO_WEDDINGS,
        [other]: () => ok({ items: [], nextCursor: null }),
        [`${other}/counts`]: () => ok({ open: 0, yours: 0 }),
      }),
    );
    await screen.findByTestId("help-list");
    await press("guests-wedding");
    await press(`guests-wedding-option-${OTHER_WEDDING_ID}`);
    expect(await screen.findByTestId("help-none")).toBeOnTheScreen();
  });
});

describe("whose household somebody is (AC-10.12)", () => {
  it("asks for one before it says so, and chooses none by itself", async () => {
    const api = await show(helpApi(guestsMe(["RG"]), ALL));
    await press("help-match");
    expect(await screen.findByText("Choose their household")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await press(`help-household-${KAPOOR_ID}`);
    expect(screen.queryByText("Choose their household")).toBeNull();
    await press("help-match");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { path: `${HELP}/${VIKRAM_ID}/match`, body: { householdId: KAPOOR_ID } },
      ]),
    );
    expect(await screen.findByText("Vikram Das is with Kapoor now")).toBeOnTheScreen();
  });

  it("finds one in the guest list when none is like them", async () => {
    const api = await show(helpApi(guestsMe(["RG"]), [linkCall]));
    expect(
      await screen.findByText("Nobody on the list has this number or this name."),
    ).toBeOnTheScreen();
    await press("help-household-look");
    await fireEvent.changeText(await screen.findByLabelText("Name or mobile"), "Lata");
    await press(`help-found-${NEW_HOUSEHOLD_ID}`);
    expect(screen.getByRole("radio", { name: /^Iyer\. / })).toBeChecked();
    expect(api.sent.some(({ query }) => query.get("search") === "Lata")).toBe(true);
  });

  it("makes a link of their own for whoever has none that opens", async () => {
    let isMade = false;
    const items = () => (isMade ? [linkFixture()] : []);
    const api = await show(
      helpApi(guestsMe(["RG"]), [{ ...linkCall, maybe: [KAPOORS] }], {
        [LINKS]: (init) => {
          if (init?.method !== "POST") return ok({ items: items(), nextCursor: null });
          isMade = true;
          return ok(linkFixture());
        },
      }),
    );
    await press(`help-household-${KAPOOR_ID}`);
    await press("household-link-make");
    expect(await screen.findByText(LINK_URL)).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { path: LINKS, body: { scope: "household", householdId: KAPOOR_ID } },
    ]);
  });

  it("puts a new link in place of one that has expired", async () => {
    const old = linkFixture({ state: "expired" });
    const api = await show(
      helpApi(guestsMe(["PM"]), [{ ...linkCall, maybe: [KAPOORS] }], {
        [LINKS]: () => ok({ items: [old], nextCursor: null }),
        [`${LINKS}/${old.id}/replace`]: () => ok(linkFixture()),
      }),
    );
    await press(`help-household-${KAPOOR_ID}`);
    expect(await screen.findByText("Theirs no longer opens.")).toBeOnTheScreen();
    await press("household-link-make");
    await waitFor(() =>
      expect(written(api)).toMatchObject([{ path: `${LINKS}/${old.id}/replace` }]),
    );
  });

  it("offers no link to a role that hands out none", async () => {
    const api = await show(helpApi(guestsMe(["HL"]), [{ ...linkCall, maybe: [KAPOORS] }]));
    await press(`help-household-${KAPOOR_ID}`);
    expect(screen.queryByTestId("household-link-panel")).toBeNull();
    expect(api.sent.some(({ path }) => path === LINKS)).toBe(false);
  });
});

describe("what a household asks (AC-10.13)", () => {
  it("leads to the household, whose reply the team changes, and is marked as sorted", async () => {
    const api = await show(helpApi(guestsMe(["RG"]), [changeCall()]));
    await press("help-open-household");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/[projectId]/[householdId]",
      params: { projectId: WEDDING_ID, householdId: KAPOOR_ID },
    });
    await press("help-sort-add-note");
    const note = screen.getByTestId("help-sort-note");
    // Together above a phone's keyboard.
    expect(within(formRound(note)).getByTestId("help-sort")).toBeOnTheScreen();
    await fireEvent.changeText(note, " Took Meera off Haldi ");
    await press("help-sort");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { path: `${HELP}/${ROHAN_ASK_ID}/sort`, body: { note: "Took Meera off Haldi" } },
      ]),
    );
  });

  it("is closed only with the reason", async () => {
    const api = await show(helpApi(guestsMe(["PM"]), [changeCall()]));
    await press("help-close");
    await press("help-close-submit");
    expect(await screen.findByText("Write why")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("help-close-why"), "Asked twice");
    await press("help-close-submit");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { path: `${HELP}/${ROHAN_ASK_ID}/close`, body: { note: "Asked twice" } },
      ]),
    );
  });
});

describe("who looks after it (D-370)", () => {
  it("is taken by its reader, or given to somebody else", async () => {
    const me = guestsMe(["RG"]);
    const api = await show(helpApi(me, ALL));
    await press("help-take");
    expect(await screen.findByText("It’s yours now")).toBeOnTheScreen();
    await press("help-give");
    await press("help-give-who");
    await press(`help-give-who-option-${AMAN_ID}`);
    await press("help-give-submit");
    await waitFor(() =>
      expect(written(api).map(({ path, body }) => [path, body])).toEqual([
        [`${HELP}/${VIKRAM_ID}/give`, { userId: me.principal.userId }],
        [`${HELP}/${VIKRAM_ID}/give`, { userId: AMAN_ID }],
      ]),
    );
  });

  it("says so when somebody was quicker", async () => {
    const message = "Somebody has settled this already. Look at it again.";
    const refused = { [`${HELP}/${VIKRAM_ID}/give`]: () => failure("conflict", 409, message) };
    await show(helpApi(guestsMe(["RG"]), ALL, refused));
    await press("help-take");
    expect(await screen.findByText(message)).toBeOnTheScreen();
  });
});

describe("its other states", () => {
  it("is closed to a role without guests, and asks for nothing", async () => {
    const api = await show(helpApi(guestsMe(["SM"]), ALL));
    expect(await screen.findByTestId("guests-off")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path.startsWith(HELP))).toBe(false);
  });

  it("offers another go when it could not be read", async () => {
    let isUp = false;
    const routes = {
      [HELP]: () =>
        isUp
          ? ok({ items: ALL, nextCursor: null })
          : failure("internal_error", 500, "Something went wrong"),
    };
    await show(helpApi(guestsMe(["RG"]), ALL, routes));
    const again = await screen.findByRole("button", { name: /try again/i });
    isUp = true;
    await fireEvent.press(again);
    expect(await screen.findByTestId("help-list")).toBeOnTheScreen();
  });
});
