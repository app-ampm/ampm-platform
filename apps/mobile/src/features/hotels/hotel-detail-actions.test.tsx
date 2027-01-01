import type { EntitlementModule, HotelView, MeResponse, WeddingDetailsView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import { HotelDetailScreen } from "./hotel-detail-screen";
import { ratesOf } from "./hotel-page.fixtures";
import { FORT, HAVELI, PAVILION, SUBSCRIBER as SAVER, WEDDING } from "./hotels-screen.fixtures";
import {
  clientMe,
  detailFixture,
  fail,
  fakeApi,
  HOTEL_ID,
  hotelFixture,
  ok,
  pageOf,
  renderWithApi,
  savedFixture,
  savedIds,
} from "./hotels.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: mockPush, dismissTo: jest.fn() }),
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

/** A plan that saves hotels and may ask AMPM about them, so the page's main action is the question. */
const ASKER: readonly EntitlementModule[] = [...SAVER, "hotel_assistance"];

interface Account {
  readonly me?: MeResponse;
  readonly saved?: readonly HotelView[];
  /** Fails the save and the removal, as the server would on a write it refuses. */
  readonly refuseWrites?: boolean;
  readonly wedding?: WeddingDetailsView;
}

function accountApi({ me = clientMe(ASKER), saved = [], refuseWrites, wedding }: Account) {
  const entries = saved.map((hotel, index) =>
    savedFixture(hotel, `018f0000-0000-7000-8000-0000000000a${index + 1}`),
  );
  return fakeApi((method, url) => {
    if (url.pathname === `/hotels/${HOTEL_ID}/save`) {
      if (refuseWrites) return fail("internal", 500);
      return ok(method === "POST" ? savedFixture(PAVILION, ENQUIRY.id) : { hotelId: HOTEL_ID });
    }
    if (url.pathname === `/hotels/${HOTEL_ID}`)
      return ok(detailFixture({ rates: ratesOf("verified") }));
    if (url.pathname === "/hotels/saved/ids") return ok(savedIds(saved.map(({ id }) => id)));
    if (url.pathname === "/hotels/saved") return ok(pageOf(entries));
    if (url.pathname === "/crm/portal/wedding") return wedding ? ok(wedding) : undefined;
    return url.pathname === "/me" ? ok(me) : undefined;
  });
}

async function show(account: Account = {}) {
  const api = accountApi(account);
  await renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, api.fetch);
  await screen.findByRole("header", { name: "The Lake Pavilion" });
  return api;
}

/** The account's modules, the listed ones read-only (a downgrade keeps them readable first). */
function withReadOnly(modules: readonly EntitlementModule[], readOnly: EntitlementModule[]) {
  const me = clientMe(modules);
  return { ...me, entitlements: { ...me.entitlements, readOnlyModules: readOnly } };
}

const classOf = (name: string, role: "button" | "link" = "button") =>
  String(screen.getByRole(role, { name }).props.className ?? "");

beforeEach(() => {
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("the hotel page's actions on a phone", () => {
  it("asks about the dates from the bar's one gold button", async () => {
    await show();
    const ask = await screen.findByRole("link", { name: "Ask about my dates" });
    expect(String(ask.props.className)).toContain("bg-brand");
    await fireEvent.press(ask);
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/new?hotelId=${HOTEL_ID}`);
  });

  it("names the dates on it where they are short enough to stand beside Compare", async () => {
    await show({ wedding: WEDDING });
    expect(await screen.findByRole("link", { name: "Ask about 12 to 14 Feb" })).toBeOnTheScreen();
    await screen.unmount();
    await show({ wedding: { ...WEDDING, tentativeDateTo: "2027-03-01" } });
    expect(await screen.findByRole("link", { name: "Ask about my dates" })).toBeOnTheScreen();
  });

  it("sets this hotel beside the client's others from the bar too", async () => {
    await show({ saved: [PAVILION, HAVELI] });
    const compare = await screen.findByRole("link", { name: "Compare with one saved" });
    expect(within(compare).getByText("Compare", { includeHiddenElements: true })).toBeTruthy();
  });

  it("keeps the save on a heart over the picture, which says when the hotel is saved", async () => {
    const api = await show();
    await fireEvent.press(await screen.findByRole("button", { name: "Save hotel" }));
    expect(classOf("Save hotel")).not.toContain("bg-brand");
    await waitFor(() => expect(api.calls).toContain(`POST /hotels/${HOTEL_ID}/save`));
    await screen.unmount();
    await show({ saved: [PAVILION] });
    expect(await screen.findByRole("button", { name: "Saved" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Save hotel" })).toBeNull();
  });

  it("makes the save the bar's gold button for an account that may not ask", async () => {
    const api = await show({ me: clientMe(SAVER) });
    const save = await screen.findByRole("button", { name: "Save hotel" });
    expect(String(save.props.className)).toContain("bg-brand");
    expect(screen.queryByTestId("hotel-ask")).toBeNull();
    await fireEvent.press(save);
    await waitFor(() => expect(api.calls).toContain(`POST /hotels/${HOTEL_ID}/save`));
  });

  it("turns that button brown once saved, and removes the hotel on a second press", async () => {
    const api = await show({ me: clientMe(SAVER), saved: [PAVILION] });
    await screen.findByRole("button", { name: "Saved" });
    expect(classOf("Saved")).toContain("bg-highlight");
    await fireEvent.press(screen.getByRole("button", { name: "Saved" }));
    await waitFor(() => expect(api.calls).toContain(`DELETE /hotels/${HOTEL_ID}/save`));
  });

  it("says so when the saved hotels cannot be updated", async () => {
    await show({ me: clientMe(SAVER), refuseWrites: true });
    await fireEvent.press(await screen.findByRole("button", { name: "Save hotel" }));
    expect(await screen.findByText("Could not update your saved hotels")).toBeOnTheScreen();
    // Dismissing also clears the toast's timer, which would otherwise outlive the test.
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.dismiss }));
    expect(screen.queryByText("Could not update your saved hotels")).toBeNull();
  });
});

describe.each([
  ["a phone", 390],
  ["a desk", 1440],
])("what the plan does not hold, on %s", (_, width) => {
  beforeEach(() => {
    mockWindow.width = width;
  });

  it("hides the save while the saved hotels are read-only", async () => {
    await show({ me: withReadOnly(ASKER, ["saved_hotels"]), saved: [PAVILION, HAVELI] });
    // The question proves /me has loaded; only the write is withheld.
    await screen.findByTestId("hotel-ask");
    expect(screen.queryByRole("button", { name: /^Saved?( hotel)?$/ })).toBeNull();
  });

  it("offers no question without the entitlement, or with it read-only", async () => {
    await show({ me: withReadOnly(ASKER, ["hotel_assistance"]) });
    // The save takes its place as the one gold button, which proves /me has loaded.
    await screen.findByRole("button", { name: "Save hotel" });
    expect(classOf("Save hotel")).toContain("bg-brand");
    expect(screen.queryByTestId("hotel-ask")).toBeNull();
  });

  it("offers neither to an account that may only look", async () => {
    await show({ me: clientMe(["hotel_discovery"]) });
    expect(screen.queryByTestId("hotel-ask")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Saved?( hotel)?$/ })).toBeNull();
    expect(screen.queryByTestId("hotel-compare")).toBeNull();
  });
});

describe("the hotel page's actions at a desk", () => {
  beforeEach(() => {
    mockWindow.width = 1440;
  });

  const side = () => within(screen.getByTestId("hotel-detail-side"));

  it("asks about the dates beside the costs, and closes the page on the gold button", async () => {
    await show();
    await fireEvent.press(await side().findByRole("link", { name: "Ask about my dates" }));
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/new?hotelId=${HOTEL_ID}`);
    const closing = within(screen.getByTestId("hotel-closing"));
    expect(closing.getByRole("header", { name: "Is it free on your dates?" })).toBeOnTheScreen();
    await fireEvent.press(closing.getByRole("link", { name: "Ask us to check" }));
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it("names the wedding's dates once the client has told AMPM", async () => {
    await show({ wedding: WEDDING });
    expect(
      await screen.findByRole("header", { name: "Is 12 to 14 February 2027 free?" }),
    ).toBeOnTheScreen();
    expect(side().getByRole("link", { name: /^Ask about 12 to 14 February/ })).toBeOnTheScreen();
  });

  it("sets this hotel beside the client's others once it is one of two to four saved", async () => {
    await show({ saved: [PAVILION, HAVELI, FORT] });
    const [compare] = await screen.findAllByRole("link", { name: "Compare with two saved" });
    if (!compare) throw new Error("no compare");
    await fireEvent.press(compare);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/hotels/compare",
      params: { ids: `${HOTEL_ID},${HAVELI.id},${FORT.id}` },
    });
  });

  it("opens the saved hotels to pick from when there are more than the compare holds", async () => {
    const more = ["c1", "c2"].map((end) =>
      hotelFixture({ id: `018f0000-0000-7000-8000-0000000000${end}` }),
    );
    await show({ saved: [PAVILION, HAVELI, FORT, ...more] });
    const [compare] = await screen.findAllByRole("link", { name: "Compare saved hotels" });
    if (!compare) throw new Error("no compare");
    await fireEvent.press(compare);
    expect(mockPush).toHaveBeenCalledWith("/hotels/saved");
  });

  it("offers no compare until this hotel is saved with another", async () => {
    await show({ saved: [HAVELI, FORT] });
    await screen.findByRole("button", { name: "Save hotel" });
    expect(screen.queryByTestId("hotel-compare")).toBeNull();
    await screen.unmount();
    await show({ saved: [PAVILION] });
    await screen.findByRole("button", { name: "Saved" });
    expect(screen.queryByTestId("hotel-compare")).toBeNull();
  });

  it("saves from the row under the picture, or from the costs for an account that may not ask", async () => {
    await show();
    expect(await screen.findByTestId("hotel-save")).toHaveAccessibleName("Save hotel");
    await screen.unmount();
    await show({ me: clientMe(SAVER) });
    expect(await side().findByRole("button", { name: "Save hotel" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Save hotel" })).toHaveLength(1);
    expect(screen.queryByTestId("hotel-closing")).toBeNull();
  });
});
