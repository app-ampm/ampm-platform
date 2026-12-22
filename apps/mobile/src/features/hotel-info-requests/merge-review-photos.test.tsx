import type { HotelMergePreview } from "@ampm/core";

import { screen } from "../../test/render";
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
import {
  mergePhotoFixture,
  mergePreviewFixture,
  MERGE_ROWS,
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
 * What TW-100's review shows so staff need not hunt (D-278): each photo's picture beside its decision, and
 * the line a warning is about. Synthetic data only.
 */

const REQUEST = `/hotels-admin/info-requests/${REQUEST_ID}`;

async function renderReview(preview: HotelMergePreview) {
  await renderWithApi(
    <RequestReviewScreen requestId={REQUEST_ID} />,
    routedFetch({
      "/me": () => ok(staffMeFixture(["HT"])),
      [REQUEST]: () => ok(requestFullFixture({ status: "in_review" })),
      [`${REQUEST}/submission`]: () => ok(requestSubmissionFixture()),
      [`${REQUEST}/merge-preview`]: () => ok(preview),
      "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    }),
  );
}

describe("MergeReview's photos and warnings (TW-100)", () => {
  it("shows each photo's picture, and says where to open one that has none", async () => {
    const seen = mergePhotoFixture();
    const plain = mergePhotoFixture({ key: "photo:018f0000-0000-7000-8000-0000000c3502" });
    const preview = mergePreviewFixture({
      items: [seen, plain],
      rows: MERGE_ROWS,
      thumbnails: { [seen.key]: "/media/blob?key=synthetic" },
    });
    await renderReview(preview);
    expect(await screen.findByTestId(`merge-picture-${seen.key}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`merge-picture-${plain.key}`)).toBeNull();
    expect(screen.getByText(MERGE_REVIEW_COPY.rows.noPicture)).toBeOnTheScreen();
  });

  it("names the line each warning is about", async () => {
    const venue = mergeVenueFixture();
    const message = "Seated capacity is above floating capacity: check both";
    const warnings = [{ code: "seated_above_floating", message, itemKey: venue.key }];
    await renderReview(mergePreviewFixture({ items: [venue], rows: MERGE_ROWS, warnings }));
    expect(await screen.findByText(`Sunset Lawn: ${message}`)).toBeOnTheScreen();
  });
});
