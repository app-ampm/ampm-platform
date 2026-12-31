import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  ENQUIRY_ID,
  detailFixture,
  enquiryFixture,
  failure,
  jsonResponse,
  ok,
  renderWithApi,
  routedFetch,
  workspaceRoutes,
  type FetchFn,
  type SentRequest,
} from "./consultancy-admin.test-utils";
import { StaffEnquiryDetailScreen } from "./enquiry-detail-screen";

const mockDismissTo = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: mockDismissTo, replace: mockReplace, push: jest.fn() }),
}));

const DETAIL = `GET /consultancy-admin/enquiries/${ENQUIRY_ID}`;
const STATUS = `PATCH /consultancy-admin/enquiries/${ENQUIRY_ID}/status`;

/** The enquiry with nothing beside it yet; its status write answers with the moved record. */
function enquiryFetch(
  detail: HotelEnquiryStaffDetailView,
  sent: SentRequest[] = [],
  status: () => Response = () => ok(enquiryFixture({ status: "awaiting_hotel" })),
): FetchFn {
  return routedFetch({ ...workspaceRoutes(detail), [STATUS]: status }, sent);
}

async function renderDetail(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} />, fetchImpl);
}

const writes = (sent: readonly SentRequest[]) => sent.filter((request) => request.method !== "GET");

beforeEach(() => {
  mockDismissTo.mockClear();
  mockReplace.mockClear();
});

describe("StaffEnquiryDetailScreen: heading and way back", () => {
  it("keeps the back button while the enquiry loads", async () => {
    await renderDetail(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("staff-enquiry-loading")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Back to enquiries"));
    // To the queue's page, whether or not it is under this one (a desktop replaces it).
    expect(mockDismissTo).toHaveBeenCalledWith("/enquiries");
  });

  it("goes back to the queue still filtered to the stage it came from", async () => {
    await renderWithApi(
      <StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} stage="proposal" />,
      () => new Promise<Response>(() => {}),
    );
    await fireEvent.press(screen.getByLabelText("Back to enquiries"));
    expect(mockDismissTo).toHaveBeenCalledWith("/enquiries?stage=proposal");
  });

  it("keeps the owner filter on the way back too", async () => {
    await renderWithApi(
      <StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} assignee="me" />,
      () => new Promise<Response>(() => {}),
    );
    await fireEvent.press(screen.getByLabelText("Back to enquiries"));
    expect(mockDismissTo).toHaveBeenCalledWith("/enquiries?assignee=me");
  });

  it("goes back to the Inbox's list of everyone when it was opened there", async () => {
    await renderWithApi(
      <StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} stage="waiting" isFromInbox />,
      () => new Promise<Response>(() => {}),
    );
    await fireEvent.press(screen.getByLabelText("Back to the inbox"));
    expect(mockDismissTo).toHaveBeenCalledWith("/inbox");
  });

  it("heads the page with the hotel, who it is for and when, who holds it and where it stands", async () => {
    setToday("2026-11-06T09:12:00.000Z");
    await renderDetail(enquiryFetch(detailFixture()));
    const heading = await screen.findByTestId("enquiry-heading");
    expect(within(heading).getByRole("header")).toHaveTextContent("The Lake Pavilion");
    expect(
      within(heading).getByText("For Ananya Sharma, 12 to 14 February 2027, 300 guests"),
    ).toBeOnTheScreen();
    expect(within(heading).getByText("Nobody on it yet")).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("enquiry-chip")).getByText("Waiting 3 days"),
    ).toBeOnTheScreen();
    jest.useRealTimers();
  });
});

describe("StaffEnquiryDetailScreen: pipeline controls", () => {
  it("moves the enquiry on to the next step", async () => {
    const sent: SentRequest[] = [];
    await renderDetail(enquiryFetch(detailFixture(), sent));
    expect(await screen.findByText("Move the enquiry to")).toBeOnTheScreen();
    expect(screen.getByText("Proposal received")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Awaiting hotel"));
    await waitFor(() =>
      expect(writes(sent)).toContainEqual({
        method: "PATCH",
        path: `/consultancy-admin/enquiries/${ENQUIRY_ID}/status`,
        body: { status: "awaiting_hotel", outcome: null, summary: null },
      }),
    );
  });

  it("closes the enquiry with the outcome chosen", async () => {
    const sent: SentRequest[] = [];
    await renderDetail(enquiryFetch(detailFixture(), sent));
    await fireEvent.press(await screen.findByText("Close…"));
    expect(screen.getByText("How did it end?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("No availability"));
    await waitFor(() =>
      expect(writes(sent)).toContainEqual({
        method: "PATCH",
        path: `/consultancy-admin/enquiries/${ENQUIRY_ID}/status`,
        body: { status: "closed", outcome: "no_availability", summary: null },
      }),
    );
  });

  it("says why a move was refused", async () => {
    const refused = () =>
      jsonResponse({ error: { code: "conflict", message: "Milestones are not done yet" } }, 409);
    await renderDetail(enquiryFetch(detailFixture(), [], refused));
    await fireEvent.press(await screen.findByText("Awaiting hotel"));
    expect(await screen.findByText("Milestones are not done yet")).toBeOnTheScreen();
    // Dismissing clears the toast's timer, so no handle outlives the test.
    await fireEvent.press(screen.getByLabelText(uiCopy.dismiss));
    expect(screen.queryByText("Milestones are not done yet")).toBeNull();
  });

  it("offers no moves on a closed enquiry", async () => {
    await renderDetail(enquiryFetch(detailFixture({ status: "closed", outcome: "booked" })));
    expect(await screen.findByText("Closed, booked")).toBeOnTheScreen();
    expect(screen.queryByText("Move the enquiry to")).toBeNull();
    expect(screen.queryByRole("button", { name: "Close…" })).toBeNull();
  });
});

describe("StaffEnquiryDetailScreen: states", () => {
  it("shows the not-found state for an enquiry outside the reader's reach", async () => {
    await renderDetail(routedFetch({}));
    expect(await screen.findByText("Enquiry not found")).toBeOnTheScreen();
  });

  it("shows the offline state on a network failure", async () => {
    await renderDetail(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("asks a signed-out reader to sign in", async () => {
    await renderDetail(routedFetch({ [DETAIL]: () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to view this enquiry")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("tells a role without the grant that the enquiry is not theirs", async () => {
    await renderDetail(routedFetch({ [DETAIL]: () => failure("forbidden", 403) }));
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
  });

  it("shows the retryable error state on a server failure", async () => {
    await renderDetail(routedFetch({ [DETAIL]: () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });
});
