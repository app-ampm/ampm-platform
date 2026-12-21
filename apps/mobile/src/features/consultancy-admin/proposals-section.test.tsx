import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import {
  ENQUIRY_ID,
  failure,
  ok,
  pageOf,
  pending,
  PROPOSAL_ID,
  proposalFixture,
  proposalWithoutGrant,
  renderWithApi,
  type Handler,
} from "./commercial.fixtures";
import { ProposalsSection } from "./proposals-section";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

const PROPOSALS = `GET /consultancy-admin/proposals?enquiryId=${ENQUIRY_ID}`;
const V2_ID = "018f0000-0000-7000-8000-0000000000f9";
const EDITOR = `/enquiries/${ENQUIRY_ID}/proposal`;

const renderProposals = (answer: Handler) =>
  renderWithApi(<ProposalsSection enquiryId={ENQUIRY_ID} callName="Ananya" />, {
    [PROPOSALS]: answer,
  });

beforeEach(() => mockPush.mockClear());

describe("ProposalsSection: who sees which figure", () => {
  it("keeps the client total and client lines on the paper, every internal figure in the panel", async () => {
    await renderProposals(() => ok(pageOf([proposalFixture()])));
    const paper = await screen.findByTestId(`proposal-${PROPOSAL_ID}`);
    expect(within(paper).getByText("Proposal, draft 1")).toBeOnTheScreen();
    expect(
      within(paper).getByText(/^A draft\. The client hasn’t seen it yet\. Valid until 31 Jan/),
    ).toBeOnTheScreen();
    expect(within(paper).getByText("₹18,50,000")).toBeOnTheScreen();
    expect(within(paper).getByText("Deluxe rooms, 3 nights")).toBeOnTheScreen();
    expect(within(paper).getByText("₹7,20,000")).toBeOnTheScreen();

    const internal = within(paper).getByTestId(`proposal-internal-${PROPOSAL_ID}`);
    expect(within(internal).getByText(uiCopy.internalPanel.label)).toBeOnTheScreen();
    expect(within(internal).getByText("₹17,00,000")).toBeOnTheScreen();
    expect(within(internal).getByText(/₹1,50,000/)).toBeOnTheScreen();
    expect(within(internal).getByText("Hotel commission")).toBeOnTheScreen();
    // Nothing internal leaks onto the paper, and nothing client-facing hides in the panel.
    expect(within(paper).getAllByText("₹17,00,000")).toHaveLength(1);
    expect(within(paper).getAllByText("Hotel commission")).toHaveLength(1);
    expect(within(internal).queryByText("Deluxe rooms, 3 nights")).toBeNull();
  });

  it("draws no internal panel for a reader without the internal-amount grant", async () => {
    await renderProposals(() => ok(pageOf([proposalWithoutGrant()])));
    expect(await screen.findByText("₹18,50,000")).toBeOnTheScreen();
    expect(screen.queryByTestId(`proposal-internal-${PROPOSAL_ID}`)).toBeNull();
    expect(screen.queryByText(uiCopy.internalPanel.label)).toBeNull();
  });
});

describe("ProposalsSection: what may be written", () => {
  it("says what creates the first proposal and opens the page it is written on", async () => {
    await renderProposals(() => ok(pageOf([])));
    expect(
      await screen.findByText("None yet. Once the hotel has quoted, draft what you’ll offer them."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Draft a proposal" }));
    expect(mockPush).toHaveBeenCalledWith(EDITOR);
  });

  it("opens a draft on that page to change", async () => {
    await renderProposals(() => ok(pageOf([proposalFixture()])));
    await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));
    expect(mockPush).toHaveBeenCalledWith(`${EDITOR}?version=${PROPOSAL_ID}`);
    // A proposal stands, so a second one cannot be started beside it (the API would refuse it).
    expect(screen.queryByRole("button", { name: /^Draft a/ })).toBeNull();
  });

  it("offers neither an edit nor a second proposal once the client has it", async () => {
    await renderProposals(() => ok(pageOf([proposalFixture({ status: "shared" })])));
    expect(await screen.findByText(/^Sent, waiting for the client’s answer\./)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Draft a/ })).toBeNull();
  });

  it("offers a fresh proposal once the client has declined the last one", async () => {
    await renderProposals(() => ok(pageOf([proposalFixture({ status: "declined" })])));
    await fireEvent.press(await screen.findByRole("button", { name: "Draft a new proposal" }));
    expect(mockPush).toHaveBeenCalledWith(EDITOR);
  });
});

describe("ProposalsSection: versions and states", () => {
  it("folds the earlier versions under the current one until asked for", async () => {
    await renderProposals(() =>
      ok(
        pageOf([
          proposalFixture({ status: "superseded" }),
          proposalFixture({ id: V2_ID, versionNumber: 2, supersedesProposalId: PROPOSAL_ID }),
        ]),
      ),
    );
    expect(await screen.findByTestId(`proposal-${V2_ID}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`proposal-${PROPOSAL_ID}`)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Show 1 earlier version" }));
    const earlier = screen.getByTestId(`proposal-${PROPOSAL_ID}`);
    expect(within(earlier).getByText(/^Replaced by a later version\./)).toBeOnTheScreen();
  });

  it("opens the client's own page of the enquiry, with or without a proposal", async () => {
    await renderProposals(() => ok(pageOf([])));
    await screen.findByText(/^None yet\./);
    await fireEvent.press(screen.getByRole("button", { name: "See what Ananya sees" }));
    expect(mockPush).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}/preview`);
  });

  it("holds the paper while the proposals load", async () => {
    await renderProposals(pending);
    expect(screen.getByTestId("proposals-loading")).toBeOnTheScreen();
  });

  it("shows the retryable error state when the proposals fail to load", async () => {
    await renderProposals(() => failure("internal", 500));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("tells a role without proposals so", async () => {
    await renderProposals(() => failure("forbidden", 403));
    expect(await screen.findByText("Proposals aren’t part of your role")).toBeOnTheScreen();
  });
});
