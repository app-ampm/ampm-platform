import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  CATERING_ID,
  COPPER_ID,
  copperListed,
  failure,
  FRAMES_ID,
  framesUnrated,
  ok,
  PHOTOGRAPHY_ID,
  VENDORS,
} from "../vendors/vendors.test-utils";
import { SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import {
  CHOSEN,
  EVERY,
  KABIR,
  NOT_SENT,
  ON_IT,
  optionFixture,
  optionsApi,
  RHEA,
  SHUTTER_ID,
  WAITING,
  WEDDING_VENDORS,
} from "./wedding-vendors.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingScreen projectId={WEDDING_ID} section="vendors" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
/** AMPM's photographers, one of them taken that night. */
const SHUTTER = { ...framesUnrated, id: SHUTTER_ID, name: "Second Shutter", status: "active" };
const PHOTOGRAPHERS = {
  [VENDORS]: () =>
    ok({
      items: [framesUnrated, SHUTTER, { ...copperListed, name: "Old Lens", status: "blacklisted" }],
      nextCursor: null,
    }),
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the Vendors tab (TW-38, D-330)", () => {
  it.each([1440, 390])("shows each under what it does, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, optionsApi(priyasMe()).fetch);
    expect(
      await screen.findByText("One chosen, one with the family and one not sent yet."),
    ).toBeOnTheScreen();
    const photography = within(screen.getByTestId(`wedding-vendors-${PHOTOGRAPHY_ID}`));
    for (const text of ["Monsoon Frames", "Chosen", "Second Shutter", "Booked those days"]) {
      expect(photography.getByText(text)).toBeOnTheScreen();
    }
    expect(photography.queryByText("Copper Pot")).toBeNull();
    await fireEvent.press(photography.getByText("Second Shutter"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/vendors/[optionId]",
      params: { projectId: WEDDING_ID, optionId: WAITING.id },
    });
  });

  it("shows one kind of work at a time, or all of them, and those turned down when asked", async () => {
    await renderWithApi(page, optionsApi(priyasMe()).fetch);
    expect(await screen.findByText("Photography, two options sent")).toBeOnTheScreen();
    expect(screen.queryByText("Copper Pot")).toBeNull();
    expect(screen.queryByText("Lane Kitchen")).toBeNull();
    await press("wedding-vendors-chip-all");
    expect(await screen.findByText("Copper Pot")).toBeOnTheScreen();
    expect(screen.getByText("Photography, two options sent")).toBeOnTheScreen();
    await press(`wedding-vendors-chip-${CATERING_ID}`);
    expect(await screen.findByText("Catering, one option not sent yet")).toBeOnTheScreen();
    expect(screen.queryByText("Second Shutter")).toBeNull();
    await press("wedding-vendors-gone");
    expect(await screen.findByText("Lane Kitchen")).toBeOnTheScreen();
  });

  it.each([1440, 390])(
    "has the one the family chose on a card of its own, at %i",
    async (width) => {
      mockWindow.width = width;
      await renderWithApi(page, optionsApi(priyasMe()).fetch);
      const card = within(await screen.findByTestId("vendor-chosen"));
      expect(card.getByText("Monsoon Frames")).toBeOnTheScreen();
      expect(card.queryByText("Second Shutter")).toBeNull();
      await fireEvent.press(card.getByRole("link", { name: "Open Monsoon Frames" }));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/weddings/[projectId]/vendors/[optionId]",
        params: { projectId: WEDDING_ID, optionId: CHOSEN.id },
      });
      // The other kind has none chosen yet.
      await press(`wedding-vendors-chip-${CATERING_ID}`);
      expect(await screen.findByText("Copper Pot")).toBeOnTheScreen();
      expect(screen.queryByTestId("vendor-chosen")).toBeNull();
    },
  );

  it("says on a phone's card that the family wrote about the one they chose", async () => {
    mockWindow.width = 390;
    const wrote = { ...CHOSEN, isAwaitingReply: true };
    await renderWithApi(page, optionsApi(priyasMe(), [wrote, WAITING]).fetch);
    const card = within(await screen.findByTestId("vendor-chosen"));
    expect(card.getByText("They wrote")).toBeOnTheScreen();
  });

  it("leaves someone of the team who offers none with the list alone", async () => {
    const { vendor, presentedAt } = WAITING;
    // The server leaves the days out for a reader who may not know them.
    const bare = [optionFixture({ vendor, presentedAt })];
    const api = optionsApi(weddingsMe(["HL"], ON_IT), bare, { approvers: [] });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Second Shutter")).toBeOnTheScreen();
    expect(screen.queryByText("Booked those days")).toBeNull();
    for (const hidden of ["add", "send", `${PHOTOGRAPHY_ID}-add`]) {
      expect(screen.queryByTestId(`wedding-vendors-${hidden}`)).toBeNull();
    }
  });

  it("asks for the first ones when there are none", async () => {
    await renderWithApi(page, optionsApi(priyasMe(), []).fetch);
    expect(await screen.findByText("No vendors yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Add vendors" }));
    expect(await screen.findByTestId("add-vendors-category")).toBeOnTheScreen();
  });

  it("says so and tries again when they did not load", async () => {
    const routes = { [WEDDING_VENDORS]: () => failure("internal", 500) };
    await renderWithApi(page, optionsApi(priyasMe(), [], { routes }).fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });

  it("sends nothing while the wedding is on hold, and says why", async () => {
    const held = weddingFixture({
      status: "on_hold",
      hold: { reason: "A death in the family", clientMessage: null, statusBefore: "planning" },
    });
    const routes = { [WEDDING]: () => ok(held) };
    await renderWithApi(page, optionsApi(priyasMe(), EVERY, { routes }).fetch);
    expect(await screen.findByText(/^Nothing goes to the family/)).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-vendors-send")).toBeNull();
    expect(screen.getByTestId("wedding-vendors-add")).toBeOnTheScreen();
  });
});

describe("reminding the family (D-333)", () => {
  it("sends one message to each of them, and not a second one today", async () => {
    let options = [WAITING];
    const routes = {
      [WEDDING_VENDORS]: () => ok({ items: options, approvers: [RHEA, KABIR] }),
      [`${WEDDING_VENDORS}/remind`]: () => {
        options = [{ ...WAITING, remindedAt: TODAY }];
        return ok({ reminded: 2 });
      },
    };
    const api = optionsApi(weddingsMe(["VC"], ON_IT), options, { routes });
    await renderWithApi(page, api.fetch);
    await press("wedding-vendors-remind");
    expect(await screen.findByText("They each have a reminder")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([{ path: `${WEDDING_VENDORS}/remind` }]);
    expect(await screen.findByText("Reminded today")).toBeOnTheScreen();
    expect(screen.getByTestId("wedding-vendors-remind")).toBeDisabled();
  });

  it("says why it didn't go", async () => {
    const refusal = failure("conflict", 409, "They were reminded today already");
    const routes = { [`${WEDDING_VENDORS}/remind`]: () => refusal };
    await renderWithApi(page, optionsApi(priyasMe(), [WAITING], { routes }).fetch);
    await press("wedding-vendors-remind");
    expect(await screen.findByText("They were reminded today already")).toBeOnTheScreen();
  });

  it.each([
    ["the family has nothing to choose", [NOT_SENT], ["VC"] as const],
    ["the reader only looks", [WAITING], ["HL"] as const],
  ])("isn't offered when %s", async (_when, options, roles) => {
    await renderWithApi(page, optionsApi(weddingsMe([...roles], ON_IT), options).fetch);
    const name = options[0]?.vendor.name ?? "";
    expect(await screen.findByText(name)).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-vendors-remind")).toBeNull();
  });
});

describe("adding some (AC-08.1 to AC-08.3)", () => {
  const forPhotography = async (api: ReturnType<typeof optionsApi>) => {
    await renderWithApi(page, api.fetch);
    await press(`wedding-vendors-${PHOTOGRAPHY_ID}-add`);
    await screen.findByTestId(`pick-vendor-${FRAMES_ID}`);
  };

  it("offers those AMPM works with, for one function, all in one go", async () => {
    const api = optionsApi(weddingsMe(["VC"], ON_IT), EVERY, { routes: PHOTOGRAPHERS });
    await forPhotography(api);
    // Chosen for the whole wedding already, and out of use at AMPM.
    expect(screen.getByRole("checkbox", { name: /Monsoon Frames/ })).toBeDisabled();
    expect(screen.queryByTestId(`pick-vendor-${COPPER_ID}`)).toBeNull();
    expect(screen.getByTestId("add-vendors-submit")).toBeDisabled();
    await press(`pick-vendor-${SHUTTER_ID}`);
    await fireEvent.changeText(screen.getByTestId("add-vendors-scope"), " An album ");
    await fireEvent.press(await screen.findByRole("button", { name: "Add 1 vendor" }));
    expect(await screen.findByText(/^1 vendor added\. The family doesn’t/)).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        path: WEDDING_VENDORS,
        body: {
          categoryId: PHOTOGRAPHY_ID,
          functionId: null,
          vendorIds: [SHUTTER_ID],
          scopeText: "An album",
        },
      },
    ]);
  });

  it("looks for the function's own day, and lets go of one offered for it already", async () => {
    const api = optionsApi(weddingsMe(["VC"], ON_IT), EVERY, { routes: PHOTOGRAPHERS });
    await forPhotography(api);
    expect(screen.getByText("They’re needed 12 to 14 February 2027.")).toBeOnTheScreen();
    await press(`pick-vendor-${SHUTTER_ID}`);
    await press("add-vendors-function");
    await fireEvent.press(await screen.findByRole("radio", { name: /Sangeet/ }));
    expect(await screen.findByText("They’re needed 13 February 2027.")).toBeOnTheScreen();
    await waitFor(() => {
      const asked = api.sent.filter(({ path }) => path === VENDORS).at(-1)?.query;
      expect(asked?.get("from")).toBe(SANGEET.functionDate);
      expect(asked?.get("to")).toBe(SANGEET.functionDate);
    });
    // Offered for the Sangeet already, so the tick no longer counts.
    expect(screen.getByTestId("add-vendors-submit")).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Monsoon Frames/ })).toBeEnabled();
  });
});

describe("sending them to the family", () => {
  const second = optionFixture({ id: SHUTTER_ID, function: null });

  it("sends the one there is, taken or not", async () => {
    const api = optionsApi(priyasMe());
    await renderWithApi(page, api.fetch);
    await press("wedding-vendors-send");
    await fireEvent.press(await screen.findByRole("button", { name: "Send Copper Pot" }));
    expect(await screen.findByText("The family can see Copper Pot now")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { path: `${WEDDING_VENDORS}/send`, body: { optionIds: [NOT_SENT.id] } },
    ]);
  });

  it("sends those ticked, and names one that has no words for the family yet", async () => {
    const wordless = { ...WAITING, presentedAt: null, scopeText: null };
    const api = optionsApi(priyasMe(), [NOT_SENT, second, wordless]);
    await renderWithApi(page, api.fetch);
    await press("wedding-vendors-send");
    const unready = within(await screen.findByTestId("send-vendors-unready"));
    expect(unready.getByText("Second Shutter")).toBeOnTheScreen();
    expect(screen.getByTestId("send-vendors-submit")).toBeDisabled();
    await press("send-vendors-all");
    await fireEvent.press(await screen.findByRole("button", { name: "Send 2 vendors" }));
    await waitFor(() =>
      expect(written(api)).toMatchObject([{ body: { optionIds: [NOT_SENT.id, second.id] } }]),
    );
  });

  it("sends nothing while nobody of the family can answer", async () => {
    await renderWithApi(page, optionsApi(priyasMe(), EVERY, { approvers: [] }).fetch);
    await press("wedding-vendors-send");
    expect(await screen.findByText("Nobody from the family can say yes yet")).toBeOnTheScreen();
    expect(screen.getByTestId("send-vendors-submit")).toBeDisabled();
  });
});
