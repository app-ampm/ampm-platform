import type { MeResponse, VerificationQueueItem } from "@ampm/core";

import type * as SizedWindow from "../../test/sized-window";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { openAt, resizeTo } from "../../test/sized-window";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import {
  DESTINATION_ID,
  destinationListItemFixture,
  failure,
  HOTEL_ID,
  hotelStaffViewFixture,
  ok,
  renderWithApi,
  type FetchFn,
} from "./hotels-admin.test-utils";
import { HotelsListScreen } from "./hotels-list-screen";

/* The hotels in the team's new look (D-362): one row of tools at a desk, the oldest rates first on a phone. */

const mockPush = jest.fn();
const mockSetParams = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    navigate: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    setParams: mockSetParams,
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const DRAFT_ID = "018f0000-0000-7000-8000-0000000c0003";
const HOTELS = [
  hotelStaffViewFixture({ publicShowcase: true }),
  hotelStaffViewFixture({
    id: DRAFT_ID,
    name: "The Desert Fort",
    status: "draft",
    totalRooms: null,
  }),
];

const queued = (
  hotelId: string,
  hotelName: string,
  more: Partial<VerificationQueueItem> = {},
): VerificationQueueItem => ({
  id: hotelId.replace("0c0", "0c7"),
  hotelId,
  hotelName,
  destinationId: DESTINATION_ID,
  destinationName: "Udaipur",
  fieldGroup: "rates",
  status: "stale",
  verifiedAt: "2026-06-14T09:00:00.000Z",
  verifiedBy: null,
  verifiedByName: null,
  source: "phone",
  nextDueAt: "2026-09-30T09:00:00.000Z",
  ...more,
});
const OLD = [
  queued(HOTEL_ID, "The Lakeside Palace"),
  queued(DRAFT_ID, "The Desert Fort", { status: "verified" }),
];

interface Api {
  readonly fetch: FetchFn;
  readonly asked: URL[];
}

/** The hotels' API for one person, noting what it is asked. */
function hotelsApi(me: MeResponse, queue: () => Response = () => page(OLD)): Api {
  const asked: URL[] = [];
  const answers: Readonly<Record<string, () => Response>> = {
    "/hotels-admin/hotels": () => page(HOTELS),
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    "/hotels-admin/verification-queue": queue,
    "/hotels-admin/info-requests": () => page([]),
    "/me": () => ok(me),
  };
  const fetch: FetchFn = (input) => {
    const url = new URL(String(input));
    asked.push(url);
    const path = Object.keys(answers).find((key) => url.pathname.endsWith(key));
    return Promise.resolve(path ? answers[path]!() : failure("not_found", 404));
  };
  return { fetch, asked };
}

const page = (items: readonly unknown[]): Response =>
  ok({ items, nextCursor: null, ...(items === OLD ? { dueSoonDays: 30 } : {}) });

async function open(width: number, me = staffMeFixture(["HT"]), queue?: () => Response) {
  openAt(width);
  const api = hotelsApi(me, queue);
  await renderWithApi(
    <InNewLook me={me} window={width < 768 ? "phone" : "desktop"}>
      <HotelsListScreen />
    </InNewLook>,
    api.fetch,
  );
  return api;
}

const lastList = ({ asked }: Api): string =>
  asked.filter(({ pathname }) => pathname.endsWith("/hotels-admin/hotels")).at(-1)?.search ?? "";

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => {
  mockPush.mockClear();
  mockSetParams.mockClear();
});

describe("at a desk", () => {
  it("is a table with plain words for where each stands, and opens a hotel", async () => {
    await open(1440);
    const table = within(await screen.findByTestId("hotels-table"));
    for (const words of ["Shown", "Not shown", "Active", "Draft"]) {
      expect(table.getByText(words)).toBeOnTheScreen();
    }
    expect(screen.queryByTestId("hotels-freshness")).toBeNull();
    await fireEvent.press(table.getByLabelText(/^The Desert Fort, draft/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]/details",
      params: { hotelId: DRAFT_ID },
    });
  });

  it("is narrowed by place and status, and lets go of both at once", async () => {
    const api = await open(1440);
    await press("hotels-filter-destination");
    await press(`hotels-filter-destination-option-${DESTINATION_ID}`);
    await press("hotels-filter-status");
    await press("hotels-filter-status-option-draft");
    await waitFor(() => expect(lastList(api)).toContain("status=draft"));
    expect(lastList(api)).toContain(`destinationId=${DESTINATION_ID}`);
    await press("hotels-filter-clear");
    await waitFor(() => expect(screen.queryByTestId("hotels-filter-clear")).toBeNull());
  });

  it("keeps how well they are kept in the address, as Home's link does", async () => {
    await open(1440);
    await press("hotels-filter-checks");
    expect(
      await screen.findByText(/Active hotels with a rate card past the age/),
    ).toBeOnTheScreen();
    await press("hotels-filter-checks-option-stale");
    expect(mockSetParams).toHaveBeenCalledWith({ freshness: "stale" });
  });

  it("asks nothing about the oldest rates, which the menu's own page has", async () => {
    const { asked } = await open(1440);
    await screen.findByTestId("hotels-table");
    expect(asked.some(({ pathname }) => pathname.endsWith("/verification-queue"))).toBe(false);
  });

  it("offers Add hotel and Import to who may add hotels, and to no reader of them", async () => {
    await open(1440);
    expect(await screen.findByTestId("hotel-new")).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-import-link")).toBeOnTheScreen();
    await open(1440, staffMeFixture(["SM"]));
    expect(await screen.findByTestId("hotels-table")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-new")).toBeNull();
    expect(screen.queryByTestId("hotel-import-link")).toBeNull();
  });

  it("has only what there is to do under More: the menu lists the pages", async () => {
    await open(1440);
    await press("hotels-more");
    for (const task of ["hotel-invite", "hotel-request-updates", "hotel-demo-link"]) {
      expect(await screen.findByTestId(task)).toBeOnTheScreen();
    }
    expect(screen.queryByTestId("hotel-destinations-link")).toBeNull();
    // Its own button in the header, not a second one here.
    expect(screen.getAllByTestId("hotel-import-link")).toHaveLength(1);
  });
});

describe("on a phone", () => {
  it("puts those whose rates turned old first, then every hotel", async () => {
    await open(390);
    const first = within(await screen.findByTestId("hotels-old-rates"));
    expect(first.getByText("Rates from 14 June 2026")).toBeOnTheScreen();
    // Its rates are still good for a while.
    expect(first.queryByText("The Desert Fort")).toBeNull();
    const all = within(screen.getByTestId("hotels-rows"));
    expect(all.getByLabelText("The Lakeside Palace, active, on the website")).toBeOnTheScreen();
    expect(all.getByText("Draft, never checked")).toBeOnTheScreen();
    await press("hotels-old-rates-open");
    expect(mockPush).toHaveBeenCalledWith("/hotels-admin/verifications");
  });

  it("is one list while it is narrowed", async () => {
    await open(390);
    await screen.findByTestId("hotels-old-rates");
    await press("hotels-filter-status");
    await press("hotels-filter-status-option-draft");
    await waitFor(() => expect(screen.queryByTestId("hotels-old-rates")).toBeNull());
    expect(await screen.findByTestId("hotels-rows")).toBeOnTheScreen();
  });

  it("still lists the hotels when the oldest rates cannot be read", async () => {
    await open(390, undefined, () => failure("internal", 500));
    expect(await screen.findByTestId("hotels-rows")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotels-old-rates")).toBeNull();
  });

  it("has the spreadsheet under More, where a desk has a button", async () => {
    await open(390);
    await press("hotels-more");
    await press("hotel-import-link");
    expect(mockPush).toHaveBeenCalledWith("/hotels-admin/import");
  });

  it("keeps the search when the window grows", async () => {
    const api = await open(390);
    await press("hotels-search-toggle");
    await fireEvent.changeText(await screen.findByTestId("hotels-search"), "lake");
    await waitFor(() => expect(lastList(api)).toContain("q=lake"));
    await resizeTo(1440);
    expect(await screen.findByTestId("hotels-search")).toHaveProp("value", "lake");
  });
});
