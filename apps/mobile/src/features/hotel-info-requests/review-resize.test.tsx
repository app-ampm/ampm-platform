import type { HotelInfoRequestStatus, HotelMergePreview } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { openAt, resizeTo } from "../../test/sized-window";
import type * as SizedWindow from "../../test/sized-window";
import {
  destinationListItemFixture,
  ISSUED_URL,
  linkIssuedFixture,
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  requestSubmissionFixture,
  routedFetch,
  staffMeFixture,
  type FetchFn,
} from "./info-requests.test-utils";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import {
  mergeItemFixture,
  mergePreviewFixture,
  mergeSummaryFixture,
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
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

/*
 * The review page in a window that changes its size (a tablet turned on its side): the page's parts stand elsewhere,
 * and nothing that was typed, opened or under way is lost. Synthetic data only.
 */

const REQUEST = `/hotels-admin/info-requests/${REQUEST_ID}`;
const REASON = "They agreed on the telephone";
/** A live hotel that has not agreed to show its photos, so saving asks for a reason. */
const NEEDS_REASON = mergePreviewFixture({ photoPermission: "no", hotelStatus: "active" });

interface Setup {
  readonly status?: HotelInfoRequestStatus;
  readonly preview?: HotelMergePreview;
}

/** Opens the page at a desk; what it writes to the review draft is recorded in `saved`. `merging` answers the merge. */
async function openReview(
  { status = "in_review", preview = NEEDS_REASON }: Setup,
  merging?: Promise<Response>,
): Promise<unknown[]> {
  const saved: unknown[] = [];
  const contributorId = requestSubmissionFixture().contributors[0]?.id;
  let tokenGeneration = 1;
  const answers = routedFetch({
    "/me": () => ok(staffMeFixture(["HT"])),
    [REQUEST]: () => ok(requestFullFixture({ status, tokenGeneration })),
    [`${REQUEST}/submission`]: () => ok(requestSubmissionFixture()),
    [`${REQUEST}/merge-preview`]: () => ok(preview),
    [`${REQUEST}/review-draft`]: (init) => {
      const { draft } = JSON.parse(String(init?.body)) as { draft: HotelMergePreview["draft"] };
      saved.push(draft);
      return ok({ ...preview, draft: { ...preview.draft, ...draft } });
    },
    [`${REQUEST}/people/${contributorId}/revoke`]: () => ok(requestFullFixture({ status })),
    [`${REQUEST}/reissue`]: () => {
      tokenGeneration += 1;
      return ok(linkIssuedFixture({ request: requestFullFixture({ status, tokenGeneration }) }));
    },
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
  });
  const fetchFn: FetchFn = (input, init) =>
    merging && String(input).endsWith(`${REQUEST}/merge`) ? merging : answers(input, init);
  await renderWithApi(<RequestReviewScreen requestId={REQUEST_ID} />, fetchFn);
  return saved;
}

describe("RequestReviewScreen in a window that changes its size", () => {
  beforeEach(() => openAt(1440));

  it("keeps the reason somebody is typing, and saves it once they leave it", async () => {
    const saved = await openReview({});
    await fireEvent.changeText(await screen.findByTestId("merge-override"), REASON);
    for (const width of [768, 390, 1440, 768]) {
      await resizeTo(width);
      expect(screen.getByTestId("merge-override")).toHaveDisplayValue(REASON);
    }
    expect(saved).toEqual([]);
    await fireEvent(screen.getByTestId("merge-override"), "blur");
    await waitFor(() =>
      expect(saved).toEqual([expect.objectContaining({ overrideReason: REASON })]),
    );
    expect(screen.getByTestId("merge-override")).toHaveDisplayValue(REASON);
  });

  it("keeps a new hotel's web address and the place being added", async () => {
    await openReview({ preview: mergePreviewFixture({ hotelId: null, hotelStatus: null }) });
    await fireEvent.changeText(await screen.findByTestId("merge-slug"), "salt-house");
    await fireEvent.press(await screen.findByTestId("merge-add-place"));
    await fireEvent.changeText(screen.getByTestId("merge-new-place-name"), "Kutch");
    await resizeTo(768);
    expect(screen.getByTestId("merge-slug")).toHaveDisplayValue("salt-house");
    expect(screen.getByTestId("merge-new-place-name")).toHaveDisplayValue("Kutch");
  });

  it("keeps the sheet that asks for changes open, with its words", async () => {
    await openReview({ status: "submitted" });
    await fireEvent.press(await screen.findByTestId("review-request-changes"));
    await fireEvent.changeText(await screen.findByTestId("request-changes-note"), "Add the lawn");
    await resizeTo(768);
    expect(screen.getByTestId("request-changes-note")).toHaveDisplayValue("Add the lawn");
  });

  it("keeps the value being written for a line of the review", async () => {
    const item = mergeItemFixture({ options: ["take", "keep", "edit"] });
    await openReview({ preview: mergePreviewFixture({ items: [item] }) });
    const row = await screen.findByTestId(`merge-item-${item.key}`);
    await fireEvent.press(within(row).getByRole("tab", { name: "Edit" }));
    await fireEvent.changeText(await screen.findByTestId("merge-edit-value"), "Udaipur, Rajasthan");
    await resizeTo(768);
    expect(screen.getByTestId("merge-edit-value")).toHaveDisplayValue("Udaipur, Rajasthan");
  });

  it("keeps a new link in sight, since it shows only once", async () => {
    await openReview({ status: "submitted" });
    await fireEvent.press(await screen.findByTestId("review-remove-contributor"));
    await fireEvent.press(await screen.findByRole("button", { name: "Remove them" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Make a new link" }));
    await fireEvent.press(await screen.findByTestId("reissue-submit"));
    expect(await screen.findByText(ISSUED_URL)).toBeOnTheScreen();
    await resizeTo(768);
    expect(screen.getByText(ISSUED_URL)).toBeOnTheScreen();
  });

  it("still says what was saved when the size changes while it is being saved", async () => {
    let answer: (response: Response) => void = () => undefined;
    const merging = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    const canMerge = mergePreviewFixture({ blockers: [], canMerge: true });
    await openReview({ preview: canMerge }, merging);
    await fireEvent.press(await screen.findByTestId("merge-apply"));
    const sheet = await screen.findByTestId("merge-apply-confirm");
    await fireEvent.press(within(sheet).getByRole("button", { name: MERGE_REVIEW_COPY.apply }));
    await resizeTo(768);
    answer(ok(mergeSummaryFixture()));
    expect(await screen.findByTestId("merge-result")).toBeOnTheScreen();
  });
});
