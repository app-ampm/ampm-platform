import type { HotelInfoRequestDetail, HotelInfoRequestSubmissionView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { pendingFetch } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { RequestReviewScreen } from "./request-review-screen";
import {
  failure,
  ISSUED_URL,
  linkIssuedFixture,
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

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
    replace: mockReplace,
  }),
}));

const DESKTOP = 1280;
let mockWidth = DESKTOP;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 900, scale: 2, fontScale: 1 }),
}));

type Roles = ReturnType<typeof staffMeFixture>["roles"];

const REQUEST = `/hotels-admin/info-requests/${REQUEST_ID}`;

interface Seen {
  claimed?: boolean;
  changes?: unknown;
  rejected?: unknown;
  removed?: boolean;
}

interface Setup {
  readonly roles?: Roles;
  readonly detail?: HotelInfoRequestDetail;
  readonly submission?: HotelInfoRequestSubmissionView;
}

/** `/me`, the request (submitted in full by default), its submission, and the moves the review fires. */
function reviewFetch(seen: Seen, setup: Setup = {}): FetchFn {
  const detail = setup.detail ?? requestFullFixture({ status: "submitted" });
  const contributorId = requestSubmissionFixture().contributors[0]?.id;
  let tokenGeneration = 1;
  return routedFetch({
    "/me": () => ok(staffMeFixture(setup.roles ?? ["HT"])),
    [REQUEST]: () => ok({ ...detail, tokenGeneration }),
    [`${REQUEST}/reissue`]: () => {
      tokenGeneration += 1;
      return ok(linkIssuedFixture({ request: requestFullFixture({ tokenGeneration }) }));
    },
    [`${REQUEST}/submission`]: () => ok(setup.submission ?? requestSubmissionFixture()),
    [`${REQUEST}/claim`]: () => {
      seen.claimed = true;
      return ok(requestFullFixture({ status: "in_review" }));
    },
    [`${REQUEST}/people/${contributorId}/revoke`]: () => {
      seen.removed = true;
      return ok(detail);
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

/** Which of the page's parts stand on it, from the top. */
const orderOf = (...parts: readonly string[]): (string | undefined)[] =>
  screen
    .getAllByTestId(new RegExp(`^(${parts.join("|")})$`))
    .map((part) => part.props.testID as string | undefined);

beforeEach(() => {
  mockWidth = DESKTOP;
});

describe("RequestReviewScreen (TW-100)", () => {
  it("says how far the form is, and nothing of the kind once it was turned down", async () => {
    await renderReview({});
    expect(await screen.findByTestId("review-steps")).toBeOnTheScreen();
    await screen.unmount();
    await renderReview({}, { detail: requestFullFixture({ status: "rejected" }) });
    expect(await screen.findByTestId("review-submission")).toBeOnTheScreen();
    expect(screen.queryByTestId("review-steps")).toBeNull();
  });

  it("puts what to do first on a phone, before the answers and the form's own facts", async () => {
    mockWidth = 390;
    await renderReview({});
    await screen.findByTestId("review-waiting");
    expect(orderOf("review-waiting", "review-submission", "review-request")).toEqual([
      "review-waiting",
      "review-submission",
      "review-request",
    ]);
  });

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
    expect(within(waiting).getByText("They sent it back")).toBeOnTheScreen();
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

  it("offers a new link once somebody is removed: the one they have still opens the form", async () => {
    const seen: Seen = {};
    await renderReview(seen);
    await fireEvent.press(await screen.findByTestId("review-remove-contributor"));
    await fireEvent.press(await screen.findByRole("button", { name: "Remove them" }));
    expect(await screen.findByText("Asha Rao still has the link")).toBeOnTheScreen();
    expect(seen.removed).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Make a new link" }));
    await fireEvent.press(await screen.findByTestId("reissue-submit"));
    // The new link shows once, so the sheet stays while the notice, now untrue, goes.
    expect(await screen.findByText(ISSUED_URL)).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText("Asha Rao still has the link")).toBeNull());
    expect(screen.getByText(ISSUED_URL)).toBeOnTheScreen();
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

describe("who may open a hotel’s form", () => {
  const refusal = "Your role can’t open this form";
  const signedOut = () => failure("unauthenticated", 401);
  const open = (routes: Parameters<typeof routedFetch>[0]) =>
    renderWithApi(<RequestReviewScreen requestId={REQUEST_ID} />, routedFetch(routes));

  const staff = () => ok(staffMeFixture(["HT"]));
  const submitted = () => ok(requestFullFixture({ status: "submitted" }));

  it.each([
    ["before the page opens", { "/me": signedOut }],
    ["before the form is read", { "/me": staff, [REQUEST]: signedOut }],
    [
      "before the answers are read",
      { "/me": staff, [REQUEST]: submitted, [`${REQUEST}/submission`]: signedOut },
    ],
  ])("asks to sign in when the session is over %s", async (_when, routes) => {
    mockReplace.mockClear();
    await open(routes);
    expect(await screen.findByText("Sign in to read this form")).toBeOnTheScreen();
    expect(screen.queryByText(refusal)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("refuses nobody before it knows who they are", async () => {
    await renderWithApi(<RequestReviewScreen requestId={REQUEST_ID} />, pendingFetch);
    expect(screen.getByTestId("review-loading", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByText(refusal)).toBeNull();
  });

  it("still refuses a role that has no hotel forms, and asks for none", async () => {
    const asked = jest.fn(submitted);
    await open({ "/me": () => ok(staffMeFixture(["FA"])), [REQUEST]: asked });
    expect(await screen.findByText(refusal)).toBeOnTheScreen();
    expect(asked).not.toHaveBeenCalled();
  });

  it("offers to try again when who is asking could not be read", async () => {
    let isDown = true;
    await open({
      "/me": () => (isDown ? failure("internal", 500) : staff()),
      [REQUEST]: () => ok(requestFullFixture({ status: "merged" })),
      [`${REQUEST}/submission`]: () => ok(requestSubmissionFixture()),
    });
    const again = await screen.findByRole("button", { name: /try again/i });
    isDown = false;
    await fireEvent.press(again);
    expect(await screen.findByTestId("review-reopen")).toBeOnTheScreen();
  });
});
