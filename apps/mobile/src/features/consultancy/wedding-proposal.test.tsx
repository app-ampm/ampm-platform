import type { ClientApproval, HotelProposalClientView } from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  answered,
  APPROVAL,
  approvalsApi,
  KABIR,
  SECOND_YES,
  YOU,
} from "../approvals/approvals.fixtures";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { ME_SUBSCRIBER } from "../portal/portal.fixtures";
import {
  DECISION_ROUTE,
  ENQUIRY,
  ENQUIRY_DETAIL,
  ENQUIRY_ID,
  enquiryDetailApi,
  ok,
  page,
  PROPOSAL_ID,
  SHARED_PROPOSAL,
  type FakeResponse,
} from "./consultancy.fixtures";
import { ProposalAcceptScreen } from "./proposal-accept-screen";
import { ProposalScreen } from "./proposal-screen";
import { RequestsListScreen } from "./requests-list-screen";

/* A hotel's proposal on a wedding: the family's approvers answer it, one of them or both (D-317, D-318). */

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

const EARLIER_ID = "018f0000-0000-7000-8000-0000000000c9";
const EARLIER: HotelProposalClientView = {
  ...SHARED_PROPOSAL,
  id: EARLIER_ID,
  versionNumber: 1,
  status: "superseded",
};
const onProposal = (approval: ClientApproval): ClientApproval => ({
  ...approval,
  recordId: PROPOSAL_ID,
  opens: { entityType: "hotel_enquiry", entityId: ENQUIRY_ID },
});
const FIRST_OF_TWO = onProposal({ ...SECOND_YES, answers: [] });
const YOU_SAID_YES = onProposal({
  ...SECOND_YES,
  answers: [answered({ approver: YOU })],
  canDecide: false,
});
const PROPOSAL = `GET /consultancy/proposals/${PROPOSAL_ID}`;

const api = (
  approvals: readonly ClientApproval[],
  extra: Readonly<Record<string, FakeResponse>> = {},
) =>
  approvalsApi(
    approvals,
    enquiryDetailApi({
      "GET /me": ok(onWedding(ME_SUBSCRIBER)),
      "GET /projects/weddings": ok({ items: [OWN_WEDDING] }),
      "GET /consultancy/enquiries": ok(page([{ ...ENQUIRY, projectId: OWN_WEDDING.id }])),
      [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok({
        ...ENQUIRY_DETAIL,
        projectId: OWN_WEDDING.id,
      }),
      [`GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`]: ok(page([SHARED_PROPOSAL, EARLIER])),
      [PROPOSAL]: ok(SHARED_PROPOSAL),
      [`${PROPOSAL}/comments`]: ok(page([])),
      ...extra,
    }),
  );
const read = (approvals: readonly ClientApproval[]) =>
  renderWithApi(<ProposalScreen proposalId={PROPOSAL_ID} />, api(approvals));
const accept = (
  approvals: readonly ClientApproval[],
  extra: Readonly<Record<string, FakeResponse>> = {},
) => renderWithApi(<ProposalAcceptScreen proposalId={PROPOSAL_ID} />, api(approvals, extra));

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("the proposal's page", () => {
  it("says when, and who else can answer, under the answers", async () => {
    await read([onProposal(APPROVAL)]);
    expect(await screen.findByTestId("proposal-accept")).toBeOnTheScreen();
    expect(screen.getByTestId("proposal-decide-note")).toHaveTextContent(
      /Please answer by 29.December\. Your yes locks this version\. Either you or Kabir can decide\./,
    );
  });

  it("offers no answer to one who has said yes, and says whose is awaited", async () => {
    await read([YOU_SAID_YES]);
    const turn = within(await screen.findByTestId("proposal-others-turn"));
    expect(turn.getByText("You said yes")).toBeOnTheScreen();
    expect(turn.getByText("We’re waiting for Kabir to say yes too.")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-accept")).toBeNull();
    const versions = within(await screen.findByTestId("proposal-versions"));
    expect(versions.getByText("Waiting for Kabir")).toBeOnTheScreen();
    expect(versions.queryByText("Waiting for you")).toBeNull();
  });

  it("tells on the timeline what the family did with each version", async () => {
    const earlier: ClientApproval = {
      ...onProposal(APPROVAL),
      id: EARLIER_ID,
      recordId: EARLIER_ID,
      status: "superseded",
      answers: [answered({ decision: "revision_requested", comment: "Ten rooms fewer" })],
      canDecide: false,
    };
    await read([onProposal(APPROVAL), earlier]);
    const versions = within(await screen.findByTestId("proposal-versions"));
    expect(await versions.findByText(/Kabir asked for changes on 21.December/)).toBeOnTheScreen();
    await fireEvent.press(versions.getByRole("link", { name: /^Version 1, Kabir asked/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]",
      params: { id: EARLIER_ID },
    });
  });

  it("says in the sheet who else will read what they ask to change", async () => {
    await read([onProposal(APPROVAL)]);
    await fireEvent.press(await screen.findByTestId("proposal-changes"));
    expect(await screen.findByText(/Kabir will see this too\./)).toBeOnTheScreen();
  });
});

describe("the page before a yes", () => {
  it("says a first yes of two waits for the other before anything is booked", async () => {
    await accept([FIRST_OF_TWO], { [DECISION_ROUTE]: ok(SHARED_PROPOSAL) });
    expect(await screen.findByText("We wait for Kabir")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("accept-yes"));
    expect(await screen.findByText("You said yes. We’re waiting for Kabir.")).toBeOnTheScreen();
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalled());
  });

  it("books on the second of two", async () => {
    await accept([onProposal(SECOND_YES)]);
    expect(await screen.findByText("AMPM books it with the hotel")).toBeOnTheScreen();
    expect(screen.queryByText("We wait for Kabir")).toBeNull();
  });

  it("asks nothing of one who doesn't decide for the wedding", async () => {
    await accept([{ ...onProposal(APPROVAL), approvers: [KABIR], canDecide: false }]);
    const closed = within(await screen.findByTestId("accept-closed"));
    expect(closed.getByText("Kabir decides this one")).toBeOnTheScreen();
    expect(screen.queryByTestId("accept-yes")).toBeNull();
  });
});

describe("the family's enquiries", () => {
  const lead = () => screen.getByTestId(`request-${ENQUIRY_ID}`);

  it("names the day AMPM asked for, not the offer's last one", async () => {
    await renderWithApi(<RequestsListScreen />, api([onProposal(APPROVAL)]));
    await waitFor(() => expect(lead()).toHaveTextContent(/decide by 29.December/));
  });

  it("names the offer's last day once the one AMPM asked for has passed", async () => {
    const late = onProposal({ ...APPROVAL, answerBy: "2026-12-20" });
    await renderWithApi(<RequestsListScreen />, api([late]));
    expect(await screen.findByText("They have your dates.")).toBeOnTheScreen();
    expect(lead()).toHaveTextContent(/decide by 20.November.2099/);
  });

  it("is not in gold for one who has said yes", async () => {
    await renderWithApi(<RequestsListScreen />, api([YOU_SAID_YES]));
    expect(await screen.findByText("You said yes.")).toBeOnTheScreen();
    expect(lead()).toHaveTextContent(/We’re waiting for Kabir to say yes too./);
    expect(lead().props.className).not.toContain("on-ivory");
  });
});
