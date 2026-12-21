import type { EntitlementModule, SavedHotelView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor } from "../../test/render";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { HotelsScreen } from "./hotels-screen";
import { FORT, HAVELI, PAVILION, SUBSCRIBER } from "./hotels-screen.fixtures";
import {
  clientMe,
  fail,
  fakeApi,
  ok,
  pageOf,
  renderWithApi,
  savedFixture,
  savedIds,
} from "./hotels.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest
    .requireActual<typeof PortalTestRouter>("../portal/portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href), dismissTo: () => {} }),
);

/** A saved hotel's row id (a real UUID, as the schema requires). */
const SAVED_ID = "018f0000-0000-7000-8000-0000000005ed";
/** An account that may browse but keeps no saved hotels, so no heart and no compare is offered. */
const BROWSE_ONLY: readonly EntitlementModule[] = ["hotel_discovery"];

interface Discovery {
  readonly modules?: readonly EntitlementModule[];
  readonly hotels?: readonly (typeof PAVILION)[];
  readonly saved?: readonly SavedHotelView[];
  /** Fails every save, as the server would on a write it refuses. */
  readonly failSave?: boolean;
}

/** The search with these hotels, and the save that the heart and the compare both make. */
function discovery({
  modules = SUBSCRIBER,
  hotels = [PAVILION],
  saved = [],
  failSave,
}: Discovery = {}) {
  return fakeApi((method, url) => {
    if (url.pathname === "/me") return ok(clientMe(modules));
    if (url.pathname === "/hotels/saved/ids")
      return ok(savedIds(saved.map(({ hotel }) => hotel.id)));
    if (url.pathname === "/hotels/saved") return ok(pageOf(saved));
    if (url.pathname === "/hotels") return ok(pageOf(hotels));
    const target = hotels.find(({ id }) => url.pathname === `/hotels/${id}/save`);
    if (!target || method === "GET") return undefined;
    if (failSave) return fail("internal", 500);
    return method === "POST"
      ? { status: 201, body: { data: savedFixture(target, SAVED_ID) } }
      : ok({ hotelId: target.id });
  });
}

const show = (options?: Discovery) => {
  const api = discovery(options);
  return renderWithApi(<HotelsScreen />, api.fetch).then(() => api);
};
const press = async (name: string) => fireEvent.press(await screen.findByRole("button", { name }));
const pick = async (id: string) =>
  fireEvent.press(await screen.findByTestId(`compare-select-${id}`));

beforeEach(() => mockPush.mockClear());

describe("the save heart on a hotel's card (B12)", () => {
  it("names its hotel, so one heart in a list is told from another (WCAG 2.4.4)", async () => {
    await show();
    expect(await screen.findByRole("button", { name: "Save The Lake Pavilion" })).toBeOnTheScreen();
  });

  it("says a hotel is saved, from every saved id and not only the first page of the list", async () => {
    const api = fakeApi((_method, url) => {
      if (url.pathname === "/me") return ok(clientMe(SUBSCRIBER));
      if (url.pathname === "/hotels") return ok(pageOf([PAVILION]));
      if (url.pathname === "/hotels/saved/ids") return ok(savedIds([PAVILION.id]));
      return url.pathname === "/hotels/saved" ? ok(pageOf([])) : undefined;
    });
    await renderWithApi(<HotelsScreen />, api.fetch);
    expect(
      await screen.findByRole("button", { name: "The Lake Pavilion, saved" }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Save The Lake Pavilion" })).toBeNull();
  });

  it("is not there for an account that may browse but not save", async () => {
    await show({ modules: BROWSE_ONLY });
    expect(await screen.findByRole("button", { name: /^The Lake Pavilion in/ })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Save The Lake Pavilion" })).toBeNull();
  });

  it("saves the hotel without opening it, and removes a saved one", async () => {
    const api = await show();
    await press("Save The Lake Pavilion");
    await waitFor(() => expect(api.calls).toContain(`POST /hotels/${PAVILION.id}/save`));
    expect(mockPush).not.toHaveBeenCalled();
    await screen.unmount();
    const again = await show({ saved: [savedFixture(PAVILION, SAVED_ID)] });
    await press("The Lake Pavilion, saved");
    await waitFor(() => expect(again.calls).toContain(`DELETE /hotels/${PAVILION.id}/save`));
  });
});

describe("comparing from the search (B12b)", () => {
  const TWO = [PAVILION, HAVELI];

  it("is offered with two hotels or more, to an account that can save", async () => {
    await show({ hotels: TWO });
    expect(await screen.findByRole("button", { name: "Compare" })).toBeOnTheScreen();
    await screen.unmount();
    await show();
    await screen.findByRole("button", { name: /^The Lake Pavilion in/ });
    expect(screen.queryByTestId("hotels-compare-toggle")).toBeNull();
    await screen.unmount();
    await show({ hotels: TWO, modules: BROWSE_ONLY });
    await screen.findByRole("button", { name: /^The Lake Pavilion in/ });
    expect(screen.queryByTestId("hotels-compare-toggle")).toBeNull();
  });

  it("says that comparing saves, saves the picks, then opens them side by side", async () => {
    const api = await show({ hotels: TWO });
    await press("Compare");
    expect(
      await screen.findByText("Hotels you compare are added to your saved hotels."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Compare" })).toBeDisabled();
    await pick(PAVILION.id);
    await pick(HAVELI.id);
    // The switch now reads "Stop comparing", so this "Compare" is the bar's.
    await press("Compare");
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/hotels/compare",
        params: { ids: `${PAVILION.id},${HAVELI.id}` },
      }),
    );
    expect(api.calls).toContain(`POST /hotels/${PAVILION.id}/save`);
    expect(api.calls).toContain(`POST /hotels/${HAVELI.id}/save`);
  });

  it("takes four at most, and says how to swap one", async () => {
    const extra = ["a5", "a6"].map((end, index) => ({
      ...PAVILION,
      id: `018f0000-0000-7000-8000-0000000000${end}`,
      name: `Synthetic Palace ${index + 1}`,
    }));
    const five = [PAVILION, HAVELI, FORT, ...extra];
    await show({ hotels: five });
    await press("Compare");
    for (const { id } of five.slice(0, 4)) await pick(id);
    expect(
      screen.getByText("That is 4, the most at once. Untick one to swap it."),
    ).toBeOnTheScreen();
    expect(screen.getByTestId(`compare-select-${String(five[4]?.id)}`)).toBeDisabled();
    await pick(FORT.id);
    expect(screen.getByText("3 selected")).toBeOnTheScreen();
    expect(screen.getByTestId(`compare-select-${String(five[4]?.id)}`)).toBeEnabled();
  });

  it("drops the picks when the client stops comparing", async () => {
    await show({ hotels: TWO });
    await press("Compare");
    await pick(PAVILION.id);
    await press("Stop comparing");
    expect(await screen.findByRole("button", { name: /^The Lake Pavilion in/ })).toBeOnTheScreen();
    await press("Compare");
    expect(await screen.findByTestId(`compare-select-${PAVILION.id}`)).not.toBeChecked();
  });

  it("says so and keeps the picks when a save fails, without opening the side by side", async () => {
    await show({ hotels: TWO, failSave: true });
    await press("Compare");
    await pick(PAVILION.id);
    await pick(HAVELI.id);
    await press("Compare");
    expect(await screen.findByText("Could not add those hotels to compare")).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByTestId(`compare-select-${PAVILION.id}`)).toBeChecked();
    await press(uiCopy.dismiss);
  });
});
