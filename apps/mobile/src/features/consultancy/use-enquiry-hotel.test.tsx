import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { screen, within } from "../../test/render";
import { ENDED_PLAN, ME_ENDED } from "../portal/portal.fixtures";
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
  type FakeCall,
  type FakeResponse,
} from "./consultancy.fixtures";
import { ProposalAcceptScreen } from "./proposal-accept-screen";
import { ProposalScreen } from "./proposal-screen";
import { RequestDetailScreen } from "./request-detail-screen";
import { RequestsListScreen } from "./requests-list-screen";

/*
 * What a client calls the hotel of their enquiry. Once their plan has ended every hotel's page is a 404 to
 * them, so the name comes with the enquiry, whether or not they ever saved the hotel (D-312).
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

const HOTEL_ROUTE = `GET /hotels/${HOTEL_ID}`;
const NAME = "The Lake Pavilion";
const OTHER_NAME = "The Amber Court";
const WIDTHS = [
  ["on a phone", 390],
  ["at a desk", 1440],
] as const;

/** They saved nothing: every hotel here is one they only asked about. */
const endedApi = (
  extra: Readonly<Record<string, FakeResponse>> = {},
  calls?: FakeCall[],
): typeof fetch =>
  enquiryDetailApi(
    {
      "GET /me": ok(ME_ENDED),
      "GET /crm/portal/plan": ok(ENDED_PLAN),
      [HOTEL_ROUTE]: fail(404, "not_found"),
      "GET /hotels/saved": ok(page([])),
      "GET /consultancy/enquiries": ok(page([ENQUIRY, CLOSED_ENQUIRY])),
      [`GET /consultancy/proposals/${PROPOSAL_ID}`]: ok(SHARED_PROPOSAL),
      [`GET /consultancy/proposals/${PROPOSAL_ID}/comments`]: ok(page([])),
      ...extra,
    },
    calls,
  );

beforeEach(() => {
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("the hotel's picture for a client whose plan has ended", () => {
  const hidden = { includeHiddenElements: true } as const;

  it.each(WIDTHS)(
    "is a plain panel in the list, not a block that loads for ever, %s",
    async (_, width) => {
      mockWindow.width = width;
      await renderWithApi(<RequestsListScreen />, endedApi());
      const row = within(await screen.findByTestId(`request-${ENQUIRY_ID}`));
      expect(await row.findByTestId("photo-panel", hidden)).toBeOnTheScreen();
      expect(row.queryByTestId("enquiry-picture-loading", hidden)).toBeNull();
      // The panel only repeats the name the row says, so it is not read out.
      expect(row.queryByRole("image")).toBeNull();
    },
  );

  it.each(WIDTHS)(
    "leaves a booked hotel's page to its name, with nothing that loads for ever, %s",
    async (_, width) => {
      mockWindow.width = width;
      const booked = ok({ ...ENQUIRY_DETAIL, status: "confirmed" });
      const api = endedApi({ [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: booked });
      await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, api);
      expect(await screen.findByText(`${NAME} is booked`)).toBeOnTheScreen();
      expect(screen.queryByTestId("enquiry-picture-loading", hidden)).toBeNull();
    },
  );

  it("is still a loading block while the hotel is on its way", async () => {
    const never = new Promise<Response>(() => undefined);
    const api = endedApi();
    const waiting: typeof fetch = (input, init) =>
      String(input instanceof Request ? input.url : input).endsWith(`/hotels/${HOTEL_ID}`)
        ? never
        : api(input, init);
    await renderWithApi(<RequestsListScreen />, waiting);
    const row = within(await screen.findByTestId(`request-${ENQUIRY_ID}`));
    expect(await row.findByTestId("enquiry-picture-loading", hidden)).toBeOnTheScreen();
    expect(row.queryByTestId("photo-panel", hidden)).toBeNull();
  });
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

  it("is a general one where the hotel's record is gone", async () => {
    const gone = { ...ENQUIRY, hotelName: null };
    const list = { "GET /consultancy/enquiries": ok(page([gone])) };
    await renderWithApi(<RequestsListScreen />, endedApi(list));
    expect(await screen.findByText("Your hotel")).toBeOnTheScreen();
  });

  it("needs no request for the hotel to head the proposal", async () => {
    const calls: FakeCall[] = [];
    await renderWithApi(<ProposalScreen proposalId={PROPOSAL_ID} />, endedApi({}, calls));
    expect(await screen.findByText(NAME)).toBeOnTheScreen();
    expect(calls.map((call) => call.route)).not.toContain(HOTEL_ROUTE);
  });
});
