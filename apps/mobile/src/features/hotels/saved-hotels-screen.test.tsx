import { Text } from "react-native";

import type { EntitlementModule, SavedHotelView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { everyAnswer } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { HAVELI, PAVILION, SUBSCRIBER } from "./hotels-screen.fixtures";
import {
  clientMe,
  COVER_URL,
  fail,
  fakeApi,
  HOTEL_ID,
  hotelFixture,
  offlineFetch,
  ok,
  pageOf,
  pendingFetch,
  renderWithApi,
  savedFixture,
} from "./hotels.test-utils";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { SavedHotelsScreen } from "./saved-hotels-screen";

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () =>
  jest.requireActual<typeof PortalTestRouter>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockRouter.push(href),
    replace: (href) => mockRouter.replace(href),
    dismissTo: (href) => mockRouter.dismissTo(href),
    back: () => mockRouter.back(),
  }),
);

const ENTRY = savedFixture(PAVILION, "018f0000-0000-7000-8000-0000000000a1");
const SECOND = savedFixture(HAVELI, "018f0000-0000-7000-8000-0000000000a2");
const CARD_NAME = "The Lake Pavilion in Udaipur, Rajasthan, saved 2 November 2026";
const REMOVE_NAME = "Remove The Lake Pavilion from your saved hotels";

interface SavedApi {
  readonly modules?: readonly EntitlementModule[];
  /** Fails every change, as the server would on a write it refuses. */
  readonly refuse?: boolean;
}

/** The client's saved hotels; a removal and a note answer as the API does. */
function savedApi(
  items: readonly SavedHotelView[],
  { modules = SUBSCRIBER, refuse = false }: SavedApi = {},
) {
  return fakeApi((method, url) => {
    if (url.pathname === "/me") return ok(clientMe(modules));
    if (url.pathname === "/hotels/saved") return ok(pageOf(items));
    if (url.pathname !== `/hotels/${HOTEL_ID}/save`) return undefined;
    if (refuse) return fail("internal", 500);
    if (method === "PATCH") return ok({ ...ENTRY, note: "Great lawn" });
    return method === "DELETE" ? ok({ hotelId: HOTEL_ID }) : undefined;
  });
}

const show = (fetchImpl: typeof fetch) => renderWithApi(<SavedHotelsScreen />, fetchImpl);

beforeEach(() => {
  setToday("2026-12-21T06:30:00.000Z");
  jest.clearAllMocks();
});

describe("SavedHotelsScreen (CP-06)", () => {
  it("offers the plans to a client without one, with nothing to retry (D-266)", async () => {
    await show(
      fakeApi((_method, url) =>
        url.pathname === "/me" ? ok(clientMe([])) : fail("not_found", 404),
      ).fetch,
    );
    expect(await screen.findByText("Save hotels once you have a plan")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: uiCopy.retry })).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "See plans" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/portal");
  });

  it("lists each saved hotel, which opens its page", async () => {
    await show(savedApi([ENTRY]).fetch);
    const card = await screen.findByRole("link", { name: CARD_NAME });
    expect(screen.getByText("One hotel, in Udaipur.")).toBeOnTheScreen();
    // The hotel's button speaks for what is drawn inside it, which is hidden from a screen reader.
    const drawn = within(card);
    expect(drawn.getByText("Udaipur, Rajasthan", { includeHiddenElements: true })).toBeTruthy();
    expect(drawn.getByText("No note yet", { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(card);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels/[id]",
      params: { id: HOTEL_ID },
    });
  });

  it("shows the hotel's cover when it has one, in place of the plain panel", async () => {
    const entry = savedFixture(hotelFixture({ coverUrl: COVER_URL }), ENTRY.id);
    await show(savedApi([entry]).fetch);
    expect(
      await screen.findByLabelText("Photo of The Lake Pavilion", { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(screen.queryByTestId("photo-panel", { includeHiddenElements: true })).toBeNull();
  });

  it("removes a hotel, and says so when it could not", async () => {
    const api = savedApi([ENTRY]);
    await show(api.fetch);
    await fireEvent.press(await screen.findByRole("button", { name: REMOVE_NAME }));
    await waitFor(() => expect(api.calls).toContain(`DELETE /hotels/${HOTEL_ID}/save`));
    await screen.unmount();
    await show(savedApi([ENTRY], { refuse: true }).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: REMOVE_NAME }));
    expect(await screen.findByText("Could not remove the hotel")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.dismiss }));
  });

  it("adds the next page under the first", async () => {
    const api = fakeApi((_method, url) => {
      if (url.pathname !== "/hotels/saved") return undefined;
      return url.searchParams.get("cursor") === "p2"
        ? ok(pageOf([SECOND]))
        : ok(pageOf([ENTRY], "p2"));
    });
    await show(api.fetch);
    expect(await screen.findByText("1+ hotels, in Udaipur.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("saved-load-more"));
    expect(await screen.findByRole("link", { name: /^Amber Haveli in/ })).toBeOnTheScreen();
    expect(screen.getByText("Two hotels, in Udaipur and Jaipur.")).toBeOnTheScreen();
  });

  it("goes back to where the client came from", async () => {
    await show(pendingFetch);
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.screenHeader.back }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe("the client's own note (B15)", () => {
  it("shows the note on the card, and offers to edit it", async () => {
    await show(savedApi([{ ...ENTRY, note: "Great lawn, waiting on a quote" }]).fetch);
    const card = within(await screen.findByRole("link", { name: CARD_NAME }));
    const drawn = { includeHiddenElements: true };
    expect(card.getByText("Great lawn, waiting on a quote", drawn)).toBeTruthy();
    expect(card.queryByText("No note yet", drawn)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Edit note for The Lake Pavilion" }),
    ).toBeOnTheScreen();
  });

  it("is written in a sheet that names the hotel, and saved", async () => {
    const api = savedApi([ENTRY]);
    await show(api.fetch);
    await fireEvent.press(
      await screen.findByRole("button", { name: "Add a note for The Lake Pavilion" }),
    );
    expect(await screen.findByText("Your note on The Lake Pavilion")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Your note"), "Great lawn");
    await fireEvent.press(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(api.calls).toContain(`PATCH /hotels/${HOTEL_ID}/save`));
  });

  it("keeps the words in the sheet when they could not be saved", async () => {
    await show(savedApi([ENTRY], { refuse: true }).fetch);
    await fireEvent.press(
      await screen.findByRole("button", { name: "Add a note for The Lake Pavilion" }),
    );
    await fireEvent.changeText(await screen.findByLabelText("Your note"), "Great lawn");
    await fireEvent.press(screen.getByRole("button", { name: "Save note" }));
    expect(await screen.findByText("Could not save your note")).toBeOnTheScreen();
    expect(screen.getByLabelText("Your note")).toHaveDisplayValue("Great lawn");
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.dismiss }));
  });

  it("takes back that it could not be saved once it is", async () => {
    const api = savedApi([ENTRY], { refuse: true }).fetch;
    const answers = [api, savedApi([ENTRY]).fetch];
    await show((input, init) => (init?.method === "PATCH" ? answers.shift()! : api)(input, init));
    await fireEvent.press(
      await screen.findByRole("button", { name: "Add a note for The Lake Pavilion" }),
    );
    await fireEvent.changeText(await screen.findByLabelText("Your note"), "Great lawn");
    await fireEvent.press(screen.getByRole("button", { name: "Save note" }));
    expect(await screen.findByText("Could not save your note")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(screen.queryByText("Could not save your note")).toBeNull());
  });
});

describe("picking saved hotels to compare", () => {
  it("offers no compare with only one saved, or on a plan that no longer browses", async () => {
    await show(savedApi([ENTRY]).fetch);
    await screen.findByRole("link", { name: CARD_NAME });
    expect(screen.queryByRole("button", { name: /^Compare/ })).toBeNull();
    await screen.unmount();
    const queryClient = await show(savedApi([ENTRY, SECOND], { modules: ["saved_hotels"] }).fetch);
    await screen.findByText("Two hotels, in Udaipur and Jaipur.");
    await everyAnswer(queryClient);
    expect(screen.queryByRole("button", { name: /^Compare/ })).toBeNull();
  });

  it("has them all picked at the start, and opens them side by side", async () => {
    await show(savedApi([ENTRY, SECOND]).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Compare both" }));
    expect(
      screen.getByText("Two hotels, in Udaipur and Jaipur. Compare up to four."),
    ).toBeOnTheScreen();
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels/compare",
      params: { ids: `${HOTEL_ID},${HAVELI.id}` },
    });
  });

  it("waits for two once one is taken out, and takes it back", async () => {
    await show(savedApi([ENTRY, SECOND]).fetch);
    const pick = await screen.findByRole("button", { name: "Compare The Lake Pavilion" });
    expect(pick).toBeSelected();
    await fireEvent.press(pick);
    expect(screen.getByTestId("saved-compare")).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Compare The Lake Pavilion" }));
    expect(screen.getByTestId("saved-compare")).toBeEnabled();
  });

  it("starts with the first four of more, and lets another in once one is out", async () => {
    const more = [3, 4, 5].map((digit) =>
      savedFixture(
        hotelFixture({ id: `018f0000-0000-7000-8000-0000000000d${digit}`, name: `Hall ${digit}` }),
        `018f0000-0000-7000-8000-0000000000a${digit}`,
      ),
    );
    await show(savedApi([ENTRY, SECOND, ...more]).fetch);
    expect(await screen.findByRole("button", { name: "Compare four" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Compare Hall 5" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Compare Hall 3" }));
    expect(screen.getByRole("button", { name: "Compare three" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Compare Hall 5" })).toBeEnabled();
  });
});

describe("SavedHotelsScreen in every other state", () => {
  it("shows the cards' shapes while they load, over the tab bar the route passes", async () => {
    await renderWithApi(<SavedHotelsScreen tabBar={<Text>Tab bar</Text>} />, pendingFetch);
    expect(screen.getByTestId("saved-hotels-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Saved hotels" })).toBeOnTheScreen();
    expect(screen.getByText("Tab bar")).toBeOnTheScreen();
  });

  it("explains how the list fills when it is empty, and opens the search", async () => {
    await show(savedApi([]).fetch);
    expect(await screen.findByText("No saved hotels yet")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("link", { name: "Look at hotels" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/hotels");
  });

  it("offers no search to a plan that ended, which keeps its saved hotels only", async () => {
    const queryClient = await show(savedApi([], { modules: ["saved_hotels"] }).fetch);
    expect(await screen.findByText("No saved hotels yet")).toBeOnTheScreen();
    await everyAnswer(queryClient);
    expect(screen.queryByRole("link", { name: "Look at hotels" })).toBeNull();
  });

  it("asks a signed-out client to sign in", async () => {
    await show(fakeApi(() => fail("unauthenticated", 401)).fetch);
    expect(await screen.findByText("Sign in to see your saved hotels")).toBeOnTheScreen();
  });

  it("offers to try again when the API fails, and says when it is offline", async () => {
    await show(fakeApi(() => fail("internal", 500)).fetch);
    expect(await screen.findByRole("button", { name: uiCopy.retry })).toBeOnTheScreen();
    await screen.unmount();
    await show(offlineFetch);
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });
});
