import { uiCopy } from "@ampm/ui";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { LeadDetailScreen } from "./lead-detail-screen";
import {
  ACCOUNT_ID,
  CONVERTED_AT,
  LEAD_ID,
  SECOND_LEAD_ID,
  STAFF_USER_ID,
  activityFixture,
  failure,
  leadDetailFetch,
  leadFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffMeFixture,
  type FetchFn,
} from "./sales.test-utils";

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: mockBack,
    canGoBack: () => true,
    replace: mockReplace,
    push: mockPush,
  }),
}));

// The window's width picks the layout; lead-detail-desktop.test.tsx resizes it mid-task.
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const LEAD_PATH = `/crm/leads/${LEAD_ID}`;

type Routes = Parameters<typeof routedFetch>[0];

const detailFetch = leadDetailFetch;

async function renderDetail(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<LeadDetailScreen leadId={LEAD_ID} />, fetchImpl);
}

beforeEach(() => {
  mockWindow.width = 390;
  mockBack.mockClear();
  mockReplace.mockClear();
  mockPush.mockClear();
  setToday("2026-12-21T06:30:00.000Z");
});

describe("LeadDetailScreen", () => {
  it("shows the loading skeleton under a header that can go back", async () => {
    await renderDetail(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("lead-loading")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Leads" }));
    expect(mockBack).toHaveBeenCalled();
  });

  it("heads the lead with who, how far they are, when they came and the ways to reach them", async () => {
    await renderDetail(detailFetch(leadFixture()));
    const header = within(await screen.findByTestId("lead-header"));
    expect(await header.findByText("Rohit Malhotra")).toBeOnTheScreen();
    expect(header.getByText("New, came in 1 November")).toBeOnTheScreen();
    expect(header.getByTestId("lead-contact-call")).toBeOnTheScreen();
    expect(header.getByTestId("lead-contact-whatsapp")).toBeOnTheScreen();
    // What to do next has a card of its own, with the invitation on it.
    expect(header.queryByTestId("lead-invite-open")).toBeNull();
    const next = within(await screen.findByTestId("lead-banner"));
    expect(next.getByTestId("lead-invite-open")).toBeOnTheScreen();
  });

  it("says what they want: where, when, how many, and what brought them", async () => {
    await renderDetail(detailFetch(leadFixture()));
    const wishes = within(await screen.findByTestId("lead-wishes"));
    expect(wishes.getByLabelText("Where: Udaipur or Goa")).toBeOnTheScreen();
    expect(wishes.getByLabelText("When: 12 to 14 December 2027")).toBeOnTheScreen();
    expect(wishes.getByLabelText("Guests: About 250")).toBeOnTheScreen();
    expect(wishes.getByLabelText("Asked for: Lakeside venue for three functions.")).toBeTruthy();
    expect(wishes.getByLabelText("Found us through: Instagram")).toBeOnTheScreen();
    expect(wishes.getByLabelText("Came in: 1 November 2026")).toBeOnTheScreen();
  });

  it("marks the stage the lead is at", async () => {
    await renderDetail(detailFetch(leadFixture({ status: "demo_offered" })));
    // On a phone the stage's name stands over bars that carry none.
    const stages = within(await screen.findByTestId("lead-stages"));
    expect(stages.getAllByText("Demo offered")).not.toHaveLength(0);
    expect(within(screen.getByTestId("lead-demo")).getByText("Offered")).toBeOnTheScreen();
  });

  it("keeps who they are, and their demo, on panels of their own", async () => {
    await renderDetail(detailFetch(leadFixture()));
    const contact = within(await screen.findByTestId("lead-contact"));
    expect(contact.getByText("About Rohit")).toBeOnTheScreen();
    expect(contact.getByLabelText("Email: rohit@example.com")).toBeOnTheScreen();
    expect(contact.getByLabelText("Mobile: +91 99110 23344")).toBeOnTheScreen();
    expect(contact.getByLabelText("News from us: Said no")).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("lead-demo")).getByText(/They asked for a demo\./),
    ).toBeTruthy();
  });

  it("offers no invitation to a role that cannot open accounts", async () => {
    await renderDetail(detailFetch(leadFixture(), { "/me": () => ok(staffMeFixture(["HT"])) }));
    expect(await screen.findByTestId("lead-contact")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-invite-open")).toBeNull();
  });

  it("shows a lead that joined as done, and opens its client account", async () => {
    const lead = leadFixture({
      status: "converted",
      convertedAccountId: ACCOUNT_ID,
      convertedAt: CONVERTED_AT,
    });
    await renderDetail(detailFetch(lead));
    expect(await screen.findByText("They’ve joined")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-invite-open")).toBeNull();
    await fireEvent.press(screen.getByText("Open the client account"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/leads/accounts/[accountId]",
      params: { accountId: ACCOUNT_ID },
    });
  });

  it("explains a closed lead with its reason", async () => {
    const lead = leadFixture({ status: "closed", closedReason: "Chose another planner." });
    await renderDetail(detailFetch(lead));
    expect(await screen.findByText("This lead is closed")).toBeOnTheScreen();
    expect(screen.getByText("Chose another planner.")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-invite-open")).toBeNull();
  });

  it("leads from a merged lead to the one it joined", async () => {
    const lead = leadFixture({
      status: "closed",
      closedReason: "merged",
      duplicateOfLeadId: SECOND_LEAD_ID,
    });
    await renderDetail(detailFetch(lead));
    expect(await screen.findByText("Merged into another lead")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Open that lead"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/leads/[id]",
      params: { id: SECOND_LEAD_ID },
    });
  });

  it("says what has happened, newest first, back to where they came from", async () => {
    const items = [
      activityFixture({ occurredAt: new Date(2026, 10, 2, 11, 30).toISOString() }),
      activityFixture({
        id: "018f0000-0000-7000-8000-0000000003ad",
        activityType: "note",
        summary: null,
      }),
    ];
    await renderDetail(
      detailFetch(leadFixture(), { [`${LEAD_PATH}/activities`]: () => ok({ items }) }),
    );
    // The panel renders before its activities load: wait for the first one.
    const timeline = within(await screen.findByTestId("lead-activity"));
    expect(
      await timeline.findByText("Call. Wedding in December 2027, about 250 guests."),
    ).toBeOnTheScreen();
    expect(timeline.getByText("2 November, 11:30")).toBeOnTheScreen();
    expect(timeline.getByText("Note")).toBeOnTheScreen();
    const last = timeline.getAllByRole("listitem").at(-1);
    expect(last?.props.accessibilityLabel).toMatch(
      /^3\. 1 November, .*Came to us through Instagram/,
    );
  });

  it("adds a note and sends it to the server", async () => {
    mockWindow.width = 1280;
    const bodies: unknown[] = [];
    const routes: Routes = {
      [`${LEAD_PATH}/activities`]: (init) => {
        if (init?.method === "POST") {
          bodies.push(JSON.parse(String(init.body)));
          return ok(activityFixture());
        }
        return ok({ items: [] });
      },
    };
    await renderDetail(detailFetch(leadFixture(), routes));
    await fireEvent.press(await screen.findByTestId("lead-activity-add"));
    const sheet = within(await screen.findByTestId("lead-activity-sheet"));
    await fireEvent.press(sheet.getByText("WhatsApp"));
    await fireEvent.press(screen.getByTestId("lead-activity-submit"));
    expect(await screen.findByText("Note added")).toBeOnTheScreen();
    expect(bodies).toEqual([{ activityType: "whatsapp" }]);
  });

  it("moves an owned lead on one stage", async () => {
    const owned = leadFixture({ ownerUserId: STAFF_USER_ID, ownerName: "Sameer Sales" });
    const bodies: unknown[] = [];
    const routes: Routes = {
      [LEAD_PATH]: (init) => {
        if (init?.method === "PATCH") {
          bodies.push(JSON.parse(String(init.body)));
          return ok({ ...owned, status: "contacted" });
        }
        return ok(owned);
      },
    };
    await renderDetail(detailFetch(owned, routes));
    await fireEvent.press(await screen.findByText("Move to contacted"));
    expect(await screen.findByText("Moved to Contacted")).toBeOnTheScreen();
    expect(bodies).toEqual([{ status: "contacted" }]);
  });

  it("keeps an unowned lead at New and says it needs someone first", async () => {
    // The server refuses a move past `new` without an owner, so the way on waits for one.
    await renderDetail(detailFetch(leadFixture()));
    expect(await screen.findByTestId("lead-advance-needs-owner")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-advance")).toBeNull();
    expect(await screen.findByTestId("lead-assign-me")).toBeOnTheScreen();
  });

  it.each([["lead-assign-me"], ["lead-banner-take"]])(
    "gives the unowned lead to the signed-in salesperson (%s)",
    async (button) => {
      const bodies: unknown[] = [];
      const routes: Routes = {
        [`${LEAD_PATH}/owner`]: (init) => {
          bodies.push(JSON.parse(String(init?.body)));
          return ok(leadFixture({ ownerUserId: STAFF_USER_ID, ownerName: "Sameer Sales" }));
        },
      };
      await renderDetail(detailFetch(leadFixture(), routes));
      await fireEvent.press(await screen.findByTestId(button));
      expect(await screen.findByText("You look after this lead now")).toBeOnTheScreen();
      expect(bodies).toEqual([{ ownerUserId: STAFF_USER_ID }]);
    },
  );

  it.each([
    ["2026-12-19T05:00:00.000Z", "The call was due 19 December"],
    ["2026-12-21T10:00:00.000Z", "Call Rohit today"],
  ])("puts a due call (%s) first, and opens the note it is answered with", async (due, title) => {
    const lead = leadFixture({
      status: "contacted",
      ownerUserId: STAFF_USER_ID,
      ownerName: "Sameer Sales",
      nextFollowUpAt: due,
    });
    await renderDetail(detailFetch(lead));
    const banner = within(await screen.findByTestId("lead-banner"));
    expect(banner.getByText(title)).toBeOnTheScreen();
    await fireEvent.press(banner.getByTestId("lead-banner-note"));
    expect(await screen.findByTestId("lead-activity-sheet")).toBeOnTheScreen();
  });

  it("says the call that is planned, with the invitation first", async () => {
    const lead = leadFixture({
      ownerUserId: STAFF_USER_ID,
      ownerName: "Sameer Sales",
      nextFollowUpAt: "2026-12-24T10:00:00.000Z",
    });
    await renderDetail(detailFetch(lead));
    const next = within(await screen.findByTestId("lead-banner"));
    expect(next.getByText("Call Rohit on 24 December")).toBeOnTheScreen();
    const [first] = next.getAllByRole("button");
    expect(first).toHaveProp("testID", "lead-invite-open");
  });

  it("hides the working actions once a lead has joined", async () => {
    const lead = leadFixture({
      status: "converted",
      convertedAccountId: ACCOUNT_ID,
      convertedAt: CONVERTED_AT,
    });
    await renderDetail(detailFetch(lead));
    expect(await screen.findByText("They’ve joined")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-manage")).toBeNull();
    expect(screen.queryByTestId("lead-activity-add")).toBeNull();
  });
});

describe("LeadDetailScreen states", () => {
  it("shows the not-found state when the lead is gone or out of reach", async () => {
    await renderDetail(routedFetch({}));
    expect(await screen.findByText("Lead not found")).toBeOnTheScreen();
  });

  it("shows the offline state on a network failure", async () => {
    await renderDetail(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderDetail(routedFetch({ [LEAD_PATH]: () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to view this lead")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });
});
