import type { VerificationQueueItem } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import {
  buildRecordVerifications,
  emptyRecordDraft,
  recordedTitle,
  toggleGroup,
} from "./record-verifications.form";
import {
  DESTINATION_ID,
  HOTEL_ID,
  hotelContactViewFixture,
  hotelStaffDetailViewFixture,
  ok,
  renderWithApi,
  type FetchFn,
} from "./hotels-admin.test-utils";
import {
  checkedByText,
  queueDueLabel,
  queueTitle,
  verifierName,
  waitingAtHotel,
} from "./verification-queue.format";
import { VerificationQueueScreen } from "./verification-queue-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: mockPush,
    replace: jest.fn(),
    setParams: jest.fn(),
    canGoBack: () => true,
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

const STALE_ID = "018f0000-0000-7000-8000-0000000c7001";
const DUE_ID = "018f0000-0000-7000-8000-0000000c7002";

function queueItem(overrides: Partial<VerificationQueueItem> = {}): VerificationQueueItem {
  return {
    id: STALE_ID,
    hotelId: HOTEL_ID,
    hotelName: "The Lake Pavilion",
    destinationId: DESTINATION_ID,
    destinationName: "Udaipur",
    fieldGroup: "profile",
    status: "stale",
    verifiedAt: "2026-07-02T09:00:00.000Z",
    verifiedBy: null,
    verifiedByName: null,
    source: "phone",
    nextDueAt: "2026-09-30T09:00:00.000Z",
    ...overrides,
  };
}

interface Sent {
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
}

/** The queue's API, recording every request it was sent. */
function queueFetch(roles: Parameters<typeof staffMeFixture>[0], items: VerificationQueueItem[]) {
  const sent: Sent[] = [];
  const fetchImpl: FetchFn = (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    sent.push({ method, url: url.pathname + url.search, body });
    const routes: Record<string, () => Response> = {
      "GET /me": () => ok(staffMeFixture(roles)),
      "GET /hotels-admin/verification-queue": () =>
        ok({ items, nextCursor: null, dueSoonDays: 30 }),
      "GET /admin/staff-users": () => ok({ items: [], nextCursor: null }),
      "GET /hotels-admin/destinations": () => ok({ items: [] }),
      [`POST /hotels-admin/hotels/${HOTEL_ID}/verifications/bulk`]: () => ok({ items: [] }),
    };
    const route = routes[`${method} ${url.pathname}`];
    return Promise.resolve(route ? route() : new Response("{}", { status: 404 }));
  };
  return { fetchImpl, sent };
}

const ROWS = [
  queueItem(),
  queueItem({
    id: DUE_ID,
    fieldGroup: "rooms",
    status: "verified",
    nextDueAt: "2027-01-12T09:00:00.000Z",
  }),
];

beforeEach(() => mockPush.mockClear());

describe("the verification queue's helpers (D-235)", () => {
  it("labels a row by its state, and the verifier by name", () => {
    expect(queueDueLabel(queueItem())).toBe("Old");
    expect(queueDueLabel(queueItem({ status: "verified", nextDueAt: null }))).toBe("No end date");
    expect(verifierName({ verifiedByName: "Asha Admin" })).toBe("Asha Admin");
    expect(verifierName({ verifiedByName: null })).toBe("AMPM");
    expect(checkedByText({ verifiedByName: "Asha Admin", source: "phone" })).toBe(
      "Asha Admin, by phone",
    );
    expect(checkedByText({ verifiedByName: null, source: "hotel_form" })).toBe(
      "From the hotel’s form",
    );
  });

  it("titles the page with what there is to check", () => {
    const loaded = { hasMore: false, isAll: false };
    expect(queueTitle({ ...loaded, count: null })).toBe("Things to check");
    expect(queueTitle({ ...loaded, count: 0 })).toBe("Nothing to check");
    expect(queueTitle({ ...loaded, count: 1 })).toBe("1 thing to check");
    expect(queueTitle({ ...loaded, count: 50, hasMore: true })).toBe("50+ things to check");
    expect(queueTitle({ ...loaded, count: 50, isAll: true })).toBe("Every check");
  });

  it("names what waits at one hotel, in the groups' own order", () => {
    const items = [
      queueItem({ id: DUE_ID, fieldGroup: "rates" }),
      queueItem({ fieldGroup: "rooms" }),
      queueItem({ hotelId: "018f0000-0000-7000-8000-0000000c0009", fieldGroup: "media" }),
    ];
    expect(waitingAtHotel(items, HOTEL_ID)).toEqual(["Rooms", "Rates"]);
  });

  it("keeps the groups in order and needs one at least", () => {
    const draft = toggleGroup(toggleGroup(emptyRecordDraft(["rooms"]), "profile"), "rates");
    expect(draft.groups).toEqual(["profile", "rooms", "rates"]);
    expect(toggleGroup(draft, "rooms").groups).toEqual(["profile", "rates"]);
    expect(buildRecordVerifications(emptyRecordDraft([]))).toEqual({
      error: "Choose what you checked",
    });
    expect(buildRecordVerifications({ ...draft, notes: "  " })).toEqual({
      body: { fieldGroups: ["profile", "rooms", "rates"], source: "phone", notes: null },
    });
    expect(recordedTitle(1)).toBe("Marked as checked");
    expect(recordedTitle(3)).toBe("3 things marked as checked");
  });
});

describe("the verification queue (TW-24, D-235)", () => {
  it("lists what is old or soon will be, and shows every check with Show all", async () => {
    const api = queueFetch(["HT"], ROWS);
    await renderWithApi(<VerificationQueueScreen />, api.fetchImpl);
    await screen.findByTestId("queue-table");
    expect(screen.getByText("Old")).toBeOnTheScreen();
    expect(screen.getByText("Until 12 January 2027")).toBeOnTheScreen();
    expect(screen.getByText(/within 30 days/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("queue-filter-all"));
    await waitFor(() =>
      expect(api.sent.some((s) => s.url.includes("verification-queue?all=true"))).toBe(true),
    );
  });

  it("records several groups of a hotel at once from its row", async () => {
    const api = queueFetch(["HT"], ROWS);
    await renderWithApi(<VerificationQueueScreen />, api.fetchImpl);
    await fireEvent.press((await screen.findAllByText("The Lake Pavilion"))[0]!);
    await screen.findByTestId("record-verifications");
    await fireEvent.press(screen.getByTestId("record-group-rooms"));
    await fireEvent.press(screen.getByTestId("record-submit"));
    await waitFor(() => {
      const post = api.sent.find((s) => s.method === "POST");
      expect(post?.body).toEqual({
        fieldGroups: ["profile", "rooms"],
        source: "phone",
        notes: null,
      });
    });
  });

  it("says why nothing was sent when no group is ticked", async () => {
    const api = queueFetch(["HT"], ROWS);
    await renderWithApi(<VerificationQueueScreen />, api.fetchImpl);
    await fireEvent.press((await screen.findAllByText("The Lake Pavilion"))[0]!);
    await fireEvent.press(await screen.findByTestId("record-group-profile"));
    await fireEvent.press(screen.getByTestId("record-submit"));
    expect(await screen.findByTestId("record-error")).toHaveTextContent("Choose what you checked");
    expect(api.sent.some((s) => s.method === "POST")).toBe(false);
  });

  it("opens the hotel for a role that does not record", async () => {
    const api = queueFetch(["PM"], ROWS);
    await renderWithApi(<VerificationQueueScreen />, api.fetchImpl);
    await screen.findByTestId("queue-table");
    await waitFor(() => expect(api.sent.some((s) => s.url === "/me")).toBe(true));
    await fireEvent.press(screen.getAllByText("The Lake Pavilion")[0]!);
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/hotels-admin/[hotelId]",
        params: { hotelId: HOTEL_ID },
      }),
    );
    expect(screen.queryByTestId("record-verifications")).toBeNull();
  });

  it("puts the first hotel to check in the gold card, with the person to ring", async () => {
    const api = queueFetch(["HT"], ROWS);
    const contact = hotelContactViewFixture();
    const fetchImpl: FetchFn = (input, init) =>
      new URL(String(input)).pathname === `/hotels-admin/hotels/${HOTEL_ID}`
        ? Promise.resolve(ok(hotelStaffDetailViewFixture({ contacts: [contact] })))
        : api.fetchImpl(input, init);
    await renderWithApi(<VerificationQueueScreen />, fetchImpl);
    const card = await screen.findByTestId("queue-first");
    expect(within(card).getByText("Call The Lake Pavilion first")).toBeOnTheScreen();
    expect(within(card).getByText(/To check: about the hotel and rooms/)).toBeOnTheScreen();
    expect(await within(card).findByText("Ask Priya Sharma, Events Manager.")).toBeOnTheScreen();
    expect(within(card).getByLabelText("Call Priya Sharma")).toBeOnTheScreen();
    await fireEvent.press(within(card).getByTestId("queue-first-check"));
    expect(await screen.findByTestId("record-verifications")).toBeOnTheScreen();
  });

  it("starts with the hotel when it has no one to ring", async () => {
    const api = queueFetch(["HT"], ROWS);
    const fetchImpl: FetchFn = (input, init) =>
      new URL(String(input)).pathname === `/hotels-admin/hotels/${HOTEL_ID}`
        ? Promise.resolve(ok(hotelStaffDetailViewFixture({ contacts: [] })))
        : api.fetchImpl(input, init);
    await renderWithApi(<VerificationQueueScreen />, fetchImpl);
    const card = await screen.findByTestId("queue-first");
    expect(await within(card).findByText("Start with The Lake Pavilion")).toBeOnTheScreen();
    expect(within(card).queryByLabelText(/^Call/)).toBeNull();
  });

  it("shows no gold card to a role that records no checks", async () => {
    await renderWithApi(<VerificationQueueScreen />, queueFetch(["PM"], ROWS).fetchImpl);
    await screen.findByTestId("queue-table");
    expect(screen.queryByTestId("queue-first")).toBeNull();
  });

  it("says there is nothing to check again", async () => {
    await renderWithApi(<VerificationQueueScreen />, queueFetch(["HT"], []).fetchImpl);
    expect(await screen.findByTestId("queue-clear")).toHaveTextContent(/within 30 days/);
  });
});
