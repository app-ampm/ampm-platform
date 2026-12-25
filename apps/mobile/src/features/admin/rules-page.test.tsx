import type { ConfigListView, MeResponse } from "@ampm/core";

import { withTeamLook } from "@/navigation/team-look.fixtures";

import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import type * as SizedWindow from "../../test/sized-window";
import { openAt, resizeTo } from "../../test/sized-window";
import { wholeConfigurationsList, ok, renderWithApi, routedFetch } from "./admin.test-utils";
import { ConfigurationScreen } from "./configuration-screen";

/* The rules in the team's new look (D-366). Synthetic data only. */

const mockDismissTo = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: mockDismissTo, replace: jest.fn(), push: jest.fn() }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const ADMIN = withTeamLook({ roles: ["SA"] });
const FINANCE = withTeamLook({ roles: ["FA"] });

async function renderRules(
  list: ConfigListView = wholeConfigurationsList(),
  { me = ADMIN, isListed = true }: { me?: MeResponse; isListed?: boolean } = {},
): Promise<void> {
  await renderWithApi(
    <InNewLook me={me} isListed={isListed}>
      <ConfigurationScreen />
    </InNewLook>,
    routedFetch({ "/admin/configurations": () => ok(list), "/me": () => ok(me) }),
  );
  // The page is as the reader has it once AMPM knows who they are.
  const press = me === ADMIN ? "Change it" : "See it";
  await screen.findByLabelText(`Rates count as old after: 90 days. ${press}`);
}

const search = (words: string) => fireEvent.changeText(screen.getByLabelText("Find a rule"), words);
const kind = (key: string) => screen.getByTestId(`rule-kind-${key}`);

beforeEach(() => {
  openAt(1440);
  mockDismissTo.mockClear();
});

describe("the rules in the team's new look", () => {
  it("stand as one line each with their value, under the name of their kind", async () => {
    await renderRules();
    const rule = within(screen.getByTestId("rule-hotel.verification_policy-maxAgeDays"));
    expect(rule.getByText("Rates count as old after")).toBeOnTheScreen();
    expect(rule.getByText("90 days")).toBeOnTheScreen();
    expect(rule.getByText("Change")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Signing in" })).toBeOnTheScreen();
    expect(screen.getByText(/^The \d+ limits AMPM works by/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "We never take Aadhaar" })).toBeOnTheScreen();
  });

  it("open the form of their setting", async () => {
    await renderRules();
    await fireEvent.press(screen.getByTestId("rule-session.idle_timeouts-staffMinutes"));
    expect(await screen.findByTestId("configuration-edit")).toBeOnTheScreen();
  });

  it("are found by a word, in every kind", async () => {
    await renderRules();
    await fireEvent.press(kind("hotels"));
    expect(screen.queryByTestId("rules-signing-in")).toBeNull();
    await search("signed out");
    await waitFor(() => expect(screen.queryByTestId("rules-hotels")).toBeNull());
    expect(screen.getByTestId("rules-signing-in")).toBeOnTheScreen();
    // The kinds count what was found.
    expect(kind("all")).toBeSelected();
    expect(screen.queryByTestId("rule-kind-hotels")).toBeNull();
    await search("elephants");
    expect(await screen.findByText("No rule like that")).toBeOnTheScreen();
  });

  it("show one kind at a time, picked beside the list or from the chips over it", async () => {
    await renderRules();
    await fireEvent.press(kind("signing-in"));
    expect(kind("signing-in")).toBeSelected();
    expect(screen.queryByTestId("rules-hotels")).toBeNull();
    expect(screen.queryByText("We never take Aadhaar")).toBeNull();
    // A narrower window has the same choice still.
    await resizeTo(820);
    expect(kind("signing-in")).toBeSelected();
    await fireEvent.press(kind("all"));
    expect(screen.getByTestId("rules-hotels")).toBeOnTheScreen();
  });
});

describe("a rule with no value yet", () => {
  it("says nothing while each has one", async () => {
    await renderRules();
    expect(screen.queryByTestId("rules-unset")).toBeNull();
    expect(screen.queryByTestId("rule-kind-unset")).toBeNull();
  });

  it("is said first, with the way to its form when it is the only one", async () => {
    await renderRules(wholeConfigurationsList({ replyTo: null }));
    const band = within(screen.getByTestId("rules-unset"));
    expect(band.getByText("One rule has no value yet")).toBeOnTheScreen();
    await fireEvent.press(band.getByRole("button", { name: "Set it" }));
    expect(await screen.findByTestId("configuration-edit")).toBeOnTheScreen();
  });

  it("is shown with the others when there are several", async () => {
    await renderRules(wholeConfigurationsList({ replyTo: null, helpContact: null }));
    await fireEvent.press(screen.getByRole("button", { name: "Show them" }));
    expect(screen.queryByTestId("rules-hotels")).toBeNull();
    expect(screen.getAllByText("Not set")).toHaveLength(2);
    expect(screen.queryByTestId("rules-unset")).toBeNull();
    await fireEvent.press(kind("all"));
    expect(screen.getByTestId("rules-unset")).toBeOnTheScreen();
  });

  it("asks nothing of Finance, who may only read", async () => {
    await renderRules(wholeConfigurationsList({ replyTo: null }), { me: FINANCE });
    expect(screen.queryByTestId("rules-unset")).toBeNull();
    expect(screen.queryByTestId("rule-kind-unset")).toBeNull();
    const rule = screen.getByLabelText("Rates count as old after: 90 days. See it");
    expect(within(rule).queryByText("Change")).toBeNull();
    await fireEvent.press(rule);
    expect(await screen.findByTestId("configuration-detail")).toBeOnTheScreen();
    expect(screen.queryByTestId("configuration-edit")).toBeNull();
  });
});

describe("the rules on a phone", () => {
  it("have their search behind a round button and the kinds as chips", async () => {
    openAt(390);
    await renderRules(wholeConfigurationsList(), { isListed: false });
    expect(screen.queryByLabelText("Find a rule")).toHaveProp("accessibilityRole", "button");
    await fireEvent.press(screen.getByTestId("rules-search-toggle"));
    await fireEvent.changeText(screen.getByTestId("rules-search"), "old");
    await waitFor(() => expect(screen.queryByTestId("rules-signing-in")).toBeNull());
    expect(screen.getByTestId("rules-hotels")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Back"));
    expect(mockDismissTo).toHaveBeenCalledWith("/admin");
  });
});
