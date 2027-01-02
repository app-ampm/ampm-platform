import type { ReactNode } from "react";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { LeadsListScreen } from "./leads-list-screen";
import {
  LEAD_ID,
  SECOND_LEAD_ID,
  STAFF_USER_ID,
  leadFixture,
  ok,
  renderWithApi,
  staffMeFixture,
  type FetchFn,
} from "./sales.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: mockPush, replace: jest.fn(), setParams: jest.fn() }),
  // The shared Link renders Expo Router's with `asChild`: the pressable it wraps is what shows.
  Link: ({ children }: { readonly children: ReactNode }) => children,
}));

// From 768 the leads are a board, its filters open from their button, and picking several uses the list.
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

const NEW_ID = "018f0000-0000-7000-8000-0000000004d4";

interface Sent {
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
}

/** The workspace's API: leads, sources, staff and destinations, and every request it was sent. */
function workspaceFetch(roles: Parameters<typeof staffMeFixture>[0] = ["SM"]) {
  const sent: Sent[] = [];
  const fetchImpl: FetchFn = (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    sent.push({
      method,
      url: url.pathname + url.search,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const routes: Record<string, () => Response> = {
      "GET /me": () => ok(staffMeFixture(roles)),
      "GET /crm/leads": () =>
        ok({
          items: [leadFixture(), leadFixture({ id: SECOND_LEAD_ID, name: "Ananya Sharma" })],
          nextCursor: null,
        }),
      "POST /crm/leads": () => ok(leadFixture({ id: NEW_ID, name: "Asha Rao" })),
      "POST /crm/leads/bulk-assign": () => ok({ assigned: 2 }),
      "GET /crm/lead-sources": () =>
        ok({
          items: [
            { sourceKey: "call", name: "Phone call" },
            { sourceKey: "instagram", name: "Instagram" },
          ],
        }),
      "GET /admin/staff-users": () => ok({ items: [], nextCursor: null }),
      "GET /hotels-admin/destinations": () => ok({ items: [] }),
    };
    const route = routes[`${method} ${url.pathname}`];
    return Promise.resolve(route ? route() : new Response("{}", { status: 404 }));
  };
  return { fetchImpl, sent };
}

beforeEach(() => mockPush.mockClear());

describe("the lead workspace (D-234)", () => {
  it("adds a lead by hand, taken by me, and opens it", async () => {
    const api = workspaceFetch();
    await renderWithApi(<LeadsListScreen />, api.fetchImpl);
    await fireEvent.press(await screen.findByTestId("leads-new-lead"));
    // At the foot of the pop-up, in reach whatever part of the form is on screen.
    const fields = within(screen.getByTestId("new-lead-sheet-scroll"));
    expect(fields.queryByTestId("new-lead-submit")).toBeNull();
    await fireEvent.press(screen.getByTestId("new-lead-submit"));
    expect(await screen.findByText("Enter the name")).toBeOnTheScreen();
    // It names the first one to put right, which may be out of sight above, and goes to it.
    expect(screen.getByText("Name: Enter the name")).toBeOnTheScreen();
    expect(screen.getByText("Choose where the lead came from")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByTestId("new-lead-name"), "Asha Rao");
    await fireEvent.press(screen.getByTestId("new-lead-source"));
    await fireEvent.press(await screen.findByTestId("new-lead-source-option-instagram"));
    await fireEvent.changeText(screen.getByTestId("new-lead-phone"), "9876543210");
    await fireEvent.press(screen.getByTestId("new-lead-submit"));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname: "/leads/[id]", params: { id: NEW_ID } }),
    );
    const created = api.sent.find((call) => call.method === "POST" && call.url === "/crm/leads");
    expect(created?.body).toMatchObject({
      name: "Asha Rao",
      source: "instagram",
      phone: "+919876543210",
      ownerUserId: STAFF_USER_ID,
    });
  });

  it("asks the API for the leads nobody has from their chip", async () => {
    const api = workspaceFetch();
    await renderWithApi(<LeadsListScreen />, api.fetchImpl);
    await fireEvent.press(await screen.findByTestId("leads-view-unowned"));
    await waitFor(() =>
      expect(
        api.sent.some(
          (call) => call.url.startsWith("/crm/leads?") && call.url.includes("unassigned=true"),
        ),
      ).toBe(true),
    );
    expect(screen.queryByTestId("leads-filter-row")).toBeNull();
  });

  it("asks the API for one source from the filters, which can be cleared", async () => {
    const api = workspaceFetch();
    await renderWithApi(<LeadsListScreen />, api.fetchImpl);
    await fireEvent.press(await screen.findByTestId("leads-filters-toggle"));
    await fireEvent.press(await screen.findByTestId("leads-filter-source"));
    await fireEvent.press(await screen.findByTestId("leads-filter-source-option-instagram"));
    await waitFor(() =>
      expect(api.sent.some((call) => call.url.includes("source=instagram"))).toBe(true),
    );
    expect(screen.getByLabelText("Filters, 1 on")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("leads-filter-clear"));
    expect(screen.getByLabelText("Filters")).toBeOnTheScreen();
  });

  it("searches the leads by name, mobile or email", async () => {
    const api = workspaceFetch();
    await renderWithApi(<LeadsListScreen />, api.fetchImpl);
    await fireEvent.changeText(await screen.findByTestId("leads-search"), "rohit");
    await waitFor(() => expect(api.sent.some((call) => call.url.includes("q=rohit"))).toBe(true));
  });

  it("picks leads from the list and assigns them to me in one go", async () => {
    const api = workspaceFetch();
    await renderWithApi(<LeadsListScreen />, api.fetchImpl);
    await screen.findByTestId("leads-board");
    await fireEvent.press(await screen.findByTestId("leads-select"));
    expect(screen.getByTestId("leads-list")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`lead-row-${LEAD_ID}`));
    await fireEvent.press(screen.getByTestId(`lead-row-${SECOND_LEAD_ID}`));
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByText("2 selected")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("leads-bulk-assign"));
    await waitFor(() => expect(screen.queryByTestId("leads-bulk-bar")).toBeNull());
    const bulk = api.sent.find((call) => call.url === "/crm/leads/bulk-assign");
    expect(bulk?.body).toEqual({ leadIds: [LEAD_ID, SECOND_LEAD_ID], ownerUserId: STAFF_USER_ID });
  });

  it("gives a project manager, who only reads leads, neither New lead nor picking", async () => {
    const api = workspaceFetch(["PM"]);
    await renderWithApi(<LeadsListScreen />, api.fetchImpl);
    await screen.findByTestId("leads-board");
    await waitFor(() => expect(api.sent.some((call) => call.url === "/me")).toBe(true));
    expect(screen.queryByTestId("leads-new-lead")).toBeNull();
    expect(screen.queryByTestId("leads-select")).toBeNull();
    expect(screen.getByTestId("leads-filters-toggle")).toBeOnTheScreen();
  });
});
