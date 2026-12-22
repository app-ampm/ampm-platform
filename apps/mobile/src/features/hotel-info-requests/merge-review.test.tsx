import type { HotelMergePreview } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { mediaAssetFixture } from "../hotels-admin/hotels-admin.test-utils";
import {
  destinationListItemFixture,
  failure,
  hotelStaffDetailViewFixture,
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  requestSubmissionFixture,
  routedFetch,
  staffMeFixture,
} from "./info-requests.test-utils";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import {
  mergeContactFixture,
  mergeItemFixture,
  mergePreviewFixture,
  mergeSummaryFixture,
  MERGE_HASH,
  MERGE_HOTEL_ID,
  MERGE_OURS,
  MERGE_ROWS,
  mergePhotoFixture,
  mergeRoomFixture,
  mergeVenueFixture,
} from "./merge-review.test-utils";
import { RequestReviewScreen } from "./request-review-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
    replace: jest.fn(),
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

/*
 * The merge review on TW-100 (D-198; plan §4.6): each decision saved at once over the review's version,
 * the bulk take for simple fields only, Apply behind its ConfirmSheet, the result with a new hotel's
 * activation checklist, a contact's call recorded, and a colleague's save in between reloading the review.
 * Synthetic data only.
 */

const REQUEST = `/hotels-admin/info-requests/${REQUEST_ID}`;
const DECIDED = mergePreviewFixture({
  items: [
    mergeItemFixture({ resolved: "take", decision: { decision: "take", valueHash: MERGE_HASH } }),
  ],
  draft: { decisions: { "field:city": { decision: "take", valueHash: MERGE_HASH } }, verify: [] },
  blockers: [],
  canMerge: true,
  reviewVersion: 4,
});

interface Sent {
  readonly path: string;
  readonly method: string;
  readonly body: unknown;
}

/** Renders the screen on a request in review, recording every write; `routes` adds or replaces any. */
async function renderReview(
  preview: HotelMergePreview,
  sent: Sent[],
  routes: Record<string, (init?: RequestInit) => Response> = {},
) {
  const record = (path: string, init?: RequestInit): void => {
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    sent.push({ path, method: init?.method ?? "GET", body });
  };
  await renderWithApi(
    <RequestReviewScreen requestId={REQUEST_ID} />,
    routedFetch({
      "/me": () => ok(staffMeFixture(["HT"])),
      [REQUEST]: () => ok(requestFullFixture({ status: "in_review" })),
      [`${REQUEST}/submission`]: () => ok(requestSubmissionFixture()),
      [`${REQUEST}/merge-preview`]: () => ok(preview),
      [`${REQUEST}/review-draft`]: (init) => {
        record("review-draft", init);
        return ok(DECIDED);
      },
      "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
      ...routes,
    }),
  );
}

describe("MergeReview (TW-100)", () => {
  it("shows each item in four columns and saves a decision over the review's version", async () => {
    const sent: Sent[] = [];
    await renderReview(mergePreviewFixture(), sent);
    const row = await screen.findByTestId("merge-item-field:city");
    for (const heading of Object.values(MERGE_REVIEW_COPY.columns)) {
      expect(within(row).getByText(heading)).toBeOnTheScreen();
    }
    expect(within(row).getByText("Udaipur City")).toBeOnTheScreen();
    expect(within(row).getByText(MERGE_REVIEW_COPY.undecided)).toBeOnTheScreen();
    expect(screen.getByTestId("merge-apply")).toBeDisabled();
    await fireEvent.press(within(row).getByRole("tab", { name: "Use the hotel's" }));
    await waitFor(() =>
      expect(sent).toEqual([
        {
          path: "review-draft",
          method: "PUT",
          body: {
            baseVersion: 3,
            draft: {
              decisions: { "field:city": { decision: "take", valueHash: MERGE_HASH } },
              verify: [],
              ours: { "field:city": MERGE_OURS },
            },
          },
        },
      ]),
    );
    await waitFor(() => expect(screen.getByTestId("merge-apply")).toBeEnabled());
  });

  it("bulk-takes the simple fields only, never an identity field", async () => {
    const sent: Sent[] = [];
    const items = [
      mergeItemFixture(),
      mergeItemFixture({ key: "field:name", field: "name", isIdentity: true }),
    ];
    await renderReview(mergePreviewFixture({ items }), sent);
    await fireEvent.press(await screen.findByRole("button", { name: MERGE_REVIEW_COPY.bulk(1) }));
    await waitFor(() => expect(sent).toHaveLength(1));
    const body = sent[0]?.body;
    expect(body).toMatchObject({ draft: { decisions: { "field:city": { decision: "take" } } } });
    expect(JSON.stringify(body)).not.toContain('"field:name":{');
    expect(body).toMatchObject({ draft: { ours: { "field:name": MERGE_OURS } } });
  });

  it("applies behind a ConfirmSheet that warns of a live hotel, then shows what the merge did", async () => {
    const sent: Sent[] = [];
    await renderReview(DECIDED, sent, {
      [`${REQUEST}/merge`]: (init) => {
        const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
        sent.push({ path: "merge", method: init?.method ?? "GET", body });
        return ok(mergeSummaryFixture());
      },
    });
    await fireEvent.press(await screen.findByTestId("merge-apply"));
    const sheet = await screen.findByTestId("merge-apply-confirm");
    expect(within(sheet).getByText(MERGE_REVIEW_COPY.applyActive)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("merge-apply-confirm-confirm"));
    const result = await screen.findByTestId("merge-result");
    expect(within(result).getByText(MERGE_REVIEW_COPY.result.existingHotel)).toBeOnTheScreen();
    expect(within(result).getByText("1 field, 1 contact, 1 document")).toBeOnTheScreen();
    expect(sent).toEqual([
      { path: "merge", method: "POST", body: { planHash: DECIDED.planHash, seen: DECIDED.seen } },
    ]);
    expect(screen.queryByTestId("merge-review")).toBeNull();
  });

  it("lists a new draft hotel's activation checklist after its merge", async () => {
    const preview = {
      ...DECIDED,
      hotelId: null,
      hotelStatus: null,
      seen: { hotel: null, contacts: [], rooms: [], venues: [] },
    };
    await renderReview(preview, [], {
      [`${REQUEST}/merge`]: () => ok(mergeSummaryFixture({ isNewHotel: true })),
      [`/hotels-admin/hotels/${MERGE_HOTEL_ID}`]: () =>
        ok(hotelStaffDetailViewFixture({ id: MERGE_HOTEL_ID, descriptionClient: null })),
      "/media": () =>
        ok({ items: [mediaAssetFixture({ visibility: "internal" })], nextCursor: null }),
    });
    expect(await screen.findByTestId("merge-new-hotel")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("merge-apply"));
    expect(await screen.findByText(MERGE_REVIEW_COPY.applyNew)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("merge-apply-confirm-confirm"));
    const checklist = await screen.findByTestId("merge-checklist");
    expect(within(checklist).getByText(MERGE_REVIEW_COPY.checklist.description)).toBeOnTheScreen();
    const description = within(checklist).getByTestId("merge-checklist-description");
    expect(within(description).getByLabelText("To do")).toBeOnTheScreen();
  });

  it("records the call a contact's changed channel needs, on the row and the value shown", async () => {
    const sent: Sent[] = [];
    const contact = mergeContactFixture({
      resolved: "take",
      options: ["take", "keep"],
      needsConfirmation: true,
    });
    await renderReview(mergePreviewFixture({ items: [contact] }), sent, {
      [`${REQUEST}/contacts/0/confirm-channel`]: (init) => {
        const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
        sent.push({ path: "confirm", method: init?.method ?? "GET", body });
        return ok(mergePreviewFixture({ items: [{ ...contact, isConfirmed: true }] }));
      },
    });
    await fireEvent.press(await screen.findByTestId("merge-confirm-contact:0"));
    await fireEvent.press(await screen.findByTestId("merge-confirm-confirm"));
    await waitFor(() =>
      expect(sent).toEqual([
        {
          path: "confirm",
          method: "POST",
          body: { valueHash: MERGE_HASH, method: "called_switchboard", note: null },
        },
      ]),
    );
    expect(await screen.findByText(MERGE_REVIEW_COPY.confirmed)).toBeOnTheScreen();
  });

  it("reloads the review and says so when a colleague saved it first", async () => {
    let reads = 0;
    await renderReview(mergePreviewFixture(), [], {
      [`${REQUEST}/merge-preview`]: () => {
        reads += 1;
        return ok(mergePreviewFixture());
      },
      [`${REQUEST}/review-draft`]: () => failure("conflict", 409),
    });
    const row = await screen.findByTestId("merge-item-field:city");
    await fireEvent.press(within(row).getByRole("tab", { name: "Keep" }));
    expect(await screen.findByText(MERGE_REVIEW_COPY.draftMoved)).toBeOnTheScreen();
    await waitFor(() => expect(reads).toBe(2));
  });

  it("sends back what it showed when the hotel changed under it, and marks what to choose again", async () => {
    const sent: Sent[] = [];
    const moved = mergeItemFixture({ current: "Udaipur Old City", isMoved: true });
    const stale = {
      error: { code: "conflict", message: "Stale", details: [{ path: "hotel", message: "Moved" }] },
    };
    await renderReview(DECIDED, sent, {
      [`${REQUEST}/merge`]: () => new Response(JSON.stringify(stale), { status: 409 }),
      [`${REQUEST}/review-draft`]: (init) => {
        const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
        sent.push({ path: "review-draft", method: init?.method ?? "GET", body });
        return ok(mergePreviewFixture({ items: [moved], draft: DECIDED.draft, reviewVersion: 5 }));
      },
    });
    await fireEvent.press(await screen.findByTestId("merge-apply"));
    await fireEvent.press(await screen.findByTestId("merge-apply-confirm-confirm"));
    expect(await screen.findByText(MERGE_REVIEW_COPY.hotelMoved)).toBeOnTheScreen();
    const row = await screen.findByTestId("merge-item-field:city");
    expect(await within(row).findByText(MERGE_REVIEW_COPY.moved)).toBeOnTheScreen();
    expect(within(row).getByText(MERGE_REVIEW_COPY.undecided)).toBeOnTheScreen();
    expect(screen.getByTestId("merge-apply")).toBeDisabled();
    expect(sent).toEqual([
      {
        path: "review-draft",
        method: "PUT",
        body: { baseVersion: 4, draft: { ...DECIDED.draft, ours: { "field:city": MERGE_OURS } } },
      },
    ]);
  });

  it("chooses a new venue's type, shows a photo to clients, and picks the row a take updates", async () => {
    const sent: Sent[] = [];
    const similar = mergeRoomFixture({
      key: "room:018f0000-0000-7000-8000-0000000c3402",
      match: { by: "similar", ids: [MERGE_ROWS.rooms[1]?.id ?? ""] },
      options: ["create", "take", "keep"],
      resolved: null,
      suggested: null,
    });
    const preview = mergePreviewFixture({
      items: [mergeVenueFixture(), mergePhotoFixture(), similar],
      rows: MERGE_ROWS,
    });
    const again = (init?: RequestInit): Response => {
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      sent.push({ path: "review-draft", method: init?.method ?? "GET", body });
      return ok(preview);
    };
    await renderReview(preview, sent, { [`${REQUEST}/review-draft`]: again });
    const venueKey = mergeVenueFixture().key;
    expect(
      await screen.findByText(MERGE_REVIEW_COPY.rows.venueTypeSuggested("Lawn")),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`merge-venue-type-${venueKey}`));
    await fireEvent.press(screen.getByTestId(`merge-venue-type-${venueKey}-option-lawn`));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body).toMatchObject({
      draft: { decisions: { [venueKey]: { decision: "create", venueType: "lawn" } } },
    });

    await fireEvent.press(
      screen.getByRole("checkbox", { name: MERGE_REVIEW_COPY.rows.showToClients }),
    );
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.body).toMatchObject({
      draft: {
        decisions: { [mergePhotoFixture().key]: { decision: "adopt", showToClients: true } },
      },
    });

    const row = screen.getByTestId(`merge-item-${similar.key}`);
    await fireEvent.press(within(row).getByRole("tab", { name: "Use the hotel's" }));
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]?.body).toMatchObject({
      draft: { decisions: { [similar.key]: { decision: "take", rowId: MERGE_ROWS.rooms[1]?.id } } },
    });
  });

  it("keeps a photo internal when the hotel did not say Yes to showing it", async () => {
    const photo = mergePhotoFixture({ isShowable: false });
    await renderReview(mergePreviewFixture({ items: [photo], rows: MERGE_ROWS }), []);
    const show = await screen.findByRole("checkbox", {
      name: MERGE_REVIEW_COPY.rows.showToClients,
    });
    expect(show).toBeDisabled();
    expect(screen.getByText(MERGE_REVIEW_COPY.rows.notShowable)).toBeOnTheScreen();
  });
});
