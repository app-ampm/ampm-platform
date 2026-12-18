import type { VerificationQueueItem } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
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
  ok,
  renderWithApi,
  type FetchFn,
} from "./hotels-admin.test-utils";
import { queueDueLabel, verifierName } from "./verification-queue.format";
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
    expect(queueDueLabel(queueItem())).toBe("Stale");
    expect(queueDueLabel(queueItem({ status: "verified", nextDueAt: null }))).toBe("No due date");
    expect(verifierName({ verifiedByName: "Asha Admin" })).toBe("Asha Admin");
    expect(verifierName({ verifiedByName: null })).toBe("AMPM");
  });

  it("keeps the groups in order and needs one at least", () => {
    const draft = toggleGroup(toggleGroup(emptyRecordDraft(["rooms"]), "profile"), "rates");
    expect(draft.groups).toEqual(["profile", "rooms", "rates"]);
    expect(toggleGroup(draft, "rooms").groups).toEqual(["profile", "rates"]);
    expect(buildRecordVerifications(emptyRecordDraft([]))).toEqual({
      error: "Choose at least one field group",
    });
    expect(buildRecordVerifications({ ...draft, notes: "  " })).toEqual({
      body: { fieldGroups: ["profile", "rooms", "rates"], source: "phone", notes: null },
    });
    expect(recordedTitle(1)).toBe("1 check recorded");
  });
});

describe("the verification queue (TW-24, D-235)", () => {
  it("lists what is stale or due, and shows every group with Show all", async () => {
    const api = queueFetch(["HT"], ROWS);
    await renderWithApi(<VerificationQueueScreen />, api.fetchImpl);
    await screen.findByTestId("queue-table");
    expect(screen.getByText("Stale")).toBeOnTheScreen();
    expect(screen.getByText("Due 12 Jan 2027")).toBeOnTheScreen();
    expect(screen.getByTestId("queue-note")).toHaveTextContent(/within 30 days/);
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
    expect(await screen.findByTestId("record-error")).toHaveTextContent(
      "Choose at least one field group",
    );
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

  it("says there is nothing to re-check", async () => {
    await renderWithApi(<VerificationQueueScreen />, queueFetch(["HT"], []).fetchImpl);
    expect(await screen.findByTestId("queue-clear")).toHaveTextContent(/within 30 days/);
  });
});
