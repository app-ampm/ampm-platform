import type { ReactNode } from "react";

import { failure, type FetchFn, type Route } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { openAt, resizeTo } from "../../test/sized-window";
import type * as SizedWindow from "../../test/sized-window";
import { GONE, id, LEADS, openLeads, shown } from "./leads-page.test-utils";
import { LeadsScreen } from "./leads-screen";
import { ok, renderWithApi, STAFF_USER_ID, staffMeFixture } from "./sales.test-utils";

/* The leads in the team's new look (D-358): a table and one row of tools at a desk, whom to call on a phone
   (leads-phone-page.test.tsx). */

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  Link: ({ children }: { readonly children: ReactNode }) => children,
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const table = () => within(screen.getByTestId("leads-table"));

beforeEach(() => {
  openAt(1440);
  Object.values(mockRouter).forEach((move) => move.mockClear());
});

const PHONE = 390;

describe("at a desk", () => {
  it("has whoever needs something first in the table, and leaves the closed ones out", async () => {
    await openLeads();
    await screen.findByTestId("leads-table");
    expect(screen.getByRole("header", { name: "3 open leads" })).toBeOnTheScreen();
    expect(shown(table(), "link")).toEqual(["Kabir Shah", "Rohit Malhotra", "Meera Iyer"]);
    expect(table().getByText("No one yet")).toBeOnTheScreen();
    // Every lead says its next step, late or not.
    expect(table().getByText(/^Call was due /)).toBeOnTheScreen();
    expect(table().getByText("Give it to someone")).toBeOnTheScreen();
    expect(table().getByText(/^Call on /)).toBeOnTheScreen();
    expect(table().getByText("—")).toBeOnTheScreen();
    expect(screen.queryByTestId("leads-board")).toBeNull();
  });

  it("opens a lead from its row", async () => {
    await openLeads();
    const [first] = within(await screen.findByTestId("leads-table")).getAllByRole("link");
    if (!first) throw new Error("no lead");
    await fireEvent.press(first);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/leads/[id]",
      params: { id: id(3) },
    });
  });

  it("puts a stage in the address, with how many are at each", async () => {
    await openLeads();
    await screen.findByTestId("leads-table");
    await fireEvent.press(screen.getByTestId("leads-stage"));
    const option = await screen.findByTestId("leads-stage-option-demo_offered");
    expect(within(option).getByText("1 lead")).toBeOnTheScreen();
    await fireEvent.press(option);
    expect(mockRouter.setParams).toHaveBeenCalledWith({ status: "demo_offered" });
  });

  it("shows the stage of the address without asking again for what is there", async () => {
    const { asked } = await openLeads({ status: "closed" });
    await screen.findByTestId("leads-table");
    expect(shown(table(), "link")).toEqual(["Priya Nair"]);
    expect(screen.getByRole("header", { name: "3 open leads" })).toBeOnTheScreen();
    await waitFor(() => expect(asked.some((query) => !query.has("status"))).toBe(true));
    await fireEvent.press(screen.getByTestId("leads-stage"));
    await fireEvent.press(await screen.findByTestId("leads-stage-option-all"));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ status: undefined });
  });

  it("asks the server for the stage while more wait, and says no count it can't know", async () => {
    const { asked } = await openLeads({ status: "contacted", nextCursor: "more" });
    await screen.findByTestId("leads-table");
    expect(asked.some((query) => query.get("status") === "contacted")).toBe(true);
    // As many at once as the server gives, for the order of need to hold among them.
    expect(asked.every((query) => query.get("limit") === "100")).toBe(true);
    await fireEvent.press(screen.getByTestId("leads-stage"));
    expect(await screen.findByTestId("leads-stage-option-new")).toBeOnTheScreen();
    expect(screen.queryByText("1 lead")).toBeNull();
  });

  it("says when nobody is at the stage", async () => {
    await openLeads({ status: "follow_up" });
    expect(await screen.findByText("Nobody is at this stage")).toBeOnTheScreen();
  });

  it("narrows to one person's, and to those nobody has", async () => {
    const { asked } = await openLeads();
    await fireEvent.press(await screen.findByTestId("leads-filter-owner"));
    await fireEvent.press(await screen.findByTestId("leads-filter-owner-option-unassigned"));
    await waitFor(() => expect(asked.at(-1)?.get("unassigned")).toBe("true"));
    expect(screen.getByLabelText("With: No one yet")).toBeOnTheScreen();
  });

  it("keeps the other filters behind a button that says how many are on", async () => {
    await openLeads();
    await screen.findByTestId("leads-table");
    expect(screen.queryByTestId("leads-filter-row")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await fireEvent.press(screen.getByTestId("leads-closed-filter"));
    expect(screen.getByRole("button", { name: "Filters, 1 on" })).toBeOnTheScreen();
    expect(shown(table(), "link")).toContain("Priya Nair");
    await fireEvent.press(screen.getByTestId("leads-filter-clear"));
    expect(screen.getByRole("button", { name: "Filters" })).toBeOnTheScreen();
    expect(shown(table(), "link")).not.toContain("Priya Nair");
  });

  it("shows the board on request, and the list again", async () => {
    await openLeads();
    await screen.findByTestId("leads-table");
    await fireEvent.press(screen.getByRole("button", { name: "Board view" }));
    expect(screen.getByTestId("leads-board")).toBeOnTheScreen();
    expect(screen.queryByTestId("leads-table")).toBeNull();
    const card = within(screen.getByTestId(`lead-card-${id(2)}`));
    expect(card.getByText(/^Call on /)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "List view" }));
    expect(screen.getByTestId("leads-table")).toBeOnTheScreen();
  });

  it("has the lead to start with under the board, and the way to it", async () => {
    await openLeads();
    await fireEvent.press(await screen.findByRole("button", { name: "Board view" }));
    const start = within(screen.getByTestId("leads-focus"));
    expect(start.getByText("Kabir Shah")).toBeOnTheScreen();
    expect(start.getByText(/^Call was due /)).toBeOnTheScreen();
    await fireEvent.press(start.getByRole("link", { name: "Open Kabir Shah" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/leads/[id]",
      params: { id: id(3) },
    });
  });

  it("picks several in the table and gives them to one person", async () => {
    const sent: unknown[] = [];
    await openLeads({
      routes: {
        "POST /crm/leads/bulk-assign": (init) => {
          sent.push(JSON.parse(String(init?.body)));
          return ok({ assigned: 1 });
        },
      },
    });
    await screen.findByTestId("leads-table");
    await fireEvent.press(await screen.findByRole("button", { name: "Pick several leads" }));
    await fireEvent.press(table().getByRole("button", { name: /^Pick\. Rohit Malhotra/ }));
    expect(table().getByRole("button", { name: /^Picked\. Rohit Malhotra/ })).toBeOnTheScreen();
    expect(mockRouter.push).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("leads-bulk-assign"));
    await waitFor(() => expect(screen.queryByTestId("leads-bulk-bar")).toBeNull());
    expect(sent).toEqual([{ leadIds: [id(1)], ownerUserId: STAFF_USER_ID }]);
  });

  it("gives whoever only reads leads neither New lead nor picking", async () => {
    await openLeads({ roles: ["PM"] });
    await screen.findByTestId("leads-table");
    expect(screen.queryByRole("button", { name: "New lead" })).toBeNull();
    expect(screen.queryByTestId("leads-select")).toBeNull();
    expect(screen.getByTestId("leads-filters-toggle")).toBeOnTheScreen();
  });

  it("says that there are no leads, or that every one is closed", async () => {
    await openLeads({ leads: [GONE] });
    expect(await screen.findByText("Every lead is closed")).toBeOnTheScreen();
  });

  it("offers to try again after an error", async () => {
    await openLeads({ routes: { "GET /crm/leads": () => failure("internal", 500) } });
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });

  it("keeps a phone's search on a wider window, and clears it when shut", async () => {
    openAt(PHONE);
    const { asked } = await openLeads({ window: "phone" });
    await fireEvent.press(await screen.findByRole("button", { name: "Search leads" }));
    await fireEvent.changeText(screen.getByTestId("leads-search"), "rohit");
    await waitFor(() => expect(asked.at(-1)?.get("q")).toBe("rohit"));
    await resizeTo(1440);
    expect(screen.getByTestId("leads-search").props.value).toBe("rohit");
    await resizeTo(PHONE);
    expect(screen.getByTestId("leads-search").props.value).toBe("rohit");
    await fireEvent.press(screen.getByRole("button", { name: "Close the search" }));
    expect(screen.queryByTestId("leads-search")).toBeNull();
    expect(await screen.findByTestId("leads-call-first")).toBeOnTheScreen();
  });
});

describe("which look a person has", () => {
  const render = async (me: Route) => {
    let asked = 0;
    const answer: FetchFn = (input, init) => {
      if (new URL(String(input)).pathname !== "/me") {
        return Promise.resolve(ok({ items: LEADS, nextCursor: null }));
      }
      asked += 1;
      return Promise.resolve(me(init));
    };
    await renderWithApi(<LeadsScreen status="new" />, answer);
    return () => asked;
  };

  it("has the page there was before for whoever it is not switched on for", async () => {
    await render(() => ok(staffMeFixture()));
    expect(await screen.findByTestId("leads-view-new")).toBeSelected();
    expect(screen.queryByTestId("leads-tools")).toBeNull();
  });

  it("doesn't ask without end when who it is can't be read", async () => {
    const asked = await render(() => failure("internal", 500));
    expect(await screen.findByTestId("leads-view-new")).toBeOnTheScreen();
    expect(asked()).toBeLessThan(5);
  });
});
