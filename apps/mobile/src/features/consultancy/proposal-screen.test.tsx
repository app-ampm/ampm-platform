import { Linking } from "react-native";

import type { HotelProposalClientView, ProposalCommentView } from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  API_BASE,
  DECISION_ROUTE,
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
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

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

beforeEach(() => jest.clearAllMocks());

describe("ProposalScreen (CP-10)", () => {
  it("shows the version, its client lines and total, and the decision while it is open", async () => {
    await renderProposal(proposalApi(SHARED_PROPOSAL));
    expect(await screen.findByText("Version 2")).toBeOnTheScreen();
    expect(screen.getByText("Rooms, 3 nights × 80")).toBeOnTheScreen();
    expect(screen.getByText("₹70,50,000")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Accept proposal" })).toBeOnTheScreen();
  });

  it("reads the thread with each side's name and posts a comment", async () => {
    const calls: FakeCall[] = [];
    await renderProposal(proposalApi(SHARED_PROPOSAL, {}, calls));
    expect(await screen.findByText("Yes, with the terrace.")).toBeOnTheScreen();
    expect(screen.getByText(/^Meera · AMPM · /)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("proposal-comment-field"), "And parking?");
    await fireEvent.press(screen.getByTestId("proposal-comment-send"));
    await waitFor(() =>
      expect(calls).toContainEqual({ route: ADD_COMMENT_ROUTE, body: { body: "And parking?" } }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("proposal-comment-field")).toHaveDisplayValue(""),
    );
  });

  it("opens the document through a minted link", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const withDocument = { ...SHARED_PROPOSAL, documentId: "018f0000-0000-7000-8000-0000000000f1" };
    await renderProposal(proposalApi(withDocument));
    await fireEvent.press(
      await screen.findByRole("button", { name: "Open the proposal document" }),
    );
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(`${API_BASE}/documents/links/l1/t1`));
  });

  it("closes the decision on an expired version and offers to ask AMPM to refresh it", async () => {
    const calls: FakeCall[] = [];
    const expired = { ...SHARED_PROPOSAL, validUntil: "2020-01-31" };
    await renderProposal(proposalApi(expired, {}, calls));
    expect(await screen.findByText("This proposal has expired")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Accept proposal" })).toBeNull();
    await fireEvent.press(screen.getByText("Ask AMPM to refresh"));
    await waitFor(() =>
      expect(calls).toContainEqual({
        route: DECISION_ROUTE,
        body: { decision: "revision_requested" },
      }),
    );
  });

  it("marks a replaced version, links to the newer one, and keeps its thread closed", async () => {
    const replaced = { ...SHARED_PROPOSAL, status: "superseded" as const };
    const newer = { ...SHARED_PROPOSAL, id: NEWER_ID, versionNumber: 3 };
    await renderProposal(
      proposalApi(replaced, {
        [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: ok(page([newer, replaced])),
      }),
    );
    expect(await screen.findByText("A newer version replaced this one")).toBeOnTheScreen();
    expect(screen.getByText("This version's comments are closed.")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-comment")).toBeNull();
    await fireEvent.press(await screen.findByText("Open version 3"));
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
    expect(await screen.findByText("Proposal not found")).toBeOnTheScreen();
  });
});
