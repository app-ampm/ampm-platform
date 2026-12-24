import type { BookingMilestoneStaffView, MeResponse } from "@ampm/core";

import { fireEvent, screen, within } from "../../test/render";
import {
  ENQUIRY_ID,
  hotelTeamMeFixture,
  milestoneFixture,
  ok,
  page,
  renderWithApi,
  routedFetch,
} from "./consultancy-admin.test-utils";
import { MilestonesSection } from "./milestones-section";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const WEDDING_ID = "018f0000-0000-7000-8000-0000000e0001";
const CONTRACT_ID = "018f0000-0000-7000-8000-0000000d0002";
const DOCUMENT_ID = "018f0000-0000-7000-8000-0000000009d1";

const step = (overrides: Partial<BookingMilestoneStaffView> = {}) =>
  milestoneFixture({
    milestoneType: "contract_signed",
    amount: null,
    projectId: WEDDING_ID,
    ...overrides,
  });

const hotelTeam = (overrides: Partial<MeResponse> = {}): MeResponse => ({
  ...hotelTeamMeFixture(),
  features: ["weddings"],
  ...overrides,
});

async function renderStep(milestone: BookingMilestoneStaffView, me = hotelTeam()) {
  await renderWithApi(
    <MilestonesSection enquiryId={ENQUIRY_ID} />,
    routedFetch(
      {
        "GET /me": () => ok(me),
        "GET /consultancy-admin/booking-milestones": () => page([milestone]),
      },
      [],
    ),
  );
  const milestones = await screen.findByTestId("milestones");
  await within(milestones).findByText("Contract signed");
  return within(milestones);
}

beforeEach(() => mockPush.mockClear());

describe("the signed contract of a wedding's enquiry (D-324)", () => {
  it("is kept with the wedding, so the step leads there instead of taking a file", async () => {
    const milestones = await renderStep(step());
    await fireEvent.press(
      await milestones.findByRole("link", { name: "Go to the wedding’s contracts" }),
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/contracts",
      params: { projectId: WEDDING_ID },
    });
    expect(milestones.queryByRole("button", { name: "Attach signed contract" })).toBeNull();
    expect(milestones.queryByRole("button", { name: /^Done/ })).toBeNull();
  });

  it("opens the contract that marked it done", async () => {
    const milestones = await renderStep(step({ status: "done", contractId: CONTRACT_ID }));
    expect(milestones.getByText("Contract attached")).toBeOnTheScreen();
    await fireEvent.press(await milestones.findByRole("link", { name: "Open the contract" }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/contracts/[contractId]",
      params: { projectId: WEDDING_ID, contractId: CONTRACT_ID },
    });
  });

  it("still opens a file attached before the enquiry joined the wedding", async () => {
    const milestones = await renderStep(step({ status: "done", documentId: DOCUMENT_ID }));
    expect(await milestones.findByRole("button", { name: "View contract" })).toBeOnTheScreen();
    expect(milestones.queryByTestId("milestone-wedding-contract")).toBeNull();
  });

  it.each<[string, BookingMilestoneStaffView, MeResponse]>([
    ["of no wedding", step({ projectId: null }), hotelTeam()],
    ["while weddings are switched off", step(), hotelTeam({ features: [] })],
  ])("takes the file itself %s", async (_, milestone, me) => {
    const milestones = await renderStep(milestone, me);
    expect(
      await milestones.findByRole("button", { name: "Attach signed contract" }),
    ).toBeOnTheScreen();
    expect(milestones.queryByTestId("milestone-wedding-contract")).toBeNull();
  });
});
