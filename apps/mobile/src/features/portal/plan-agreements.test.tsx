import type { PortalPlan, ServiceAgreementClientView } from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { PlanScreen } from "./plan-screen";
import { ME_SUBSCRIBER, TERM, jsonResponse, portalApi } from "./portal.fixtures";
import type * as RouterStub from "./portal.test-router";

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest
    .requireActual<typeof RouterStub>("./portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href), replace: jest.fn(), back: jest.fn() }),
);

const DESIGN_ID = "018f0000-0000-7000-8000-0000000000d5";
const HOTEL_ID = "018f0000-0000-7000-8000-0000000000d6";
const ENQUIRY_ID = "018f0000-0000-7000-8000-0000000000e1";
const STAMP = "2026-11-01T10:00:00.000Z";
const PLAN: PortalPlan = { current: TERM, next: null, renewable: false };

function agreement(overrides: Partial<ServiceAgreementClientView>): ServiceAgreementClientView {
  return {
    id: DESIGN_ID,
    serviceKey: "design",
    serviceName: "Design",
    category: "design",
    hotelEnquiryId: null,
    projectId: null,
    scopeText: "Décor concept, mood boards and two revisions",
    fee: { minor: 15_000_000, currency: "INR" },
    feeStructure: "milestones",
    termsVersion: null,
    status: "sent",
    acceptedAt: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

const HOTEL = agreement({
  id: HOTEL_ID,
  serviceKey: "negotiation",
  serviceName: "Rate negotiation",
  category: "hotel_assistance",
  hotelEnquiryId: ENQUIRY_ID,
  status: "active",
});

function api(items: readonly ServiceAgreementClientView[], accepted: unknown[] = []) {
  return portalApi(ME_SUBSCRIBER, {
    "GET /crm/portal/plan": () => jsonResponse({ data: PLAN }),
    "GET /crm/portal/service-agreements": () => jsonResponse({ data: { items, nextCursor: null } }),
    [`POST /crm/portal/service-agreements/${DESIGN_ID}/accept`]: () => {
      accepted.push(DESIGN_ID);
      return jsonResponse({ data: agreement({ status: "accepted" }) });
    },
  });
}

describe("Agreements on the client's plan page (CP-11, D-240)", () => {
  beforeEach(() => mockPush.mockClear());

  it("lists every agreement sent, and accepts one with no hotel request", async () => {
    const accepted: unknown[] = [];
    await renderWithApi(<PlanScreen />, api([agreement({}), HOTEL], accepted));
    const section = await screen.findByTestId("plan-agreements");
    expect(within(section).getByText("Design")).toBeOnTheScreen();
    expect(within(section).getByText("Rate negotiation")).toBeOnTheScreen();
    await fireEvent.press(within(section).getByTestId("agreement-terms"));
    await fireEvent.press(within(section).getByRole("button", { name: "Accept agreement" }));
    await waitFor(() => expect(accepted).toEqual([DESIGN_ID]));
  });

  it("leads from an agreement raised on a hotel request back to that request", async () => {
    await renderWithApi(<PlanScreen />, api([HOTEL]));
    await fireEvent.press(await screen.findByTestId(`plan-agreement-request-${HOTEL_ID}`));
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY_ID}`);
  });

  it("shows no section until AMPM sends an agreement", async () => {
    await renderWithApi(<PlanScreen />, api([]));
    expect(await screen.findByText("Hotel Discovery, until 10 January 2027")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-agreements")).toBeNull();
  });
});
