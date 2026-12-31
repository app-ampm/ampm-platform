import {
  WEDDING_REFUSALS,
  type ClientWeddingView,
  type MeResponse,
  type ServiceAgreementClientView,
} from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { ENDED_PLAN, ME_ENDED, ME_SUBSCRIBER } from "../portal/portal.fixtures";
import {
  DECISION_ROUTE,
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

/* An enquiry whose wedding is on hold (D-307): the client reads all of it, and is asked for nothing. */

const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true };
jest.mock("expo-router", () => ({ useIsFocused: () => true, useRouter: () => mockRouter }));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WEDDING_ID = OWN_WEDDING.id;
const WEDDING: ClientWeddingView = {
  ...OWN_WEDDING,
  status: "on_hold",
  holdMessage: "Back after the holidays.",
};
/** A client with a plan of their own, so only the wedding holds its enquiry back. */
const ME: MeResponse = onWedding(ME_SUBSCRIBER);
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
const ON_WEDDING = { ...ENQUIRY_DETAIL, projectId: WEDDING_ID };
const PROPOSAL_ROUTE = `GET /consultancy/proposals/${PROPOSAL_ID}`;
const NOTE = "Your wedding is on hold";

const AGREEMENT: ServiceAgreementClientView = {
  id: "018f0000-0000-7000-8000-0000000000d4",
  serviceKey: "negotiation",
  serviceName: "Rate negotiation",
  category: "hotel_assistance",
  hotelEnquiryId: ENQUIRY_ID,
  projectId: WEDDING_ID,
  scopeText: "Negotiate the room and venue rates",
  fee: { minor: 2_500_000, currency: "INR" },
  feeStructure: "fixed",
  termsVersion: "2026-11",
  status: "sent",
  acceptedAt: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

const routes = (extra: Readonly<Record<string, FakeResponse>> = {}) => ({
  "GET /me": ok(ME),
  "GET /projects/weddings": ok({ items: [WEDDING] }),
  "GET /consultancy/enquiries": ok(page([{ ...ENQUIRY, projectId: WEDDING_ID }])),
  [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(ON_WEDDING),
  [`GET /consultancy/enquiries/${ENQUIRY_ID}/visits`]: ok(page([VISIT])),
  [PROPOSAL_ROUTE]: ok(SHARED_PROPOSAL),
  [`${PROPOSAL_ROUTE}/comments`]: ok(page([])),
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("a client whose wedding is on hold", () => {
  it.each([390, 1440])("reads the enquiry and is offered no change, at %i wide", async (width) => {
    mockWindow.width = width;
    const api = enquiryDetailApi(routes());
    await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, api);
    const note = within(await screen.findByTestId("wedding-stop"));
    expect(note.getByText(NOTE)).toBeOnTheScreen();
    expect(note.getByText(/^Back after the holidays\./)).toBeOnTheScreen();
    expect(await screen.findByText("₹70,50,000")).toBeOnTheScreen();
    expect(await screen.findByText("You told us: We loved the lawn")).toBeOnTheScreen();
    for (const change of [
      "proposal-accept",
      "proposal-decline",
      "enquiry-withdraw",
      "enquiry-note-edit",
      "visit-save",
    ]) {
      expect(screen.queryByTestId(change)).toBeNull();
    }
  });

  it("reads the proposal and its comments, with no field to write in", async () => {
    await renderWithApi(<ProposalScreen proposalId={PROPOSAL_ID} />, enquiryDetailApi(routes()));
    expect(await screen.findByTestId("wedding-stop")).toBeOnTheScreen();
    expect(screen.getByText("You can’t add a comment just now.")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-accept")).toBeNull();
    expect(screen.queryByTestId("proposal-comment")).toBeNull();
  });

  it("is not asked to say yes on the page before it", async () => {
    const api = enquiryDetailApi(routes());
    await renderWithApi(<ProposalAcceptScreen proposalId={PROPOSAL_ID} />, api);
    const closed = within(await screen.findByTestId("accept-closed"));
    expect(closed.getByText(NOTE)).toBeOnTheScreen();
    expect(screen.queryByTestId("accept-yes")).toBeNull();
  });

  it("sees it as on hold in the list, not in gold with a day to answer by", async () => {
    await renderWithApi(<RequestsListScreen />, enquiryDetailApi(routes()));
    expect(await screen.findByText("Your wedding is on hold.")).toBeOnTheScreen();
    const enquiry = screen.getByTestId(`request-${ENQUIRY_ID}`);
    expect(enquiry).not.toHaveTextContent(/decide by/);
    expect(enquiry.props.className).not.toContain("on-paper");
  });

  it("reads an agreement for that wedding without being asked to accept it", async () => {
    const agreements = { "GET /crm/portal/service-agreements": ok(page([AGREEMENT])) };
    const api = enquiryDetailApi(routes(agreements));
    await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, api);
    const card = within(await screen.findByTestId(`client-agreement-${AGREEMENT.id}`));
    expect(
      card.getByText("Your wedding is on hold, so this can’t be accepted just now."),
    ).toBeOnTheScreen();
    expect(card.getByText("On hold")).toBeOnTheScreen();
    expect(card.queryByRole("button", { name: "Accept agreement" })).toBeNull();
  });

  it("still answers on an enquiry that is on another wedding, or on none", async () => {
    const enquiry = { [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(ENQUIRY_DETAIL) };
    const api = enquiryDetailApi(routes(enquiry));
    await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, api);
    expect(await screen.findByTestId("proposal-accept")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-stop")).toBeNull();
  });

  it("stops one on no wedding too, when their access comes from the wedding alone", async () => {
    const readOnly = { ...ME.entitlements, readOnlyModules: ["hotel_assistance" as const] };
    const api = enquiryDetailApi({
      ...routes({ [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(ENQUIRY_DETAIL) }),
      "GET /me": ok({ ...ME, entitlements: readOnly }),
    });
    await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, api);
    expect(await screen.findByTestId("wedding-stop")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-accept")).toBeNull();
  });

  it.each([
    ["the enquiry", <RequestDetailScreen key="enquiry" enquiryId={ENQUIRY_ID} />],
    ["the proposal", <ProposalScreen key="proposal" proposalId={PROPOSAL_ID} />],
    ["the list", <RequestsListScreen key="list" />],
  ])(
    "reads the wedding's reason on %s, not to renew, when their plan has ended too",
    async (_, at) => {
      const enquiry = { [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(ENQUIRY_DETAIL) };
      const api = enquiryDetailApi({
        ...routes({ ...enquiry, "GET /crm/portal/plan": ok(ENDED_PLAN) }),
        "GET /me": ok(onWedding(ME_ENDED)),
      });
      await renderWithApi(at, api);
      expect(await screen.findByTestId("wedding-stop")).toBeOnTheScreen();
      expect(screen.queryByTestId("read-only-note")).toBeNull();
      expect(screen.queryByTestId("proposal-accept")).toBeNull();
    },
  );

  it("hears why when the wedding was put on hold while the page was open", async () => {
    let weddings: FakeResponse = ok({ items: [{ ...WEDDING, status: "planning" }] });
    const refused = fail(409, "conflict", WEDDING_REFUSALS.onHold);
    const open = enquiryDetailApi(routes({ [DECISION_ROUTE]: refused }));
    const api: typeof fetch = (input, init) =>
      String(input).endsWith("/projects/weddings")
        ? Promise.resolve(new Response(JSON.stringify(weddings.body)))
        : open(input, init);
    await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, api);
    await fireEvent.press(await screen.findByTestId("proposal-decline"));
    weddings = ok({ items: [WEDDING] });
    await fireEvent.press(await screen.findByTestId("proposal-decline-sheet-confirm"));
    // The words are drawn again as the wedding is read again, so they are looked up anew until both are there.
    await waitFor(() => expect(screen.getByText(WEDDING_REFUSALS.onHold)).toBeOnTheScreen());
    await waitFor(() => expect(screen.queryByTestId("proposal-accept")).toBeNull());
    expect(screen.getByTestId("wedding-stop")).toBeOnTheScreen();
  });
});
