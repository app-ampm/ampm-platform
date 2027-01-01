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
  hotelsToCheck,
  queueDueLabel,
  queueFigures,
  queueNote,
  verifierName,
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

  it("says under the title how many hotels have old rates", () => {
    const counts = (staleRates: number) => ({
      isAll: false,
      counts: { staleRates, maxAgeDays: 90 },
    });
    expect(queueNote({ isAll: false, counts: undefined })).toBeUndefined();
    expect(queueNote(counts(0))).toBe("Every hotel’s rates were checked in the last 90 days");
    expect(queueNote(counts(1))).toBe("1 hotel was checked more than 90 days ago");
    expect(queueNote(counts(27))).toBe("27 hotels were checked more than 90 days ago");
  });

  it("counts what is old and what soon will be, with a + for what is still to load", () => {
    const figures = (items: VerificationQueueItem[], hasMore: boolean) =>
      queueFigures({ items, hasMore, dueSoonDays: 30 }).map(
        ({ value, note }) => `${value} ${note}`,
      );
    const soon = queueItem({ status: "verified", hotelId: DUE_ID });
    expect(figures([queueItem()], false)).toEqual([
      "1 Old",
      "0 Old within 30 days",
      "1 Hotel to ring",
    ]);
    expect(figures([queueItem()], true)[0]).toBe("1+ Old");
    // The oldest come first, so once one that is only due shows, every old one is counted.
    expect(figures([queueItem(), soon], true)).toEqual([
      "1 Old",
      "1+ Old within 30 days",
      "2+ Hotels to ring",
    ]);
  });

  it("makes one row of a hotel, by its oldest check, and one of each check with Show all", () => {
    const now = new Date("2026-12-31T10:00:00.000Z");
    const items = [
      queueItem({ fieldGroup: "rates", verifiedAt: "2026-06-14T09:00:00.000Z" }),
      queueItem({ id: DUE_ID, fieldGroup: "media", verifiedAt: "2026-07-02T09:00:00.000Z" }),
      queueItem({
        id: "018f0000-0000-7000-8000-0000000c7003",
        hotelId: "018f0000-0000-7000-8000-0000000c0009",
        fieldGroup: "venues",
        status: "verified",
        verifiedAt: "2026-10-06T09:00:00.000Z",
        nextDueAt: "2027-01-06T09:00:00.000Z",
      }),
    ];
    const [first, second, ...none] = hotelsToCheck(items, { now, isAll: false });
    expect(none).toEqual([]);
    expect(first).toMatchObject({
      what: "Udaipur. Rates and photos",
      waiting: "Rates and photos. Last checked 14 June, AMPM, by phone.",
      age: "200 days old",
      last: "Last: 14 June",
      groups: ["rates", "media"],
    });
    expect(second).toMatchObject({ what: "Udaipur. Venues", age: "Old in 6 days", isGood: false });
    expect(hotelsToCheck(items, { now, isAll: true })).toHaveLength(3);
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
    // One row for the hotel, with both things that wait there.
    expect(screen.getByText("Udaipur. About the hotel and rooms")).toBeOnTheScreen();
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
    // Over the buttons, not at the end of a list that scrolls.
    const list = within(screen.getByTestId("record-verifications-scroll"));
    expect(list.queryByTestId("record-error")).toBeNull();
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

  it("puts the first hotel to check on the ivory card, with the person to ring", async () => {
    const api = queueFetch(["HT"], ROWS);
    const contact = hotelContactViewFixture();
    const fetchImpl: FetchFn = (input, init) =>
      new URL(String(input)).pathname === `/hotels-admin/hotels/${HOTEL_ID}`
        ? Promise.resolve(ok(hotelStaffDetailViewFixture({ contacts: [contact] })))
        : api.fetchImpl(input, init);
    await renderWithApi(<VerificationQueueScreen />, fetchImpl);
    const card = await screen.findByTestId("queue-first");
    expect(within(card).getByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(
      within(card).getByText(/^About the hotel and rooms\. Last checked 2 July/),
    ).toBeOnTheScreen();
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
    expect(within(card).getByText("The Lake Pavilion")).toBeOnTheScreen();
    // Nothing about its rates waits, so what changed is put right on its own page.
    await fireEvent.press(within(card).getByText("Something changed"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]",
      params: { hotelId: HOTEL_ID },
    });
    expect(within(card).queryByLabelText(/^Call/)).toBeNull();
  });

  it("shows no ivory card to a role that records no checks", async () => {
    await renderWithApi(<VerificationQueueScreen />, queueFetch(["PM"], ROWS).fetchImpl);
    await screen.findByTestId("queue-table");
    expect(screen.queryByTestId("queue-first")).toBeNull();
  });

  it("says there is nothing to check again", async () => {
    await renderWithApi(<VerificationQueueScreen />, queueFetch(["HT"], []).fetchImpl);
    expect(await screen.findByTestId("queue-clear")).toHaveTextContent(/within 30 days/);
  });
});
