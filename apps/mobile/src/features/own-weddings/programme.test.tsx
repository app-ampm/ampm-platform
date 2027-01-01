import type { ClientFunction, MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { COLOURS, listedDesign, STAGE } from "../family-designs/family-designs.fixtures";
import {
  jsonResponse,
  ME_DEMO,
  ME_SUBSCRIBER,
  portalApi,
  type Handler,
} from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingFunctionScreen } from "../portal/wedding-function-screen";
import { WeddingScreen } from "../portal/wedding-screen";
import { familyDesignHref } from "./own-wedding.format";
import {
  onWedding,
  OWN_WEDDING,
  OWN_WEDDING_DETAIL,
  SANGEET,
  SANGEET_DETAIL,
} from "./own-weddings.fixtures";

/* The family's programme and the page of one function (CP-22, CP-23), and the demo's sample of both (D-316). */

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
    back: () => mockBack(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WEDDING = `GET /projects/weddings/${OWN_WEDDING.id}`;
const OFF = { status: "cancelled", cancelledAt: "2026-12-20T06:30:00.000Z" } as const;
const BRUNCH: ClientFunction = {
  ...SANGEET,
  id: "018f0000-0000-7000-8000-0000000e0052",
  type: { key: "brunch", name: "Brunch" },
  name: "Farewell brunch",
  functionDate: "2027-02-14",
  venue: null,
  ...OFF,
};
const data = (value: unknown) => () => jsonResponse({ data: value });

const api = (me: MeResponse, extra: Readonly<Record<string, Handler>> = {}) =>
  portalApi(onWedding(me), {
    "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
    [WEDDING]: data(OWN_WEDDING_DETAIL),
    [`${WEDDING}/functions`]: data({ items: [SANGEET, BRUNCH] }),
    [`${WEDDING}/functions/${SANGEET.id}`]: data(SANGEET_DETAIL),
    ...extra,
  });
const showTab = (extra: Readonly<Record<string, Handler>> = {}, me = ME_SUBSCRIBER) =>
  renderWithApi(<WeddingScreen />, api(me, extra));
const showFunction = (extra: Readonly<Record<string, Handler>> = {}, me = ME_SUBSCRIBER) =>
  renderWithApi(<WeddingFunctionScreen functionId={SANGEET.id} />, api(me, extra));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  for (const mock of [mockPush, mockReplace, mockBack]) mock.mockClear();
});

describe("the family's programme (CP-22)", () => {
  it.each([390, 1440])("shows each function and opens its page, at %i wide", async (width) => {
    mockWindow.width = width;
    await showTab();
    const spoken = "Sangeet, Saturday 13 February, 7:30 pm, Lakeside Lawn, Planned, 236 guests";
    await fireEvent.press(await screen.findByLabelText(spoken));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/functions/[functionId]",
      params: { functionId: SANGEET.id, wedding: OWN_WEDDING.id },
    });
  });

  // Three abreast broke their names in two on a tablet held sideways: "Mehen" over "di".
  it.each([
    [390, 1],
    [820, 1],
    [1024, 2],
    [1440, 2],
  ])("has room for a function's name, at %i wide", async (width, abreast) => {
    mockWindow.width = width;
    const more = [3, 4].map((n) => ({ ...SANGEET, id: BRUNCH.id.replace(/2$/, String(n)) }));
    await showTab({ [`${WEDDING}/functions`]: data({ items: [SANGEET, ...more] }) });
    const row = (await screen.findByTestId(`programme-${SANGEET.id}`)).parent?.parent;
    expect(row?.children).toHaveLength(abreast);
  });

  it.each([390, 1440])("strikes a cancelled one through, with its date, at %i", async (width) => {
    mockWindow.width = width;
    await showTab();
    const name = await screen.findByText("Farewell brunch");
    expect(String(name.props.className)).toContain("line-through");
    expect(screen.getByText("Cancelled on 20 December 2026")).toBeOnTheScreen();
    expect(screen.queryByText("Venue to come")).toBeNull();
    expect(String(screen.getByText("Sangeet").props.className)).not.toContain("line-through");
  });

  it.each([390, 1440])(
    "says what is designed for one and waits for their yes, at %i",
    async (width) => {
      mockWindow.width = width;
      await showTab({
        [`${WEDDING}/designs`]: data({ items: [STAGE, COLOURS].map(listedDesign) }),
      });
      expect(await screen.findByText("Sangeet stage, to decide")).toBeOnTheScreen();
      expect(screen.getByLabelText(/^Sangeet, .*, Sangeet stage, to decide$/)).toBeOnTheScreen();
    },
  );

  it("counts those that stand, and keeps them all for a calendar", async () => {
    await showTab();
    expect(await screen.findByRole("header", { name: "One function" })).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: /^Add to my calendar: the whole programme/ }),
    ).toBeOnTheScreen();
  });

  it("goes to the overview and stays there when they are pressed again", async () => {
    await showTab();
    await fireEvent.press(await screen.findByRole("tab", { name: "Overview" }));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/portal/wedding/about",
      params: { wedding: OWN_WEDDING.id },
    });
    mockReplace.mockClear();
    await fireEvent.press(screen.getByRole("tab", { name: "Functions" }));
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("goes to the vendors, a tab of their own (CP-26, D-333)", async () => {
    await showTab();
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map(({ props }) => props.accessibilityLabel)).toEqual([
      "Overview",
      "Functions",
      "Designs",
      "Vendors",
      "Budget",
      "Invitations",
      "Requests",
      "Files",
    ]);
    await fireEvent.press(screen.getByRole("tab", { name: "Vendors" }));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/portal/wedding/vendors",
      params: { wedding: OWN_WEDDING.id },
    });
  });

  it("says what comes while there is none, and offers another try when it can't be read", async () => {
    await showTab({ [`${WEDDING}/functions`]: data({ items: [] }) });
    expect(
      await screen.findByText("Your functions show here once their days are set"),
    ).toBeOnTheScreen();
    await screen.unmount();
    await showTab({ [`${WEDDING}/functions`]: () => failure("internal", 500) });
    expect(await screen.findByRole("button", { name: "Try again" })).toBeOnTheScreen();
  });
});

describe("one function of it (CP-23)", () => {
  it.each([390, 1440])("says when, where, how it goes and what to wear, at %i", async (width) => {
    mockWindow.width = width;
    await showFunction();
    expect(await screen.findByRole("header", { name: "Sangeet" })).toBeOnTheScreen();
    expect(
      screen.getByText("Saturday 13 February, 7:30 pm to 1 am. Lakeside Lawn."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "How the evening goes" })).toBeOnTheScreen();
    expect(screen.getByLabelText("7:30 pm to 8:15 pm, Welcome drinks and dhol")).toBeOnTheScreen();
    expect(screen.getByLabelText("8:15 pm, Family performances, Six songs")).toBeOnTheScreen();
    expect(screen.getByLabelText("Where: Lakeside Lawn, Raj Niwas Palace")).toBeOnTheScreen();
    expect(screen.getByLabelText("What to wear: Festive")).toBeOnTheScreen();
  });

  it("asks for a change in a request about this function", async () => {
    await showFunction();
    await fireEvent.press(await screen.findByText("Ask for a change"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/requests/new",
      params: { wedding: OWN_WEDDING.id, function: SANGEET.id, kind: "change_request" },
    });
  });

  it("asks for no change of a wedding that is over", async () => {
    const over = { ...OWN_WEDDING, status: "closed" };
    await showFunction({ "GET /projects/weddings": data({ items: [over] }) });
    expect(await screen.findByLabelText("What to wear: Festive")).toBeOnTheScreen();
    expect(screen.queryByText("Ask for a change")).toBeNull();
  });

  it.each([390, 1440])("can be printed and kept in a calendar, at %i (D-339)", async (width) => {
    mockWindow.width = width;
    await showFunction();
    expect(await screen.findByTestId(`programme-pdf-${SANGEET.id}`)).toBeOnTheScreen();
    expect(screen.getByTestId(`programme-calendar-${SANGEET.id}`)).toBeOnTheScreen();
  });

  it("says a cancelled one is off, and nothing of how it would have gone", async () => {
    await showFunction({
      [`${WEDDING}/functions/${SANGEET.id}`]: data({ ...SANGEET_DETAIL, ...OFF }),
    });
    expect(await screen.findByText("Cancelled on 20 December 2026")).toBeOnTheScreen();
    expect(screen.queryByText("Ask for a change")).toBeNull();
    expect(screen.queryByText("Welcome drinks and dhol")).toBeNull();
    expect(screen.queryByText("236")).toBeNull();
  });

  it.each([390, 1440])(
    "shows what is designed for it, and for nothing else, at %i",
    async (width) => {
      mockWindow.width = width;
      await showFunction({
        [`${WEDDING}/designs`]: data({ items: [STAGE, COLOURS].map(listedDesign) }),
      });
      await fireEvent.press(await screen.findByTestId(`function-design-${STAGE.id}`));
      expect(mockPush).toHaveBeenCalledWith(familyDesignHref(OWN_WEDDING.id, STAGE.id));
      expect(screen.queryByTestId(`function-design-${COLOURS.id}`)).toBeNull();
    },
  );

  it("says the timings are to come while none is shared", async () => {
    await showFunction({
      [`${WEDDING}/functions/${SANGEET.id}`]: data({ ...SANGEET_DETAIL, programme: [] }),
    });
    expect(
      await screen.findByText("The timings show here once they’re settled."),
    ).toBeOnTheScreen();
  });

  it("says one that is not there isn't, with the way to the programme", async () => {
    await showFunction({
      [`${WEDDING}/functions/${SANGEET.id}`]: () => failure("not_found", 404),
    });
    expect(await screen.findByText("This function isn’t here")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "See all functions" }));
    expect(mockBack).toHaveBeenCalled();
  });
});

describe("the sample wedding a demo looks around (AC-03.5, D-316)", () => {
  it("has the same programme, and says its people and places are made up", async () => {
    await showTab({}, ME_DEMO);
    expect(await screen.findByText("Ananya & Kabir, a sample wedding")).toBeOnTheScreen();
    expect(await screen.findByTestId(`programme-${SANGEET.id}`)).toBeOnTheScreen();
  });

  it("has nothing to change, nobody to ring and no family", async () => {
    await renderWithApi(
      <WeddingScreen section="about" />,
      api(ME_DEMO, { [WEDDING]: data({ ...OWN_WEDDING_DETAIL, family: [] }) }),
    );
    expect(await screen.findByText("Runs your wedding")).toBeOnTheScreen();
    for (const words of ["Something changed? Tell AMPM", "AMPM-2027-014"]) {
      expect(screen.queryByText(words)).toBeNull();
    }
    expect(screen.queryByTestId("own-wedding-family")).toBeNull();
    await screen.unmount();
    await showFunction({}, ME_DEMO);
    expect(await screen.findByText("Welcome drinks and dhol")).toBeOnTheScreen();
    expect(screen.queryByText("Ask for a change")).toBeNull();
  });

  it("has no budget to open (D-326)", async () => {
    await showTab({}, ME_DEMO);
    expect(await screen.findByText("Overview")).toBeOnTheScreen();
    expect(screen.queryByText("Budget")).toBeNull();
    await screen.unmount();
    await showTab();
    expect(await screen.findByText("Budget")).toBeOnTheScreen();
  });

  it("keeps the tab as it was until the first sample is made", async () => {
    await showTab({ "GET /projects/weddings": data({ items: [] }) }, ME_DEMO);
    expect(await screen.findByText("This opens when AMPM plans your wedding")).toBeOnTheScreen();
  });

  it("says it only to a demo", async () => {
    await showTab();
    expect(await screen.findByTestId(`programme-${SANGEET.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("sample-wedding-note")).toBeNull();
  });
});
