import { Linking } from "react-native";

import type { HotelProposalClientView, ProposalCommentView } from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import type * as RouterStub from "../portal/portal.test-router";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  API_BASE,
  DECISION_ROUTE,
  ENQUIRY_DETAIL,
  ENQUIRY_ID,
  fakeApi,
  fail,
  ok,
  page,
  PROPOSAL_ID,
  SHARED_PROPOSAL,
  type FakeCall,
  type FakeResponse,
} from "./consultancy.fixtures";
import { ProposalScreen } from "./proposal-screen";

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock("expo-router", () => ({
  ...jest
    .requireActual<typeof RouterStub>("../portal/portal.test-router")
    .expoRouterStub({ push: (href) => mockRouter.push(href) }),
  useRouter: () => mockRouter,
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const NEWER_ID = "018f0000-0000-7000-8000-0000000000c2";
const PROPOSAL_PATH = `/consultancy/proposals/${PROPOSAL_ID}`;
const COMMENTS_ROUTE = `GET ${PROPOSAL_PATH}/comments`;
const ADD_COMMENT_ROUTE = `POST ${PROPOSAL_PATH}/comments`;
const LINK_ROUTE = `POST ${PROPOSAL_PATH}/document/link`;

const comment = (over: Partial<ProposalCommentView>): ProposalCommentView => ({
  id: "018f0000-0000-7000-8000-0000000000d1",
  body: "Can the lawn take 150?",
  author: { name: "Rhea Kapoor", side: "client" },
  createdAt: "2026-12-17T10:00:00.000Z",
  ...over,
});

const ANSWER = comment({
  id: "018f0000-0000-7000-8000-0000000000d2",
  body: "Yes, with the terrace.",
  author: { name: "Meera Shah", side: "ampm" },
});

/** The API around one proposal: the proposal, its versions, its thread and its document link. */
function proposalApi(
  proposal: HotelProposalClientView,
  overrides: Readonly<Record<string, FakeResponse>> = {},
  calls: FakeCall[] = [],
): typeof fetch {
  return fakeApi(
    {
      [`GET ${PROPOSAL_PATH}`]: ok(proposal),
      [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(ENQUIRY_DETAIL),
      [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: ok(page([proposal])),
      [COMMENTS_ROUTE]: ok(page([comment({}), ANSWER])),
      [ADD_COMMENT_ROUTE]: { status: 201, body: { data: comment({ body: "And parking?" }) } },
      [LINK_ROUTE]: {
        status: 201,
        body: { data: { url: "/documents/links/l1/t1", expiresAt: "2026-12-17T10:15:00.000Z" } },
      },
      [DECISION_ROUTE]: ok({ ...proposal, status: "revision_requested" }),
      ...overrides,
    },
    calls,
  );
}

async function renderProposal(fetchImpl: typeof fetch): Promise<void> {
  await renderWithApi(<ProposalScreen proposalId={PROPOSAL_ID} />, fetchImpl);
}

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("ProposalScreen (CP-10)", () => {
  it("shows the version, its client lines and total, and the decision while it is open", async () => {
    await renderProposal(proposalApi(SHARED_PROPOSAL));
    // The page is named for the version, and so is its price.
    expect(await screen.findAllByRole("header", { name: "Proposal, version 2" })).toHaveLength(2);
    expect(await screen.findByText("12 to 14 February 2027, for 300 guests")).toBeOnTheScreen();
    expect(screen.getByText("Rooms, 3 nights")).toBeOnTheScreen();
    expect(screen.getByText("₹70,50,000")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Accept this proposal" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Comments on this version" })).toBeOnTheScreen();
  });

  it("says what changed since the version before it", async () => {
    const [rooms] = SHARED_PROPOSAL.lines;
    const first = {
      ...SHARED_PROPOSAL,
      id: NEWER_ID,
      versionNumber: 1,
      status: "superseded" as const,
      clientTotal: { ...SHARED_PROPOSAL.clientTotal, minor: 734_250_000 },
      lines: rooms
        ? [{ ...rooms, quantity: 85, totalAmount: { ...rooms.totalAmount, minor: 497_250_000 } }]
        : [],
    };
    await renderProposal(
      proposalApi(SHARED_PROPOSAL, {
        [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: ok(page([SHARED_PROPOSAL, first])),
      }),
    );
    const changes = within(await screen.findByTestId("proposal-changes-list"));
    expect(changes.getByText("₹2,92,500 less than version 1")).toBeOnTheScreen();
    expect(changes.getByText("₹2,92,500 less")).toBeOnTheScreen();
    expect(changes.getByText("80 instead of 85")).toBeOnTheScreen();
    expect(changes.getByRole("link", { name: "See version 1" })).toBeOnTheScreen();
  });

  it("goes back to where the client was, or to the enquiry when nothing is behind", async () => {
    await renderProposal(proposalApi(SHARED_PROPOSAL));
    await screen.findByText("12 to 14 February 2027, for 300 guests");
    await fireEvent.press(screen.getByRole("button", { name: "The Lake Pavilion" }));
    expect(mockRouter.back).toHaveBeenCalled();
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole("button", { name: "The Lake Pavilion" }));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/portal/requests/[id]",
      params: { id: ENQUIRY_ID },
    });
  });

  it("holds the same at a desk: the answer on the paper, the comments beside it", async () => {
    mockWindow.width = 1440;
    await renderProposal(proposalApi(SHARED_PROPOSAL));
    const paper = within(await screen.findByTestId(`proposal-${PROPOSAL_ID}`));
    // Offered once the plan has answered too.
    expect(await paper.findByRole("link", { name: "Accept this proposal" })).toBeOnTheScreen();
    expect(paper.getByText("If you say yes")).toBeOnTheScreen();
    expect(await screen.findByText("Yes, with the terrace.")).toBeOnTheScreen();
    expect(screen.getByTestId("proposal-comment-field")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "The Lake Pavilion" }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("reads the thread with each side's name and posts a comment", async () => {
    const calls: FakeCall[] = [];
    await renderProposal(proposalApi(SHARED_PROPOSAL, {}, calls));
    expect(await screen.findByText("Yes, with the terrace.")).toBeOnTheScreen();
    expect(screen.getByText("Meera from AMPM, 17 December")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("proposal-comment-field"), "And parking?");
    await fireEvent.press(screen.getByTestId("proposal-comment-send"));
    await waitFor(() =>
      expect(calls).toContainEqual({ route: ADD_COMMENT_ROUTE, body: { body: "And parking?" } }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("proposal-comment-field")).toHaveDisplayValue(""),
    );
  });

  it("keeps a comment being written when the page is laid out for a wider window", async () => {
    const fetchImpl = proposalApi(SHARED_PROPOSAL);
    await renderProposal(fetchImpl);
    await fireEvent.changeText(await screen.findByTestId("proposal-comment-field"), "And parking?");
    mockWindow.width = 844;
    // Any change to the page reads the window again, and the comments move to the left column.
    await fireEvent.press(await screen.findByTestId("proposal-decline"));
    expect(screen.getByTestId("proposal-comment-field")).toHaveDisplayValue("And parking?");
  });

  it("opens the document through a minted link", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const withDocument = { ...SHARED_PROPOSAL, documentId: "018f0000-0000-7000-8000-0000000000f1" };
    await renderProposal(proposalApi(withDocument));
    await fireEvent.press(await screen.findByRole("button", { name: "Open the full proposal" }));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(`${API_BASE}/documents/links/l1/t1`));
  });

  it("closes the decision on an expired version and offers to ask AMPM to refresh it", async () => {
    const calls: FakeCall[] = [];
    const expired = { ...SHARED_PROPOSAL, validUntil: "2020-01-31" };
    await renderProposal(proposalApi(expired, {}, calls));
    expect(await screen.findByText("This proposal has expired")).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Accept this proposal" })).toBeNull();
    await fireEvent.press(screen.getByText("Ask AMPM to refresh"));
    await waitFor(() =>
      expect(calls).toContainEqual({
        route: DECISION_ROUTE,
        body: { decision: "revision_requested" },
      }),
    );
  });

  it("says what a replaced version said, with the way to the one in its place and its thread closed", async () => {
    const replaced = { ...SHARED_PROPOSAL, status: "superseded" as const };
    const newer = { ...SHARED_PROPOSAL, id: NEWER_ID, versionNumber: 3 };
    await renderProposal(
      proposalApi(replaced, {
        [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: ok(page([newer, replaced])),
      }),
    );
    expect(await screen.findByText("Version 3 replaced this")).toBeOnTheScreen();
    expect(screen.getByText("We keep this one so you can look back at it.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "What it said" })).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-accept")).toBeNull();
    expect(screen.getByText("This version’s comments are closed.")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-comment")).toBeNull();
    await fireEvent.press(await screen.findByText("Go to version 3"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]",
      params: { id: NEWER_ID },
    });
    expect(screen.getByTestId(`version-${NEWER_ID}`)).toBeOnTheScreen();
  });

  it("says the proposal is not found when the API answers 404", async () => {
    await renderProposal(
      proposalApi(SHARED_PROPOSAL, { [`GET ${PROPOSAL_PATH}`]: fail(404, "not_found") }),
    );
    expect(await screen.findByText("We can’t find this proposal")).toBeOnTheScreen();
  });
});
