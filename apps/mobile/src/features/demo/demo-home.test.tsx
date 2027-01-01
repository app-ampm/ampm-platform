import { fireEvent, screen } from "../../test/render";
import { ME_DEMO, jsonResponse, portalApi, renderPortal } from "../portal/portal.fixtures";
import { JAIPUR, hotelFixture } from "../hotels/hotels.test-utils";
import type * as RouterStub from "../portal/portal.test-router";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { buildDemoContact } from "./demo-contact.form";
import { demoLine } from "./demo.format";

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest
    .requireActual<typeof RouterStub>("../portal/portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href), replace: jest.fn(), back: jest.fn() }),
);

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const HOTELS = [
  hotelFixture({ id: "018f0000-0000-7000-8000-000000000021", name: "Raj Niwas Palace" }),
  hotelFixture({
    id: "018f0000-0000-7000-8000-000000000022",
    name: "Amer Bagh Haveli",
    destination: JAIPUR,
  }),
];

/** What the real thing costs, said beside the call to talk it over. */
const COST = /A plan, which opens every hotel, costs ₹50,000 for a month\.$/;

beforeEach(() => {
  mockWindow.width = 390;
  mockPush.mockClear();
});

/** The portal's fake API for a demo prospect, recording every Talk to AMPM body it receives. */
function demoApi(hotels: readonly unknown[] = HOTELS, weddings?: readonly unknown[]) {
  const sent: unknown[] = [];
  const base = portalApi(weddings ? onWedding(ME_DEMO) : ME_DEMO, {
    "GET /hotels": () => jsonResponse({ data: { items: hotels, nextCursor: null } }),
    ...(weddings
      ? { "GET /projects/weddings": () => jsonResponse({ data: { items: weddings } }) }
      : {}),
  });
  const fetchImpl: typeof fetch = async (input, init) => {
    if (init?.method === "POST" && String(input).endsWith("/crm/demo/contact")) {
      sent.push(JSON.parse(String(init.body)));
      return jsonResponse({ data: { sentAt: "2026-12-16T10:00:00Z" } }, 201);
    }
    return base(input, init);
  };
  return { fetchImpl, sent };
}

describe("DemoHome (DM-01, D-206)", () => {
  it("shows a demo prospect the demo home, not the plan page", async () => {
    await renderPortal(demoApi().fetchImpl);
    expect(await screen.findByText("Two places, one real hotel in each.")).toBeOnTheScreen();
    expect(
      screen.getByRole("link", { name: /^Raj Niwas Palace, Udaipur, About ₹/ }),
    ).toBeOnTheScreen();
    expect(screen.getByText("One real hotel in each")).toBeOnTheScreen();
    expect(await screen.findByText(COST)).toBeOnTheScreen();
    expect(screen.getByTestId("demo-talk")).toBeOnTheScreen();
    // AMPM converts a prospect when they are ready: no payment here.
    expect(screen.queryByRole("button", { name: /^Pay / })).toBeNull();
  });

  it("keeps the call in reach when no hotel is chosen yet", async () => {
    await renderPortal(demoApi([]).fetchImpl);
    expect(await screen.findByText("Have a look around, Priya")).toBeOnTheScreen();
    expect(screen.getByTestId("demo-talk-call")).toBeOnTheScreen();
  });

  it("requests a call with a time that suits", async () => {
    const api = demoApi();
    await renderPortal(api.fetchImpl);
    await fireEvent.press(await screen.findByTestId("demo-talk-call"));
    await fireEvent.changeText(await screen.findByTestId("demo-contact-time"), "Weekday evenings");
    await fireEvent.press(screen.getByTestId("demo-contact-send"));
    expect(await screen.findByText("Sent to AMPM")).toBeOnTheScreen();
    expect(api.sent).toEqual([{ kind: "call", preferredTime: "Weekday evenings" }]);
  });

  it("asks for the question's text before sending it", async () => {
    const api = demoApi();
    await renderPortal(api.fetchImpl);
    await fireEvent.press(await screen.findByTestId("demo-talk-question"));
    await fireEvent.press(await screen.findByTestId("demo-contact-send"));
    expect(await screen.findByText("Write your question")).toBeOnTheScreen();
    expect(api.sent).toEqual([]);
  });

  it("opens the demo hotels", async () => {
    await renderPortal(demoApi().fetchImpl);
    await fireEvent.press(await screen.findByTestId("demo-hotels-link"));
    expect(mockPush).toHaveBeenCalledWith("/hotels");
    await fireEvent.press(
      screen.getByRole("link", { name: /^Raj Niwas Palace, Udaipur, About ₹/ }),
    );
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels/[id]",
      params: { id: HOTELS[0]?.id },
    });
  });
});

describe("demoLine", () => {
  const at = (...ids: string[]) => ids.map((id) => ({ destination: { ...JAIPUR, id, name: id } }));

  it("counts the places and the hotels in words", () => {
    expect(demoLine(at("a", "b", "c"), false)).toBe("Three places, one real hotel in each.");
    expect(demoLine(at("a", "a", "b"), true)).toBe(
      "Three real hotels in two places, and a sample wedding.",
    );
    expect(demoLine(at("Goa", "Goa"), false)).toBe("Two real hotels in Goa.");
    expect(demoLine(at("a"), false)).toBe("One real hotel to look inside.");
    expect(demoLine([], false)).toBeUndefined();
  });
});

describe("buildDemoContact", () => {
  it("leaves blank fields out and keeps the time for a call only", () => {
    expect(buildDemoContact({ kind: "call", message: " ", preferredTime: " Evenings " })).toEqual({
      ok: true,
      body: { kind: "call", preferredTime: "Evenings" },
    });
    expect(
      buildDemoContact({ kind: "question", message: "Lake view?", preferredTime: "x" }),
    ).toEqual({ ok: true, body: { kind: "question", message: "Lake view?" } });
    expect(buildDemoContact({ kind: "question", message: "", preferredTime: "" })).toEqual({
      ok: false,
      error: "Write your question",
    });
  });

  it.each([390, 1440])("opens the sample wedding from the home, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderPortal(demoApi(HOTELS, [OWN_WEDDING]).fetchImpl);
    await fireEvent.press(await screen.findByTestId("demo-sample-wedding"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding",
      params: { wedding: OWN_WEDDING.id },
    });
    expect(
      screen.getByText("Two places, one real hotel in each, and a sample wedding."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Walk through a sample wedding")).toBeOnTheScreen();
    expect(await screen.findByText(COST)).toBeOnTheScreen();
  });

  it("offers no sample while weddings are off, nor before there is one", async () => {
    await renderPortal(demoApi().fetchImpl);
    expect(await screen.findByText(COST)).toBeOnTheScreen();
    expect(screen.queryByTestId("demo-sample-wedding")).toBeNull();
    await screen.unmount();
    await renderPortal(demoApi(HOTELS, []).fetchImpl);
    expect(await screen.findByText(COST)).toBeOnTheScreen();
    expect(screen.queryByTestId("demo-sample-wedding")).toBeNull();
  });
});
