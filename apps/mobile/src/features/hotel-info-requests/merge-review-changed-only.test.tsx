import { fireEvent, screen } from "../../test/render";
import {
  destinationListItemFixture,
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  requestSubmissionFixture,
  routedFetch,
  staffMeFixture,
} from "./info-requests.test-utils";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { changedItems } from "./merge-review.model";
import { mergeItemFixture, mergePreviewFixture } from "./merge-review.test-utils";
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
 * "Changed only" on TW-100's review (Slice 14, D-201): on at first, it leaves out the values the hotel
 * gave as the catalogue already has them, which offer no decision; off, it shows them again. Synthetic
 * data only.
 */

const REQUEST = `/hotels-admin/info-requests/${REQUEST_ID}`;
const SAME = mergeItemFixture({
  key: "field:state",
  field: "state",
  current: "Rajasthan",
  incoming: "Rajasthan",
  isSame: true,
  options: [],
});

async function renderReview(items: ReturnType<typeof mergeItemFixture>[]) {
  await renderWithApi(
    <RequestReviewScreen requestId={REQUEST_ID} />,
    routedFetch({
      "/me": () => ok(staffMeFixture(["HT"])),
      [REQUEST]: () => ok(requestFullFixture({ status: "in_review" })),
      [`${REQUEST}/submission`]: () => ok(requestSubmissionFixture()),
      [`${REQUEST}/merge-preview`]: () => ok(mergePreviewFixture({ items })),
      "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    }),
  );
}

describe("changedItems", () => {
  it("keeps every item but those that already match the catalogue", () => {
    const changed = mergeItemFixture();
    expect(changedItems([changed, SAME])).toEqual([changed]);
  });
});

describe("Changed only (TW-100)", () => {
  it("hides the values that match the catalogue at first, and shows them when turned off", async () => {
    await renderReview([mergeItemFixture(), SAME]);
    await screen.findByTestId("merge-item-field:city");
    expect(screen.queryByTestId("merge-item-field:state")).toBeNull();
    const toggle = screen.getByTestId("merge-changed-only");
    expect(screen.getByText(MERGE_REVIEW_COPY.changedOnlyHelp(1))).toBeOnTheScreen();
    await fireEvent.press(toggle);
    expect(await screen.findByTestId("merge-item-field:state")).toBeOnTheScreen();
  });

  it("says nothing needs deciding when every value matches", async () => {
    await renderReview([SAME]);
    expect(await screen.findByText(MERGE_REVIEW_COPY.allSame)).toBeOnTheScreen();
  });

  it("offers no filter when every value differs", async () => {
    await renderReview([mergeItemFixture()]);
    await screen.findByTestId("merge-item-field:city");
    expect(screen.queryByTestId("merge-changed-only")).toBeNull();
  });
});
