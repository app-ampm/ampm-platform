import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { PALACE } from "../wedding-approvals/wedding-approvals.test-utils";
import { TODAY, WEDDING_ID } from "../weddings/weddings.test-utils";
import { PROPOSAL_ID, proposalFixture } from "./commercial.fixtures";
import {
  ENQUIRY_ID,
  enquiryFixture,
  failure,
  ok,
  renderWithApi,
  routedFetch,
  type Route,
  type SentRequest,
} from "./consultancy-admin.test-utils";
import { EnquiryNextCard } from "./enquiry-next-card";
import { SendProposalButton } from "./send-proposal-button";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

const SHARE = `/consultancy-admin/proposals/${PROPOSAL_ID}/share`;
const APPROVAL = `GET /consultancy-admin/proposals/${PROPOSAL_ID}/approval`;

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("sending a proposal on a wedding (D-317, D-318)", () => {
  async function renderSend(projectId: string | null, share?: Route): Promise<SentRequest[]> {
    const sent: SentRequest[] = [];
    const shared = () => ok(proposalFixture({ status: "shared" }));
    await renderWithApi(
      <SendProposalButton
        proposal={proposalFixture({ validUntil: "2026-12-31" })}
        enquiryId={ENQUIRY_ID}
        projectId={projectId}
        callName="Ananya"
      />,
      routedFetch({ [`POST ${SHARE}`]: share ?? shared }, sent),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Send version 1 to Ananya" }));
    return sent;
  }
  const type = async (day: string) => {
    const field = await screen.findByTestId("ask-family-day");
    await fireEvent.changeText(field, day);
    await fireEvent(field, "blur");
    await fireEvent.press(screen.getByTestId("ask-family-send"));
  };

  it("asks by when the family should answer, and sends the day with it", async () => {
    const sent = await renderSend(WEDDING_ID);
    expect(await screen.findByText(/everyone who approves for the family/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await type("20 November 2026");
    expect(await screen.findByText("Version 1 sent to Ananya")).toBeOnTheScreen();
    expect(sent).toEqual([{ method: "POST", path: SHARE, body: { answerBy: "2026-11-20" } }]);
    expect(screen.queryByTestId("ask-family-send")).toBeNull();
  });

  it("leaves an empty day to the usual time", async () => {
    const sent = await renderSend(WEDDING_ID);
    await fireEvent.press(await screen.findByTestId("ask-family-send"));
    expect(await screen.findByText("Version 1 sent to Ananya")).toBeOnTheScreen();
    expect(sent).toEqual([{ method: "POST", path: SHARE, body: null }]);
  });

  it("refuses a day after the offer ends, before anything is sent", async () => {
    const sent = await renderSend(WEDDING_ID);
    await type("4 January 2027");
    expect(
      await screen.findByText("The offer ends before that day. Choose an earlier one"),
    ).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it("stays open with the day kept when it could not be sent", async () => {
    await renderSend(WEDDING_ID, () => failure("conflict", 409, "Nobody on it can approve yet"));
    await type("20 November 2026");
    expect(await screen.findByText("Nobody on it can approve yet")).toBeOnTheScreen();
    expect(screen.getByTestId("ask-family-day")).toHaveDisplayValue("20 November 2026");
  });

  it("sends a plain enquiry's at once, as it always did", async () => {
    const sent = await renderSend(null);
    expect(await screen.findByText("Version 1 sent to Ananya")).toBeOnTheScreen();
    expect(screen.queryByTestId("ask-family-send")).toBeNull();
    expect(sent).toHaveLength(1);
  });
});

describe("the family's answer on the enquiry (D-318)", () => {
  const latestProposal = { id: PROPOSAL_ID, versionNumber: 3, status: "shared" } as const;
  async function renderStanding(projectId: string | null, approval: unknown) {
    const sent: SentRequest[] = [];
    const enquiry = enquiryFixture({ projectId, status: "client_decision", latestProposal });
    await renderWithApi(
      <EnquiryNextCard enquiry={enquiry} callName="Ananya" onOpenBooking={jest.fn()} />,
      routedFetch({ [APPROVAL]: () => ok({ approval }) }, sent),
    );
    return sent;
  }

  it("says how it stands with them, and leads to the wedding's approvals", async () => {
    await renderStanding(WEDDING_ID, PALACE);
    expect(await screen.findByText("The family of Ananya & Kabir")).toBeOnTheScreen();
    expect(screen.getByText("Asked 2 Nov, to answer by 20 Nov.")).toBeOnTheScreen();
    expect(screen.getByText("Chase")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("enquiry-to-approvals"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/approvals",
      params: { projectId: WEDDING_ID },
    });
  });

  it("asks nothing and says nothing on an enquiry that is on no wedding", async () => {
    const sent = await renderStanding(null, PALACE);
    expect(await screen.findByText("Waiting for the client")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-family-answer")).toBeNull();
    expect(sent.some(({ path }) => path.endsWith("/approval"))).toBe(false);
  });
});
