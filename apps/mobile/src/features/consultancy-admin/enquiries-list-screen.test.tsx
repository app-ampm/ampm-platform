import type { ReactNode } from "react";
import { Text } from "react-native";

import type { HotelEnquiryAssigneeFilter, HotelEnquiryStage } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  ENQUIRY_ID,
  SECOND_ENQUIRY_ID,
  enquiryFixture,
  failure,
  ok,
  page,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./consultancy-admin.test-utils";
import { StaffEnquiriesListScreen } from "./enquiries-list-screen";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockSetParams = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: mockReplace,
    push: mockPush,
    setParams: mockSetParams,
  }),
}));

const LIST = "GET /consultancy-admin/enquiries";
const PIPELINE = "GET /consultancy-admin/enquiries/pipeline";
const DASHBOARD = "GET /dashboard";

/**
 * A new enquiry nobody holds yet; a held one waiting on the hotel, its second proposal with the
 * client; and a draft that is not open, whose account's name did not come back.
 */
function queue() {
  return [
    enquiryFixture(),
    enquiryFixture({
      id: SECOND_ENQUIRY_ID,
      status: "awaiting_hotel",
      functionsSummary: null,
      accountName: "Kapoor family",
      hotelName: "Rose Fort Palace",
      assignedUserId: "018f0000-0000-7000-8000-00000000cafe",
      assignedUserName: "Meera Iyer",
      dateFrom: "2027-02-28",
      dateTo: "2027-03-02",
      guestEstimate: 1,
      latestProposal: {
        id: "018f0000-0000-7000-8000-0000000008d1",
        versionNumber: 2,
        status: "shared",
      },
    }),
    enquiryFixture({
      id: "018f0000-0000-7000-8000-0000000004e3",
      status: "draft",
      functionsSummary: "Engagement lunch",
      accountName: null,
      submittedAt: null,
    }),
  ];
}

async function renderList(
  fetchImpl: FetchFn,
  tabBar?: ReactNode,
  stage: HotelEnquiryStage | null = null,
  assignee: HotelEnquiryAssigneeFilter | null = null,
): Promise<void> {
  await renderWithApi(
    <StaffEnquiriesListScreen tabBar={tabBar} stage={stage} assignee={assignee} />,
    fetchImpl,
  );
}

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
  mockSetParams.mockClear();
  // Three days after the fixtures were sent, so "Waiting 3 days" says the same whenever this runs.
  setToday("2026-11-06T09:12:00.000Z");
});

afterEach(() => jest.useRealTimers());

describe("StaffEnquiriesListScreen", () => {
  it("shows the loading cards while the queue is pending", async () => {
    await renderList(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("staff-enquiries-loading")).toBeOnTheScreen();
    expect(screen.getByText("Hotel requests")).toBeOnTheScreen();
  });

  it("lists the enquiries as cards: the hotel, who asked, the stay, and where it stands", async () => {
    await renderList(routedFetch({ [LIST]: () => page(queue()) }));
    const fresh = await screen.findByTestId(`enquiry-card-${ENQUIRY_ID}`);
    expect(within(fresh).getByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(within(fresh).getByText("Ananya Sharma")).toBeOnTheScreen();
    expect(within(fresh).getByText("12 to 14 February 2027, 300 guests")).toBeOnTheScreen();
    expect(within(fresh).getByText("Waiting 3 days")).toBeOnTheScreen();
    expect(within(fresh).getByText("Unassigned")).toBeOnTheScreen();
    const held = screen.getByTestId(`enquiry-card-${SECOND_ENQUIRY_ID}`);
    expect(within(held).getByText("Kapoor family")).toBeOnTheScreen();
    expect(within(held).getByText("28 February to 2 March 2027, 1 guest")).toBeOnTheScreen();
    expect(within(held).getByText("Proposal 2, sent")).toBeOnTheScreen();
    expect(within(held).getByText("Meera I.")).toBeOnTheScreen();
    // Without the account's name, what is being planned names the card.
    expect(screen.getByText("Engagement lunch")).toBeOnTheScreen();
  });

  it("names each card for screen readers: hotel, client, stay, status, proposal and holder", async () => {
    await renderList(routedFetch({ [LIST]: () => page(queue()) }));
    expect(
      await screen.findByLabelText(
        "The Lake Pavilion, Ananya Sharma, 12 to 14 February 2027, 300 guests, Submitted, Waiting 3 days, Unassigned",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        "Rose Fort Palace, Kapoor family, 28 February to 2 March 2027, 1 guest, Awaiting hotel, Proposal 2, sent, Held by Meera Iyer",
      ),
    ).toBeOnTheScreen();
  });

  it("heads the page with how many wait on AMPM and how many are open, from the whole pipeline", async () => {
    const stages = {
      new: 1,
      with_hotel: 1,
      proposal: 0,
      client_decision: 2,
      confirmed: 4,
      closed: 3,
    };
    const dashboard = {
      leads: null,
      enquiries: { waiting: 2, hotelReplied: 1 },
      hotels: null,
      subscriptions: null,
    };
    await renderList(
      routedFetch({
        [LIST]: () => page(queue()),
        [PIPELINE]: () => ok({ stages, unassignedOpen: 1, mineOpen: 0 }),
        [DASHBOARD]: () => ok(dashboard),
      }),
    );
    expect(
      await screen.findByText("Two to answer, in ivory. Four open, one with nobody on it yet."),
    ).toBeOnTheScreen();
  });

  it("opens the enquiry's page when its card is pressed", async () => {
    await renderList(routedFetch({ [LIST]: () => page(queue()) }));
    await fireEvent.press(await screen.findByText("Ananya Sharma"));
    expect(mockPush).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}`);
  });

  it("shows the stage the address names, each chip counting its stage", async () => {
    const asked: string[] = [];
    const fetchImpl: FetchFn = (input) => {
      const url = String(input);
      asked.push(url);
      if (url.endsWith("/consultancy-admin/enquiries/pipeline"))
        return Promise.resolve(
          ok({
            stages: {
              new: 1,
              with_hotel: 1,
              proposal: 0,
              client_decision: 0,
              confirmed: 0,
              closed: 3,
            },
            unassignedOpen: 1,
            mineOpen: 0,
          }),
        );
      if (url.includes("stage=closed")) return Promise.resolve(page([]));
      return Promise.resolve(page(queue()));
    };
    await renderList(fetchImpl, undefined, "closed");
    expect(await screen.findByText("Nothing at this stage")).toBeOnTheScreen();
    expect(asked.some((url) => url.includes("/consultancy-admin/enquiries?stage=closed"))).toBe(
      true,
    );
    expect(await screen.findByRole("button", { name: /^Closed/ })).toBeSelected();
  });

  it("writes a chosen stage into the address, and clears it with All", async () => {
    await renderList(routedFetch({ [LIST]: () => page(queue()) }));
    await fireEvent.press(await screen.findByRole("button", { name: /^With the hotel/ }));
    expect(mockSetParams).toHaveBeenLastCalledWith({ stage: "with_hotel" });
    await fireEvent.press(screen.getByRole("button", { name: /^All/ }));
    expect(mockSetParams).toHaveBeenLastCalledWith({ stage: undefined });
  });

  it("counts the reader's open enquiries and the unassigned ones on the owner chips", async () => {
    const pipeline = {
      stages: { new: 1, with_hotel: 1, proposal: 0, client_decision: 0, confirmed: 0, closed: 0 },
      unassignedOpen: 4,
      mineOpen: 2,
    };
    await renderList(
      routedFetch({
        [LIST]: () => page(queue()),
        [PIPELINE]: () => ok(pipeline),
      }),
    );
    const owner = await screen.findByTestId("enquiry-assignee-filter");
    expect(await within(owner).findByRole("button", { name: /^Mine.*2/ })).toBeOnTheScreen();
    expect(within(owner).getByRole("button", { name: /^Nobody’s.*4/ })).toBeOnTheScreen();
    expect(within(owner).getByRole("button", { name: /^Everyone/ })).toBeSelected();
  });

  it("writes the owner filter into the address, and clears it with Everyone", async () => {
    await renderList(routedFetch({ [LIST]: () => page(queue()) }));
    await fireEvent.press(await screen.findByTestId("enquiry-assignee-unassigned"));
    expect(mockSetParams).toHaveBeenLastCalledWith({ assignee: "unassigned" });
    await fireEvent.press(screen.getByTestId("enquiry-assignee-all"));
    expect(mockSetParams).toHaveBeenLastCalledWith({ assignee: undefined });
  });

  it("asks for the reader's open enquiries and says so when there are none", async () => {
    const asked: string[] = [];
    const fetchImpl: FetchFn = (input) => {
      asked.push(String(input));
      return Promise.resolve(page([]));
    };
    await renderList(fetchImpl, undefined, "proposal", "me");
    expect(await screen.findByText("Nothing of yours open")).toBeOnTheScreen();
    expect(screen.getByText(/No open enquiry at this stage is assigned to you/)).toBeOnTheScreen();
    expect(asked.some((url) => url.includes("enquiries?stage=proposal&assignee=me"))).toBe(true);
    expect(screen.getByTestId("enquiry-assignee-me")).toBeSelected();
  });

  it("says so when a chosen stage holds more than the page does", async () => {
    await renderList(
      routedFetch({ [LIST]: () => page(queue(), SECOND_ENQUIRY_ID) }),
      undefined,
      "new",
    );
    expect(
      await screen.findByText("These have waited longest. This stage holds more."),
    ).toBeOnTheScreen();
  });

  it("says how to reach the rest while there are more than the page holds", async () => {
    const rest = "These have waited longest. Choose a stage to see the rest.";
    await renderList(routedFetch({ [LIST]: () => page(queue(), SECOND_ENQUIRY_ID) }));
    expect(await screen.findByText(rest)).toBeOnTheScreen();
    await screen.unmount();
    await renderList(routedFetch({ [LIST]: () => page(queue()) }));
    expect(await screen.findByText("Ananya Sharma")).toBeOnTheScreen();
    expect(screen.queryByText(rest)).toBeNull();
  });

  it("shows the empty state, saying what fills the queue", async () => {
    await renderList(routedFetch({ [LIST]: () => page([]) }));
    expect(await screen.findByText("No hotel enquiries yet")).toBeOnTheScreen();
    expect(
      screen.getByText("They arrive here when a client asks AMPM to check a hotel."),
    ).toBeOnTheScreen();
  });

  it("shows the offline state on a network failure", async () => {
    await renderList(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("asks a signed-out reader to sign in", async () => {
    await renderList(routedFetch({ [LIST]: () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to view enquiries")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("tells a role without the grant that the queue is not theirs", async () => {
    await renderList(routedFetch({ [LIST]: () => failure("forbidden", 403) }));
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
  });

  it("shows the retryable error state on a server failure", async () => {
    await renderList(routedFetch({ [LIST]: () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("carries the tab bar the route passes in", async () => {
    await renderList(routedFetch({ [LIST]: () => page([]) }), <Text>Staff tabs</Text>);
    expect(await screen.findByText("Staff tabs")).toBeOnTheScreen();
  });
});
