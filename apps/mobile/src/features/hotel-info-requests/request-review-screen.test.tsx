import type { HotelInfoRequestDetail, HotelInfoRequestSubmissionView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { RequestReviewScreen } from "./request-review-screen";
import {
  failure,
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  requestSubmissionFixture,
  requestSummaryFixture,
  routedFetch,
  staffMeFixture,
  type FetchFn,
} from "./info-requests.test-utils";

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

type Roles = ReturnType<typeof staffMeFixture>["roles"];

const REQUEST = `/hotels-admin/info-requests/${REQUEST_ID}`;

interface Seen {
  claimed?: boolean;
  changes?: unknown;
  rejected?: unknown;
}

interface Setup {
  readonly roles?: Roles;
  readonly detail?: HotelInfoRequestDetail;
  readonly submission?: HotelInfoRequestSubmissionView;
}

/** `/me`, the request (submitted in full by default), its submission, and the moves the review fires. */
function reviewFetch(seen: Seen, setup: Setup = {}): FetchFn {
  const detail = setup.detail ?? requestFullFixture({ status: "submitted" });
  return routedFetch({
    "/me": () => ok(staffMeFixture(setup.roles ?? ["HT"])),
    [REQUEST]: () => ok(detail),
    [`${REQUEST}/submission`]: () => ok(setup.submission ?? requestSubmissionFixture()),
    [`${REQUEST}/claim`]: () => {
      seen.claimed = true;
      return ok(requestFullFixture({ status: "in_review" }));
    },
    [`${REQUEST}/request-changes`]: (init) => {
      seen.changes = JSON.parse(String(init?.body));
      return ok(requestFullFixture({ status: "changes_requested" }));
    },
    [`${REQUEST}/reject`]: (init) => {
      seen.rejected = JSON.parse(String(init?.body));
      return ok(requestFullFixture({ status: "rejected" }));
    },
  });
}

async function renderReview(seen: Seen, setup: Setup = {}): Promise<void> {
  await renderWithApi(<RequestReviewScreen requestId={REQUEST_ID} />, reviewFetch(seen, setup));
}

describe("RequestReviewScreen (TW-100)", () => {
  it("shows the Hotel team the submission: what to check, the people and the sections", async () => {
    await renderReview({});
    expect(await screen.findByTestId("review-mobile-checked")).toBeOnTheScreen();
    expect(screen.getByTestId("review-photo-permission")).toHaveTextContent(
      "We may show their photos",
    );
    expect(screen.getByText("Asha Rao")).toBeOnTheScreen();
    expect(screen.getByText("General Manager")).toBeOnTheScreen();
    expect(screen.getByTestId("review-submission")).toBeOnTheScreen();
  });

  it("says who asked for their details to be removed, beside their name", async () => {
    const [person] = requestSubmissionFixture().contributors;
    if (!person) throw new Error("The fixture has no contributor");
    const asked = { ...person, removalRequestedAt: "2026-12-02T09:00:00.000Z" };
    await renderReview({}, { submission: requestSubmissionFixture({ contributors: [asked] }) });
    const row = await screen.findByTestId("review-contributor");
    expect(within(row).getByText("Asked to be removed")).toBeOnTheScreen();
  });

  it("offers a submitted request Claim, Request changes and Reject, not Release or Reopen", async () => {
    await renderReview({});
    const waiting = await screen.findByTestId("review-waiting");
    expect(within(waiting).getByText("The Lakeside Palace sent its form back")).toBeOnTheScreen();
    expect(within(waiting).getByTestId("review-claim")).toBeOnTheScreen();
    expect(screen.getByTestId("review-request-changes")).toBeOnTheScreen();
    expect(screen.getByTestId("review-reject")).toBeOnTheScreen();
    expect(screen.queryByTestId("review-release")).toBeNull();
    expect(screen.queryByTestId("review-reopen")).toBeNull();
  });

  it("claims a submitted request for review", async () => {
    const seen: Seen = {};
    await renderReview(seen);
    await fireEvent.press(await screen.findByTestId("review-claim"));
    await waitFor(() => expect(seen.claimed).toBe(true));
  });

  it("asks for a note before it sends the hotel changes, then sends it", async () => {
    const seen: Seen = {};
    await renderReview(seen);
    await fireEvent.press(await screen.findByTestId("review-request-changes"));
    await fireEvent.press(await screen.findByTestId("request-changes-confirm"));
    expect(seen.changes).toBeUndefined();
    await fireEvent.changeText(
      screen.getByTestId("request-changes-note"),
      "Please add your spa opening hours.",
    );
    await fireEvent.press(screen.getByTestId("request-changes-confirm"));
    await waitFor(() =>
      expect(seen.changes).toEqual({ note: "Please add your spa opening hours." }),
    );
  });

  it("shows a Sales Manager the request only, never the submission or the moves", async () => {
    await renderReview(
      {},
      { roles: ["SM"], detail: requestSummaryFixture({ status: "submitted" }) },
    );
    expect(await screen.findByTestId("review-summary-only")).toBeOnTheScreen();
    expect(screen.queryByTestId("review-submission")).toBeNull();
    expect(screen.queryByTestId("review-actions")).toBeNull();
  });

  it("offers a changes-requested request no moves, but still lets a contributor be removed", async () => {
    await renderReview({}, { detail: requestFullFixture({ status: "changes_requested" }) });
    expect(await screen.findByTestId("review-remove-contributor")).toBeOnTheScreen();
    expect(screen.queryByTestId("review-actions")).toBeNull();
    expect(screen.queryByTestId("review-claim")).toBeNull();
  });

  it("offers a merged request Reopen", async () => {
    await renderReview({}, { detail: requestFullFixture({ status: "merged" }) });
    expect(await screen.findByTestId("review-reopen")).toBeOnTheScreen();
    expect(screen.queryByTestId("review-claim")).toBeNull();
  });

  it("shows the error state when the request fails to load", async () => {
    const fetch = routedFetch({
      "/me": () => ok(staffMeFixture(["HT"])),
      [REQUEST]: () => failure("internal", 500),
    });
    await renderWithApi(<RequestReviewScreen requestId={REQUEST_ID} />, fetch);
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });
});
