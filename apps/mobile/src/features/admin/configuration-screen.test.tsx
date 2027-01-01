import type { ReactNode } from "react";

import type { MeResponse } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ConfigurationScreen } from "./configuration-screen";
import {
  configurationsList,
  failure,
  meFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./admin.test-utils";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: mockReplace, push: jest.fn() }),
}));

const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const CONFIG_PATH = "/admin/configurations";

const configFetch = (
  list: ReturnType<typeof configurationsList> = configurationsList(),
  me: MeResponse = meFixture(),
): FetchFn => routedFetch({ [CONFIG_PATH]: () => ok(list), "/me": () => ok(me) });

async function renderScreen(fetchImpl: FetchFn, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<ConfigurationScreen tabBar={tabBar} />, fetchImpl);
}

beforeEach(() => {
  mockReplace.mockClear();
});

const STAFF_RULE = "rule-session.idle_timeouts-staffMinutes";

describe("ConfigurationScreen", () => {
  it("shows skeletons while the rules load", async () => {
    await renderScreen(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("configuration-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Rules" })).toBeOnTheScreen();
  });

  it("lists each rule with its value in words, in panels, and leaves out the messages", async () => {
    await renderScreen(configFetch());
    const signingIn = within(await screen.findByTestId("rules-signing-in"));
    expect(signingIn.getByText("Your team is signed out after")).toBeOnTheScreen();
    expect(signingIn.getByText("12 hours")).toBeOnTheScreen();
    const hotels = within(screen.getByTestId("rules-hotels"));
    expect(hotels.getByText("Rates count as old after")).toBeOnTheScreen();
    expect(hotels.getByText("90 days")).toBeOnTheScreen();
    expect(screen.queryByText("staff.invite")).toBeNull();
  });

  it("promises that AMPM never takes Aadhaar, with nothing to change", async () => {
    await renderScreen(configFetch());
    expect(await screen.findByRole("header", { name: "We never take Aadhaar" })).toBeOnTheScreen();
  });

  it("opens the form of the setting a rule belongs to, for a Super Admin", async () => {
    await renderScreen(configFetch());
    await fireEvent.press(
      await screen.findByLabelText("Your team is signed out after: 12 hours. Change it"),
    );
    expect(await screen.findByTestId("config-field-staffMinutes")).toBeOnTheScreen();
    expect(screen.getByText(/^How long someone can leave AMPM alone/)).toBeOnTheScreen();
    expect(screen.getByTestId("configuration-edit-submit")).toBeOnTheScreen();
  });

  it("lets Finance open a rule to read it, with no way to change it", async () => {
    await renderScreen(configFetch(configurationsList(), meFixture(["FA"])));
    await fireEvent.press(
      await screen.findByLabelText("Your team is signed out after: 12 hours. See it"),
    );
    const sheet = within(await screen.findByTestId("configuration-detail-content"));
    expect(sheet.getByText("Your team is signed out after")).toBeOnTheScreen();
    expect(sheet.getByText("12 hours")).toBeOnTheScreen();
    expect(screen.queryByTestId("configuration-edit-submit")).toBeNull();
  });

  it("says when a setting holds nothing", async () => {
    await renderScreen(configFetch(configurationsList(), meFixture(["FA"])));
    await fireEvent.press(await screen.findByTestId("rule-feature.flags-all"));
    expect(await screen.findByText("Nothing is set here.")).toBeOnTheScreen();
  });

  it("says when there are no rules", async () => {
    await renderScreen(configFetch({ entries: [] }));
    expect(await screen.findByText("No rules yet")).toBeOnTheScreen();
  });

  it("shows the error state when the API fails", async () => {
    await renderScreen(routedFetch({ [CONFIG_PATH]: () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderScreen(routedFetch({ [CONFIG_PATH]: () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to see the rules")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("refreshes the rules after a Super Admin saves one", async () => {
    let listHits = 0;
    const fetchImpl = routedFetch({
      [CONFIG_PATH]: () => {
        listHits += 1;
        return ok(configurationsList());
      },
      "/me": () => ok(meFixture()),
      "/admin/configurations/session.idle_timeouts": () =>
        ok({
          key: "session.idle_timeouts",
          value: { staffMinutes: 600, clientMinutes: 43200, demoMinutes: 43200 },
        }),
    });
    await renderScreen(fetchImpl);
    // Only once the reader's role is known does the rule open its form.
    await screen.findByLabelText("Your team is signed out after: 12 hours. Change it");
    await fireEvent.press(screen.getByTestId(STAFF_RULE));
    await fireEvent.changeText(await screen.findByTestId("config-field-staffMinutes"), "600");
    const before = listHits;
    await fireEvent.press(screen.getByTestId("configuration-edit-submit"));
    expect(await screen.findByText("Rule saved")).toBeOnTheScreen();
    // Saving invalidates the query behind the page, so it asks again.
    await waitFor(() => expect(listHits).toBeGreaterThan(before));
  });
});
