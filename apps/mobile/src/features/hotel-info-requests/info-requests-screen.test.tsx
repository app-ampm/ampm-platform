import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { InfoRequestsScreen } from "./info-requests-screen";
import {
  newHotelRequestFixture,
  NEW_REQUEST_ID,
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  requestSummaryFixture,
  staffMeFixture,
  type FetchFn,
} from "./info-requests.test-utils";

const mockPush = jest.fn();
const PHONE = 390;
const DESKTOP = 1280;
let mockWidth = DESKTOP;
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
    canGoBack: () => true,
    replace: jest.fn(),
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 900, scale: 2, fontScale: 1 }),
}));

type Roles = ReturnType<typeof staffMeFixture>["roles"];

const LIVE = requestSummaryFixture();
const NEW_HOTEL = newHotelRequestFixture();
const SECOND_ID = "018f0000-0000-7000-8000-0000000c2003";

interface Api {
  readonly fetch: FetchFn;
  /** The query of every inbox page asked for. */
  readonly inbox: string[];
}

/** The inbox (two rows, or what `pages` answers by cursor), a new hotel's detail, and `/me`. */
function queueApi(
  roles: Roles = ["HT"],
  page: (search: URLSearchParams) => unknown = () => ({
    items: [LIVE, NEW_HOTEL],
    nextCursor: null,
  }),
): Api {
  const api: Api = {
    inbox: [],
    fetch: (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/me") return Promise.resolve(ok(staffMeFixture(roles)));
      if (url.pathname === "/hotels-admin/info-requests") {
        api.inbox.push(url.search);
        return Promise.resolve(ok(page(url.searchParams)));
      }
      if (url.pathname === `/hotels-admin/info-requests/${NEW_REQUEST_ID}`) {
        return Promise.resolve(ok(NEW_HOTEL));
      }
      if (url.pathname === `/hotels-admin/info-requests/${REQUEST_ID}`) {
        return Promise.resolve(ok(requestFullFixture()));
      }
      if (url.pathname === "/hotels-admin/hotel-form-mode") {
        return Promise.resolve(ok({ mode: "on" }));
      }
      if (url.pathname === "/hotels-admin/destinations") return Promise.resolve(ok({ items: [] }));
      return Promise.resolve(new Response(null, { status: 404 }));
    },
  };
  return api;
}

/** Picks a quick view in the row over the list, at a desk. */
async function narrowTo(view: string): Promise<void> {
  await fireEvent.press(screen.getByTestId("requests-show"));
  await fireEvent.press(await screen.findByTestId(`requests-show-option-${view}`));
}

beforeEach(() => {
  mockPush.mockClear();
  mockWidth = DESKTOP;
});

describe("InfoRequestsScreen (TW-99): on a phone", () => {
  beforeEach(() => {
    mockWidth = PHONE;
  });

  it("lists the forms and opens a hotel's page from its row", async () => {
    await renderWithApi(<InfoRequestsScreen />, queueApi().fetch);
    // Sections done out of the seven, and where the form stands.
    expect(await screen.findByText("Udaipur, first form. 0 of 7 sections")).toBeOnTheScreen();
    expect(screen.getAllByText("Not started").length).toBeGreaterThan(0);
    // Nothing waits for the team, so no form stands over the list.
    expect(screen.queryByTestId("request-first")).toBeNull();
    await fireEvent.press(
      await screen.findByLabelText("HIR-2026-0001, The Lakeside Palace, Udaipur, with the hotel"),
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]/details",
      params: { hotelId: LIVE.hotelId },
    });
  });

  it("opens the review from a form the hotel has sent back", async () => {
    const submitted = requestSummaryFixture({ status: "submitted" });
    await renderWithApi(
      <InfoRequestsScreen />,
      queueApi(["HT"], () => ({ items: [submitted], nextCursor: null })).fetch,
    );
    await fireEvent.press(
      await screen.findByLabelText("HIR-2026-0001, The Lakeside Palace, Udaipur, to read"),
    );
    const review = {
      pathname: "/hotels-admin/requests/[requestId]",
      params: { requestId: submitted.id },
    };
    expect(mockPush).toHaveBeenLastCalledWith(review);
    // The first to read stands over the list too, and opens the same page.
    mockPush.mockClear();
    await fireEvent.press(await screen.findByTestId("request-first-read"));
    expect(mockPush).toHaveBeenLastCalledWith(review);
  });

  it("asks nothing over the list of a role that only reads it", async () => {
    const submitted = requestSummaryFixture({ status: "submitted" });
    await renderWithApi(
      <InfoRequestsScreen />,
      queueApi(["PM"], () => ({ items: [submitted], nextCursor: null })).fetch,
    );
    expect(await screen.findByTestId("requests-table")).toBeOnTheScreen();
    expect(screen.queryByTestId("request-first")).toBeNull();
  });

  it("shows a new hotel's proposed name and place, and opens its form on a sheet", async () => {
    await renderWithApi(<InfoRequestsScreen />, queueApi(["PM"]).fetch);
    const row = await screen.findByLabelText(
      "HIR-2026-0002, The Desert Fort, Jaisalmer, with the hotel",
    );
    await fireEvent.press(row);
    expect(await screen.findByTestId("request-card")).toBeOnTheScreen();
    expect(screen.getByTestId("request-proposed-hotel")).toHaveTextContent(
      "The Desert Fort, Jaisalmer, https://desert-fort.example",
    );
    expect(mockPush).not.toHaveBeenCalled();
    // A Project Manager reads the summary: no action on the sheet.
    expect(screen.queryByTestId("request-actions")).toBeNull();
  });
});

describe("InfoRequestsScreen (TW-99): beside the list on a desktop", () => {
  it("shows the first form, then the one chosen, and opens its hotel", async () => {
    await renderWithApi(<InfoRequestsScreen />, queueApi().fetch);
    const side = await screen.findByTestId("request-side");
    expect(within(side).getByRole("header", { name: "The Lakeside Palace" })).toBeOnTheScreen();
    expect(await within(side).findByTestId("request-actions")).toBeOnTheScreen();
    await fireEvent.press(within(side).getByTestId("request-side-hotel"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]/details",
      params: { hotelId: LIVE.hotelId },
    });
    await fireEvent.press(await screen.findByLabelText(/^HIR-2026-0002, The Desert Fort/));
    const chosen = await screen.findByTestId("request-side");
    expect(within(chosen).getByRole("header", { name: "The Desert Fort" })).toBeOnTheScreen();
    // A new hotel has no page of its own to open yet.
    expect(within(chosen).queryByTestId("request-side-hotel")).toBeNull();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("starts with the form that waits, and marks its row", async () => {
    const submitted = requestSummaryFixture({ id: SECOND_ID, status: "submitted" });
    await renderWithApi(
      <InfoRequestsScreen />,
      queueApi(["HT"], () => ({ items: [LIVE, submitted], nextCursor: null })).fetch,
    );
    expect(await screen.findByTestId("request-side-read")).toBeOnTheScreen();
    expect(screen.getByTestId(`request-row-${SECOND_ID}`)).toBeSelected();
    expect(screen.getByTestId(`request-row-${LIVE.id}`)).not.toBeSelected();
  });

  it("counts where the forms stand, only while it has every one of them", async () => {
    const submitted = requestSummaryFixture({ id: SECOND_ID, status: "submitted" });
    await renderWithApi(
      <InfoRequestsScreen />,
      queueApi(["HT"], () => ({ items: [LIVE, NEW_HOTEL, submitted], nextCursor: null })).fetch,
    );
    expect(await screen.findByTestId("requests-figures-to-read")).toHaveTextContent(/1/);
    expect(screen.getByTestId("requests-figures-with-hotel")).toHaveTextContent(/2/);
    await narrowTo("to-read");
    await waitFor(() => expect(screen.queryByTestId("requests-figures")).toBeNull());
  });

  it("leads to the review once the hotel has sent its form back", async () => {
    const submitted = requestSummaryFixture({ status: "submitted" });
    await renderWithApi(
      <InfoRequestsScreen />,
      queueApi(["HT"], () => ({ items: [submitted], nextCursor: null })).fetch,
    );
    await fireEvent.press(await screen.findByTestId("request-side-read"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/hotels-admin/requests/[requestId]",
      params: { requestId: submitted.id },
    });
  });
});

describe("InfoRequestsScreen (TW-99): filters and the list", () => {
  it("narrows the list with a quick view, one at a time", async () => {
    const api = queueApi();
    await renderWithApi(<InfoRequestsScreen />, api.fetch);
    await screen.findByTestId("requests-table");
    await narrowTo("to-read");
    await waitFor(() => expect(api.inbox).toContain("?status=submitted"));
    await narrowTo("not-opened");
    await waitFor(() => expect(api.inbox).toContain("?chase=no_code"));
    await narrowTo("in-list");
    await waitFor(() => expect(api.inbox).toContain("?status=merged"));
  });

  it("asks for every other filter from the sheet, and counts them on its button", async () => {
    const api = queueApi();
    await renderWithApi(<InfoRequestsScreen />, api.fetch);
    await screen.findByTestId("requests-table");
    await fireEvent.press(screen.getByTestId("requests-more-filters"));
    await fireEvent.press(await screen.findByTestId("requests-status-submitted"));
    await waitFor(() => expect(api.inbox).toContain("?status=submitted"));
    await fireEvent.press(screen.getByTestId("requests-kind-refresh"));
    await waitFor(() => expect(api.inbox).toContain("?status=submitted&kind=refresh"));
    await fireEvent.press(screen.getByTestId("requests-chase-expiring_soon"));
    await waitFor(() =>
      expect(api.inbox).toContain("?status=submitted&kind=refresh&chase=expiring_soon"),
    );
    await fireEvent.press(screen.getByTestId("requests-status-all"));
    await waitFor(() => expect(api.inbox).toContain("?kind=refresh&chase=expiring_soon"));
    // Each filter has applied already, so the cross closes the sheet as "Show them" does.
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByTestId("requests-more-filters")).toHaveTextContent("Filters, 2 on");
  });

  it("lets the Super Admin show the test forms", async () => {
    const api = queueApi(["SA"]);
    await renderWithApi(<InfoRequestsScreen />, api.fetch);
    await screen.findByTestId("requests-table");
    await fireEvent.press(screen.getByTestId("requests-more-filters"));
    await fireEvent.press(await screen.findByTestId("requests-tests"));
    await waitFor(() => expect(api.inbox).toContain("?includeTests=true"));
  });

  it("offers the Hotel team no test forms switch", async () => {
    await renderWithApi(<InfoRequestsScreen />, queueApi(["HT"]).fetch);
    await screen.findByTestId("requests-table");
    await fireEvent.press(screen.getByTestId("requests-more-filters"));
    expect(await screen.findByTestId("requests-status-submitted")).toBeOnTheScreen();
    expect(screen.queryByTestId("requests-tests")).toBeNull();
  });

  it("sends a new hotel a form, for the roles that may", async () => {
    await renderWithApi(<InfoRequestsScreen />, queueApi(["HT"]).fetch);
    await fireEvent.press(await screen.findByTestId("requests-send"));
    expect(await screen.findByTestId("invite-hotel-name")).toBeOnTheScreen();
  });

  it("offers a Project Manager no Send a form, which needs the create key", async () => {
    await renderWithApi(<InfoRequestsScreen />, queueApi(["PM"]).fetch);
    await screen.findByTestId("requests-table");
    expect(screen.queryByTestId("requests-send")).toBeNull();
  });

  it("has the quick views as chips on a phone", async () => {
    mockWidth = PHONE;
    const api = queueApi();
    await renderWithApi(<InfoRequestsScreen />, api.fetch);
    await screen.findByTestId("requests-table");
    await fireEvent.press(screen.getByTestId("requests-view-to-read"));
    await waitFor(() => expect(api.inbox).toContain("?status=submitted"));
  });

  it("loads the next page from the footer", async () => {
    const second = requestSummaryFixture({ id: SECOND_ID, reference: "HIR-2026-0003" });
    const api = queueApi(["HT"], (search) =>
      search.get("cursor")
        ? { items: [second], nextCursor: null }
        : { items: [LIVE], nextCursor: LIVE.id },
    );
    await renderWithApi(<InfoRequestsScreen />, api.fetch);
    await fireEvent.press(await screen.findByTestId("requests-load-more"));
    expect(await screen.findByLabelText(/^HIR-2026-0003/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^HIR-2026-0001/)).toBeOnTheScreen();
    expect(screen.queryByTestId("requests-load-more")).toBeNull();
  });

  it("says when there is no form yet, and when the filters match none", async () => {
    const api = queueApi(["HT"], () => ({ items: [], nextCursor: null }));
    await renderWithApi(<InfoRequestsScreen />, api.fetch);
    expect(await screen.findByText("No forms yet")).toBeOnTheScreen();
    await narrowTo("to-read");
    expect(await screen.findByText("No forms match")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Show them all"));
    expect(await screen.findByText("No forms yet")).toBeOnTheScreen();
  });

  it("shows the error state when the inbox fails", async () => {
    const fetch: FetchFn = (input) =>
      Promise.resolve(
        new URL(String(input)).pathname === "/me"
          ? ok(staffMeFixture(["HT"]))
          : new Response(JSON.stringify({ error: { code: "internal", message: "x" } }), {
              status: 500,
            }),
      );
    await renderWithApi(<InfoRequestsScreen />, fetch);
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });
});
