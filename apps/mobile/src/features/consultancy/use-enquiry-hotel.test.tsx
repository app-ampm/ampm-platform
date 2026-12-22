import { hotelFixture, savedFixture } from "../hotels/hotels.test-utils";
import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { screen, within } from "../../test/render";
import { ENDED_PLAN, ME_ENDED, ME_SUBSCRIBER } from "../portal/portal.fixtures";
import {
  CLOSED_ENQUIRY,
  CLOSED_ENQUIRY_ID,
  ENQUIRY,
  ENQUIRY_ID,
  enquiryDetailApi,
  fail,
  HOTEL_ID,
  ok,
  OTHER_HOTEL_ID,
  page,
  PROPOSAL_ID,
  SHARED_PROPOSAL,
  type FakeCall,
  type FakeResponse,
} from "./consultancy.fixtures";
import { ProposalAcceptScreen } from "./proposal-accept-screen";
import { ProposalScreen } from "./proposal-screen";
import { RequestDetailScreen } from "./request-detail-screen";
import { RequestsListScreen } from "./requests-list-screen";

/*
 * What a client calls the hotel of their enquiry. Once their plan has ended every hotel's page is a 404 to
 * them, and what they keep is the names of the hotels they saved (permission-matrix §3).
 */

jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
    dismissTo: jest.fn(),
    canGoBack: () => true,
  }),
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const SAVED_ROUTE = "GET /hotels/saved";
const NAME = "The Lake Pavilion";
const OTHER_NAME = "The Amber Court";
const WIDTHS = [
  ["on a phone", 390],
  ["at a desk", 1440],
] as const;

const SAVED = [
  savedFixture(hotelFixture({ id: HOTEL_ID, name: NAME }), "018f0000-0000-7000-8000-0000000005b1"),
  savedFixture(
    hotelFixture({ id: OTHER_HOTEL_ID, name: OTHER_NAME }),
    "018f0000-0000-7000-8000-0000000005b2",
  ),
];

const endedApi = (extra: Readonly<Record<string, FakeResponse>> = {}): typeof fetch =>
  enquiryDetailApi({
    "GET /me": ok(ME_ENDED),
    "GET /crm/portal/plan": ok(ENDED_PLAN),
    [`GET /hotels/${HOTEL_ID}`]: fail(404, "not_found"),
    [SAVED_ROUTE]: ok(page(SAVED)),
    "GET /consultancy/enquiries": ok(page([ENQUIRY, CLOSED_ENQUIRY])),
    [`GET /consultancy/proposals/${PROPOSAL_ID}`]: ok(SHARED_PROPOSAL),
    [`GET /consultancy/proposals/${PROPOSAL_ID}/comments`]: ok(page([])),
    ...extra,
  });

beforeEach(() => {
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("the hotel's name for a client whose plan has ended", () => {
  it.each(WIDTHS)("tells their enquiries apart in the list, %s", async (_, width) => {
    mockWindow.width = width;
    await renderWithApi(<RequestsListScreen />, endedApi());
    const first = within(await screen.findByTestId(`request-${ENQUIRY_ID}`));
    expect(await first.findByText(NAME)).toBeOnTheScreen();
    const second = within(screen.getByTestId(`request-${CLOSED_ENQUIRY_ID}`));
    expect(await second.findByText(OTHER_NAME)).toBeOnTheScreen();
    expect(screen.queryByText("Your hotel")).toBeNull();
  });

  it.each(WIDTHS)("heads the enquiry, %s", async (_, width) => {
    mockWindow.width = width;
    await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, endedApi());
    expect(await screen.findByText(NAME)).toBeOnTheScreen();
    expect(screen.queryByText("Your hotel")).toBeNull();
  });

  it.each(WIDTHS)("heads the proposal, %s", async (_, width) => {
    mockWindow.width = width;
    await renderWithApi(<ProposalScreen proposalId={PROPOSAL_ID} />, endedApi());
    expect(await screen.findByText(NAME)).toBeOnTheScreen();
    expect(screen.queryByText("Your hotel")).toBeNull();
  });

  it.each(WIDTHS)("says whose proposal can't be answered, %s", async (_, width) => {
    mockWindow.width = width;
    await renderWithApi(<ProposalAcceptScreen proposalId={PROPOSAL_ID} />, endedApi());
    const closed = within(await screen.findByTestId("accept-closed"));
    expect(await closed.findByText(NAME)).toBeOnTheScreen();
  });

  it("stays unsaid for a hotel they never saved, which is not theirs to read", async () => {
    await renderWithApi(<RequestsListScreen />, endedApi({ [SAVED_ROUTE]: ok(page([SAVED[0]])) }));
    expect(await screen.findByText(NAME)).toBeOnTheScreen();
    const never = within(screen.getByTestId(`request-${CLOSED_ENQUIRY_ID}`));
    expect(never.getByText("Your hotel")).toBeOnTheScreen();
  });
});

it("asks for no saved hotels while the hotel itself can be read", async () => {
  const calls: FakeCall[] = [];
  const api = enquiryDetailApi(
    { "GET /me": ok(ME_SUBSCRIBER), [SAVED_ROUTE]: ok(page(SAVED)) },
    calls,
  );
  await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, api);
  expect(await screen.findByText(NAME)).toBeOnTheScreen();
  expect(calls.map((call) => call.route)).not.toContain(SAVED_ROUTE);
});
