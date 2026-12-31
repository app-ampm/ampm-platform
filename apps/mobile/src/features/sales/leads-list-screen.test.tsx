import type { ReactNode } from "react";
import { Text } from "react-native";

import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import { LeadsListScreen } from "./leads-list-screen";
import {
  LEAD_ID,
  SECOND_LEAD_ID,
  THIRD_LEAD_ID,
  failure,
  leadFixture,
  leadsFetch,
  ok,
  pipelineFixture,
  pipelineWithClosed,
  renderWithApi,
  routedFetch,
  staffMeFixture,
  type FetchFn,
} from "./sales.test-utils";

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: mockReplace,
    push: mockPush,
    setParams: jest.fn(),
  }),
  // The shared Link renders Expo Router's with `asChild`: the pressable it wraps is what shows.
  Link: ({ children }: { readonly children: ReactNode }) => children,
}));

// Below 768 the leads are read one stage at a time; leads-board-screen.test.tsx has the board and list.
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 900, scale: 2, fontScale: 1 }),
}));

/** Whether a chip reads as on: react-native-web's aria-pressed and the native selected state agree. */
const isOn = (testID: string): boolean =>
  screen.getByTestId(testID).props.accessibilityState?.selected === true;

/** Page 1 (the pipeline, more waiting) then page 2 (one more lead, the end) by cursor; answers /me too. */
const paginatedLeadsFetch = (): FetchFn => (input) => {
  const url = new URL(String(input));
  if (url.pathname === "/me") return Promise.resolve(ok(staffMeFixture(["SM"])));
  const cursor = url.searchParams.get("cursor");
  return Promise.resolve(
    ok(
      cursor
        ? { items: [leadFixture({ id: THIRD_LEAD_ID, name: "Priya Nair" })], nextCursor: null }
        : { items: pipelineFixture(), nextCursor: "cursor-2" },
    ),
  );
};

async function renderList(fetchImpl: FetchFn, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<LeadsListScreen tabBar={tabBar} />, fetchImpl);
}

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
});

/** Opens a stage on a phone, by its chip. */
const openStage = async (status: string): Promise<void> => {
  await fireEvent.press(await screen.findByTestId(`leads-stage-${status}`));
};

describe("LeadsListScreen on a phone (Team-Leads)", () => {
  it("shows skeletons while the leads load", async () => {
    await renderList(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("leads-loading")).toBeOnTheScreen();
    expect(screen.getByText("Leads")).toBeOnTheScreen();
  });

  it("counts the open leads and opens on the stage to start with, its plans and signals told", async () => {
    await renderList(leadsFetch(pipelineFixture()));
    expect(await screen.findByText("Rohit Malhotra")).toBeOnTheScreen();
    expect(screen.getByText("1 lead")).toBeOnTheScreen();
    expect(isOn("leads-stage-new")).toBe(true);
    const card = screen.getByTestId(`lead-row-${LEAD_ID}`);
    // It answers the pointer, in a narrow window on a computer.
    expect(card).toHaveProp("className", expect.stringContaining("web:hover:bg-primary/5"));
    const row = within(card);
    expect(row.getByText("Udaipur or Goa, December 2027, 250 guests")).toBeOnTheScreen();
    expect(row.getByText("Give it to someone")).toBeOnTheScreen();
    expect(row.getByText("Came in today")).toBeOnTheScreen();
    expect(row.getByText("Asked for a demo")).toBeOnTheScreen();
    expect(row.getByText("Maybe a duplicate")).toBeOnTheScreen();
    expect(screen.getByTestId(`lead-${LEAD_ID}-call`)).toBeOnTheScreen();
    expect(screen.getByTestId(`lead-${LEAD_ID}-whatsapp`)).toBeOnTheScreen();
  });

  it("shows who comes next under the stage, and opens a stage from its chip", async () => {
    await renderList(leadsFetch(pipelineWithClosed()));
    expect(await screen.findByText("Next stage, joined")).toBeOnTheScreen();
    expect(screen.getByTestId(`lead-row-${SECOND_LEAD_ID}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`lead-${SECOND_LEAD_ID}-call`)).toBeNull();
    expect(screen.queryByText("Priya Nair")).toBeNull();
    await openStage("closed");
    expect(screen.getByText("Priya Nair")).toBeOnTheScreen();
    expect(screen.queryByText("Rohit Malhotra")).toBeNull();
  });

  it("has a chip only for a stage that holds leads, and no board, list or filters open", async () => {
    await renderList(leadsFetch(pipelineWithClosed()));
    await screen.findByTestId("leads-stages");
    const chips = screen
      .getAllByTestId(/^leads-stage-(?!.*-pill$)/)
      .map((chip) => chip.props.testID);
    expect(chips).toEqual(["leads-stage-new", "leads-stage-converted", "leads-stage-closed"]);
    expect(screen.queryByTestId("leads-view")).toBeNull();
    expect(screen.queryByTestId("leads-filter-row")).toBeNull();
    expect(screen.queryByTestId("leads-board")).toBeNull();
  });

  it("opens the search from its button, and clears it when closed", async () => {
    await renderList(leadsFetch(pipelineFixture()));
    await screen.findByText("Rohit Malhotra");
    expect(screen.queryByTestId("leads-search")).toBeNull();
    await fireEvent.press(screen.getByTestId("leads-search-toggle"));
    expect(screen.getByTestId("leads-search")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Close the search"));
    expect(screen.queryByTestId("leads-search")).toBeNull();
  });

  it("opens a lead's detail from its row", async () => {
    await renderList(leadsFetch(pipelineFixture()));
    await fireEvent.press(await screen.findByTestId(`lead-row-${SECOND_LEAD_ID}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/leads/[id]",
      params: { id: SECOND_LEAD_ID },
    });
  });

  it("marks the open count as a floor while more pages wait, and counts no view", async () => {
    await renderList(leadsFetch(pipelineFixture(), SECOND_LEAD_ID));
    expect(await screen.findByText("1+ leads")).toBeOnTheScreen();
    expect(screen.getByLabelText("Everyone")).toBeOnTheScreen();
  });

  it("keeps the app's tab bar", async () => {
    await renderList(leadsFetch(pipelineFixture()), <Text testID="app-tab-bar">Tabs</Text>);
    expect(await screen.findByText("Rohit Malhotra")).toBeOnTheScreen();
    expect(screen.getByTestId("app-tab-bar")).toBeOnTheScreen();
  });

  it("loads the next page from the footer, appends it, and hides the footer at the end", async () => {
    await renderList(paginatedLeadsFetch());
    expect(await screen.findByText("Rohit Malhotra")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("leads-load-more"));
    // The second page's lead appears, the first page is kept, and there is nothing left to load.
    expect(await screen.findByText("Priya Nair")).toBeOnTheScreen();
    expect(screen.getByText("Rohit Malhotra")).toBeOnTheScreen();
    expect(screen.queryByTestId("leads-load-more")).toBeNull();
  });

  it("keeps the loaded leads when Load more fails, and retries from the footer", async () => {
    let pageTwoAttempts = 0;
    const flaky: FetchFn = (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/me") return Promise.resolve(ok(staffMeFixture(["SM"])));
      if (!url.searchParams.get("cursor")) {
        return Promise.resolve(ok({ items: pipelineFixture(), nextCursor: "cursor-2" }));
      }
      pageTwoAttempts += 1;
      return pageTwoAttempts === 1
        ? Promise.resolve(failure("internal", 500))
        : Promise.resolve(
            ok({
              items: [leadFixture({ id: THIRD_LEAD_ID, name: "Priya Nair" })],
              nextCursor: null,
            }),
          );
    };
    await renderList(flaky);
    expect(await screen.findByText("Rohit Malhotra")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("leads-load-more"));
    // The page-2 failure does NOT wipe the list: page 1 stays and the footer offers a retry.
    expect(await screen.findByText("Couldn't load more. Tap to try again")).toBeOnTheScreen();
    expect(screen.getByText("Rohit Malhotra")).toBeOnTheScreen();
    // Retrying from the footer succeeds and appends page 2.
    await fireEvent.press(screen.getByTestId("leads-load-more"));
    expect(await screen.findByText("Priya Nair")).toBeOnTheScreen();
    expect(screen.queryByTestId("leads-load-more")).toBeNull();
  });
});

describe("LeadsListScreen states", () => {
  it("says where leads come from when there are none yet", async () => {
    await renderList(leadsFetch([]));
    expect(await screen.findByText("No enquiries yet")).toBeOnTheScreen();
    expect(screen.getByText("0 leads")).toBeOnTheScreen();
  });

  it("shows the offline state on a network failure", async () => {
    await renderList(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("shows the error state with a retry when the API fails", async () => {
    await renderList(routedFetch({ "/crm/leads": () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderList(routedFetch({ "/crm/leads": () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to view leads")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });
});
