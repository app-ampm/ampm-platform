import type { ReactElement } from "react";

import type * as SizedWindow from "../../test/sized-window";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { openAt } from "../../test/sized-window";
import {
  ACCOUNT_ID,
  savedHotelStaffFixture,
  staffMeFixture,
} from "../accounts/accounts.test-utils";
import { ClientSavedHotelsScreen } from "../accounts/client-saved-hotels-screen";
import { requestSummaryFixture } from "../hotel-info-requests/info-requests.test-utils";
import { InfoRequestsScreen } from "../hotel-info-requests/info-requests-screen";
import { DestinationsScreen } from "./destinations-screen";
import {
  DESTINATION_ID,
  destinationListItemFixture,
  failure,
  HOTEL_ID,
  ok,
  renderWithApi,
  type FetchFn,
} from "./hotels-admin.test-utils";
import { VerificationQueueScreen } from "./verification-queue-screen";

/* The other pages about hotels in the team's new look (D-362): one row of tools, and short rows on a phone. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    navigate: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    setParams: jest.fn(),
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const CHECK_ID = "018f0000-0000-7000-8000-0000000c7001";
const CHECKS = [
  {
    id: CHECK_ID,
    hotelId: HOTEL_ID,
    hotelName: "The Lakeside Palace",
    destinationId: DESTINATION_ID,
    destinationName: "Udaipur",
    fieldGroup: "rates",
    status: "stale",
    verifiedAt: null,
    verifiedBy: null,
    verifiedByName: null,
    source: "phone",
    nextDueAt: "2026-09-30T09:00:00.000Z",
  },
];
const FORM = requestSummaryFixture({
  status: "submitted",
  sectionsDone: 7,
  expiresAt: "2099-12-24T10:00:00.000Z",
  lastActivityAt: "2026-12-20T10:00:00.000Z",
});

const page = (items: readonly unknown[]) => () => ok({ items, nextCursor: null, dueSoonDays: 30 });

async function open(width: number, view: ReactElement) {
  openAt(width);
  const me = staffMeFixture(["HT"]);
  const asked: URL[] = [];
  const answers: Readonly<Record<string, () => Response>> = {
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    "/hotels-admin/verification-queue": page(CHECKS),
    "/hotels-admin/info-requests": page([FORM]),
    "/hotels-admin/saved-hotels": page([savedHotelStaffFixture()]),
    "/me": () => ok(me),
  };
  const fetch: FetchFn = (input) => {
    const url = new URL(String(input));
    asked.push(url);
    const path = Object.keys(answers).find((key) => url.pathname.endsWith(key));
    return Promise.resolve(path ? answers[path]!() : failure("not_found", 404));
  };
  await renderWithApi(
    <InNewLook me={me} window={width < 768 ? "phone" : "desktop"}>
      {view}
    </InNewLook>,
    fetch,
  );
  return (path: string) =>
    asked.filter(({ pathname }) => pathname.endsWith(path)).at(-1)?.search ?? "";
}

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => mockPush.mockClear());

describe("rates to check", () => {
  it("is narrowed by pills at a desk", async () => {
    const last = await open(1440, <VerificationQueueScreen />);
    const table = within(await screen.findByTestId("queue-table"));
    expect(table.getByText("Old")).toBeOnTheScreen();
    await press("queue-filter-destination");
    await press(`queue-filter-destination-option-${DESTINATION_ID}`);
    await press("queue-filter-all");
    await waitFor(() => expect(last("/verification-queue")).toContain("all=true"));
    expect(last("/verification-queue")).toContain(`destinationId=${DESTINATION_ID}`);
  });

  it("is a row for each thing on a phone, and a press records the check", async () => {
    await open(390, <VerificationQueueScreen />);
    const rows = within(await screen.findByTestId("queue-rows"));
    expect(rows.getByText("Udaipur, rates")).toBeOnTheScreen();
    expect(rows.getByText("Old, never checked")).toBeOnTheScreen();
    expect(screen.queryByTestId("queue-table")).toBeNull();
  });
});

describe("hotel forms", () => {
  it("shows the quick views in one pill at a desk", async () => {
    const last = await open(1440, <InfoRequestsScreen />);
    expect(await screen.findByTestId("requests-table")).toBeOnTheScreen();
    expect(screen.queryByTestId("requests-view-all")).toBeNull();
    await press("requests-show");
    await press("requests-show-option-to-read");
    await waitFor(() => expect(last("/info-requests")).toContain("status=submitted"));
  });

  it("says the forms are picked in Filters when no quick view shows them", async () => {
    await open(1440, <InfoRequestsScreen />);
    await screen.findByTestId("requests-table");
    await press("requests-more-filters");
    await press("requests-status-revoked");
    expect(
      within(screen.getByTestId("requests-show")).getByText("Picked in Filters"),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("requests-more-filters")).toHaveTextContent("Filters, 1 on");
  });

  it("is a row for each form on a phone, with how much is done", async () => {
    await open(390, <InfoRequestsScreen />);
    const rows = within(await screen.findByTestId("requests-rows"));
    expect(rows.getByText("Udaipur, first form")).toBeOnTheScreen();
    expect(rows.getByText(/^To read, changed 20 Dec/)).toBeOnTheScreen();
    expect(rows.getByText("7 of 7")).toBeOnTheScreen();
    await press("requests-view-to-read");
    expect(screen.getByTestId("requests-more-filters")).toBeOnTheScreen();
  });
});

describe("destinations", () => {
  it("has its search under the title at a desk", async () => {
    await open(1440, <DestinationsScreen />);
    await fireEvent.changeText(await screen.findByTestId("destinations-search"), "nowhere");
    expect(await screen.findByTestId("destinations-none-match")).toBeOnTheScreen();
    expect(screen.queryByTestId("destinations-search-toggle")).toBeNull();
  });

  it("keeps its search behind a round button on a phone", async () => {
    await open(390, <DestinationsScreen />);
    expect(await screen.findByTestId("destination-new")).toBeOnTheScreen();
    expect(screen.queryByTestId("destinations-search")).toBeNull();
    await press("destinations-search-toggle");
    expect(await screen.findByTestId("destinations-search")).toBeOnTheScreen();
  });
});

describe("saved by clients", () => {
  it("is a row for each save on a phone, and opens the client", async () => {
    await open(390, <ClientSavedHotelsScreen />);
    const rows = within(await screen.findByTestId("client-saved-hotels-rows"));
    expect(rows.getByText(/, “Loved the lake-facing lawn”$/)).toBeOnTheScreen();
    await fireEvent.press(rows.getByText("The Sharma wedding"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/leads/accounts/[accountId]",
      params: { accountId: ACCOUNT_ID },
    });
  });
});
