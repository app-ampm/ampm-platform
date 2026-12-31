import type { PortalPlan, SubscriptionStatus } from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { ENDED_PLAN, ME_ENDED, ME_SUBSCRIBER } from "../portal/portal.fixtures";
import {
  CLOSED_ENQUIRY,
  CLOSED_ENQUIRY_ID,
  ENQUIRY,
  ENQUIRY_DETAIL,
  ENQUIRY_ID,
  enquiryDetailApi,
  fail,
  HOTEL_ID,
  ok,
  page,
  PROPOSAL_ID,
  SHARED_PROPOSAL,
  type FakeResponse,
} from "./consultancy.fixtures";
import { ProposalAcceptScreen } from "./proposal-accept-screen";
import { ProposalScreen } from "./proposal-screen";
import { RequestDetailScreen } from "./request-detail-screen";
import { RequestsListScreen } from "./requests-list-screen";

/*
 * A client whose plan has ended, with no wedding: hotel assistance is theirs to read and not to change
 * (permission-matrix §3), and the server answers every write with a 404.
 */

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: () => true,
};
jest.mock("expo-router", () => ({ useIsFocused: () => true, useRouter: () => mockRouter }));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const PLAN_ROUTE = "GET /crm/portal/plan";
const ENQUIRY_ROUTE = `GET /consultancy/enquiries/${ENQUIRY_ID}`;
const PROPOSAL_ROUTE = `GET /consultancy/proposals/${PROPOSAL_ID}`;
const TITLE = "Your plan ended on 6 December 2026";
const WIDTHS = [
  ["on a phone", 390],
  ["at a desk", 1440],
] as const;

const VISIT = {
  id: "018f0000-0000-7000-8000-0000000005a1",
  enquiryId: ENQUIRY_ID,
  hotelId: HOTEL_ID,
  scheduledAt: "2026-12-01T00:00:00.000Z",
  status: "completed",
  clientFeedback: "We loved the lawn",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};
const COMMENT = {
  id: "018f0000-0000-7000-8000-0000000000d2",
  body: "Yes, with the terrace.",
  author: { name: "Meera Shah", side: "ampm" },
  createdAt: "2026-12-05T10:00:00.000Z",
};

const endedApi = (extra: Readonly<Record<string, FakeResponse>> = {}): typeof fetch =>
  enquiryDetailApi({
    "GET /me": ok(ME_ENDED),
    [PLAN_ROUTE]: ok(ENDED_PLAN),
    [`${ENQUIRY_ROUTE}/visits`]: ok(page([VISIT])),
    [PROPOSAL_ROUTE]: ok(SHARED_PROPOSAL),
    [`${PROPOSAL_ROUTE}/comments`]: ok(page([COMMENT])),
    ...extra,
  });

const showEnquiry = (extra?: Readonly<Record<string, FakeResponse>>) =>
  renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, endedApi(extra));

const showList = (items: readonly unknown[]) =>
  renderWithApi(
    <RequestsListScreen />,
    endedApi({ "GET /consultancy/enquiries": ok(page(items)) }),
  );

const planAs = (status: SubscriptionStatus): FakeResponse => {
  const current = ENDED_PLAN.current && { ...ENDED_PLAN.current, status };
  return ok({ ...ENDED_PLAN, current, renewable: false } satisfies PortalPlan);
};

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("the enquiry of a client whose plan has ended", () => {
  it.each(WIDTHS)("is read in full with nothing the server would refuse, %s", async (_, width) => {
    mockWindow.width = width;
    await showEnquiry();
    expect(await screen.findByText("₹70,50,000")).toBeOnTheScreen();
    expect(await screen.findByText("You told us: We loved the lawn")).toBeOnTheScreen();
    expect(await screen.findByText(TITLE)).toBeOnTheScreen();
    for (const refused of [
      "proposal-accept",
      "proposal-changes",
      "proposal-decline",
      "enquiry-note-edit",
      "enquiry-withdraw",
      "visit-save",
    ]) {
      expect(screen.queryByTestId(refused)).toBeNull();
    }
    expect(screen.queryByText("If you say yes")).toBeNull();
    expect(screen.queryByText(/decide by/)).toBeNull();
    // The comments stay theirs to read.
    expect(await screen.findByText("Yes, with the terrace.")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-comment")).toBeNull();
  });

  it("says why in one line, with the way to renew", async () => {
    await showEnquiry();
    const note = within(await screen.findByTestId("read-only-note"));
    expect(note.getByText(TITLE)).toBeOnTheScreen();
    expect(
      note.getByText(
        "You can still read everything. Renew to answer a proposal or ask a hotel again.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(note.getByRole("link", { name: "Renew your plan" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/portal");
  });

  it("offers no refresh of an offer whose last day is over either", async () => {
    const expired = { ...SHARED_PROPOSAL, validUntil: "2026-12-10" };
    await showEnquiry({ [`${ENQUIRY_ROUTE}/proposals`]: ok(page([expired])) });
    expect(await screen.findByText("₹70,50,000")).toBeOnTheScreen();
    expect(await screen.findByTestId("read-only-note")).toBeOnTheScreen();
    expect(screen.queryByText("Ask AMPM to refresh")).toBeNull();
  });

  it("keeps a draft to read, and offers neither to send it nor to throw it away", async () => {
    await showEnquiry({ [ENQUIRY_ROUTE]: ok({ ...ENQUIRY_DETAIL, status: "draft", events: [] }) });
    // The plan's own answer comes last, and draws the page again.
    expect(await screen.findByTestId("read-only-note")).toBeOnTheScreen();
    expect(screen.getByText("This enquiry isn’t sent yet")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-draft-continue")).toBeNull();
    expect(screen.queryByTestId("enquiry-draft-discard")).toBeNull();
    expect(screen.queryByTestId("enquiry-note-edit")).toBeNull();
  });

  it("sells nothing over a plan AMPM paused, and offers the plans after a cancelled one", async () => {
    await showEnquiry({ [PLAN_ROUTE]: planAs("suspended") });
    const paused = within(await screen.findByTestId("read-only-note"));
    expect(paused.getByText("Your plan is paused")).toBeOnTheScreen();
    expect(paused.getByText(/Talk to AMPM to open it again\.$/)).toBeOnTheScreen();
    expect(paused.queryByRole("link")).toBeNull();
    await screen.unmount();
    await showEnquiry({ [PLAN_ROUTE]: planAs("cancelled") });
    const cancelled = within(await screen.findByTestId("read-only-note"));
    expect(cancelled.getByText("Your plan was cancelled")).toBeOnTheScreen();
    expect(cancelled.getByRole("link", { name: "See plans" })).toBeOnTheScreen();
  });

  it("still says nothing can change when the plan itself cannot be read", async () => {
    await showEnquiry({ [PLAN_ROUTE]: fail(500, "internal") });
    const note = within(await screen.findByTestId("read-only-note"));
    expect(note.getByText("Nothing can change here just now")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-accept")).toBeNull();
  });

  it("asks a client with a running plan for their answer as before", async () => {
    await showEnquiry({ "GET /me": ok(ME_SUBSCRIBER) });
    expect(await screen.findByTestId("proposal-accept")).toBeOnTheScreen();
    expect(screen.getByTestId("enquiry-withdraw")).toBeOnTheScreen();
    expect(screen.queryByTestId("read-only-note")).toBeNull();
  });
});

describe("the proposal of a client whose plan has ended", () => {
  it.each(WIDTHS)("shows its comments, with no field to write in, %s", async (_, width) => {
    mockWindow.width = width;
    await renderWithApi(<ProposalScreen proposalId={PROPOSAL_ID} />, endedApi());
    expect(await screen.findByText("Yes, with the terrace.")).toBeOnTheScreen();
    expect(await screen.findByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText("You can’t add a comment just now.")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-comment")).toBeNull();
    expect(screen.queryByTestId("proposal-accept")).toBeNull();
  });

  it("says why no comment can be added, and invites none, where there is none", async () => {
    const api = endedApi({ [`${PROPOSAL_ROUTE}/comments`]: ok(page([])) });
    await renderWithApi(<ProposalScreen proposalId={PROPOSAL_ID} />, api);
    await screen.findByTestId("read-only-note");
    expect(await screen.findByText("You can’t add a comment just now.")).toBeOnTheScreen();
    expect(screen.queryByTestId("thread-empty")).toBeNull();
  });

  it.each(WIDTHS)("cannot be said yes to on the page before it, %s", async (_, width) => {
    mockWindow.width = width;
    await renderWithApi(<ProposalAcceptScreen proposalId={PROPOSAL_ID} />, endedApi());
    const closed = within(await screen.findByTestId("accept-closed"));
    expect(closed.getByText("You can’t answer this proposal just now")).toBeOnTheScreen();
    expect(await closed.findByText(TITLE)).toBeOnTheScreen();
    expect(closed.getByRole("link", { name: "Renew your plan" })).toBeOnTheScreen();
    expect(screen.queryByTestId("accept-yes")).toBeNull();
    await fireEvent.press(closed.getByRole("button", { name: "Back to the proposal" }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe("the enquiries of a client whose plan has ended", () => {
  it("asks for no answer in gold, and starts no new one, on a phone", async () => {
    await showList([ENQUIRY]);
    expect(await screen.findByTestId("read-only-note")).toBeOnTheScreen();
    const enquiry = await screen.findByTestId(`request-${ENQUIRY_ID}`);
    expect(enquiry).toHaveTextContent(/They have your dates. Their proposal is here to read./);
    expect(enquiry.props.className).not.toContain("on-paper");
    expect(screen.queryByTestId("request-new")).toBeNull();
  });

  it("opens each one to read, at a desk", async () => {
    mockWindow.width = 1440;
    const draft = { ...ENQUIRY, id: PROPOSAL_ID, status: "draft" as const, submittedAt: null };
    await showList([ENQUIRY, draft, CLOSED_ENQUIRY]);
    expect(await screen.findByTestId("read-only-note")).toBeOnTheScreen();
    const card = async (id: string) => within(await screen.findByTestId(`request-${id}`));
    const waiting = await card(ENQUIRY_ID);
    expect(waiting.getByText("They have your dates.")).toBeOnTheScreen();
    expect(waiting.getByText(/Read the proposal|See the details/)).toBeOnTheScreen();
    expect((await card(PROPOSAL_ID)).getByText("See the details")).toBeOnTheScreen();
    expect((await card(CLOSED_ENQUIRY_ID)).getByText("See the details")).toBeOnTheScreen();
  });
});
