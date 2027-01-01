import type { ConfigListView, MeResponse } from "@ampm/core";

import { withTeamLook } from "@/navigation/team-look.fixtures";

import { everyAnswer } from "../../test/api";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, within } from "../../test/render";
import type * as SizedWindow from "../../test/sized-window";
import { openAt } from "../../test/sized-window";
import { AdminConsoleScreen } from "./admin-console-screen";
import { ADMIN_SECTIONS } from "./admin-sections";
import { ok, renderWithApi, routedFetch, wholeConfigurationsList } from "./admin.test-utils";
import { settingsPageIcon } from "./settings-icons";

/* The settings list in the team's new look (D-366). Synthetic data only. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: mockPush }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const ADMIN = withTeamLook({ roles: ["SA"] });

async function renderList(
  list: ConfigListView = wholeConfigurationsList(),
  me: MeResponse = ADMIN,
): Promise<void> {
  await everyAnswer(
    await renderWithApi(
      <InNewLook me={me}>
        <AdminConsoleScreen />
      </InNewLook>,
      routedFetch({ "/admin/configurations": () => ok(list), "/me": () => ok(me) }),
    ),
  );
}

/** The pages that hang on no switch. */
const ALWAYS = ADMIN_SECTIONS.filter(({ feature }) => !feature);

describe("the settings list in the team's new look", () => {
  it("has every page under its group on a phone, and opens it", async () => {
    openAt(390);
    await renderList();
    const works = within(await screen.findByTestId("admin-group-How AMPM works"));
    expect(works.getAllByRole("link")).toHaveLength(3);
    const apart = within(screen.getByTestId("admin-apart"));
    expect(apart.getAllByRole("link")).toEqual([apart.getByLabelText(/^Developer: /)]);
    // The person's own pages are in the phone's Menu.
    expect(screen.getAllByTestId(/^admin-section-/)).toHaveLength(ALWAYS.length);
    await fireEvent.press(works.getByLabelText("Rules: the limits AMPM works by"));
    expect(mockPush).toHaveBeenLastCalledWith("/admin/configuration");
  });

  it("has the same pages from 768, with the person's own first", async () => {
    openAt(820);
    await renderList();
    expect(await screen.findByTestId("admin-group-You")).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^admin-section-/)).toHaveLength(ALWAYS.length + 3);
    await fireEvent.press(screen.getByLabelText(/^Message texts: /));
    expect(mockPush).toHaveBeenLastCalledWith("/admin/notification-templates");
  });

  it("says when a rule has no value yet", async () => {
    openAt(390);
    await renderList(wholeConfigurationsList({ replyTo: null }));
    expect(await screen.findByLabelText("Rules: one has no value yet")).toBeOnTheScreen();
  });

  it("shows the rules people ask about beside the list, and opens the form of one", async () => {
    openAt(1440);
    await renderList();
    const rules = within(await screen.findByTestId("key-rules"));
    expect(await rules.findByText("Rates count as old after")).toBeOnTheScreen();
    expect(rules.getByText("90 days")).toBeOnTheScreen();
    await fireEvent.press(rules.getByRole("button", { name: "Change: Rates count as old after" }));
    expect(await screen.findByTestId("configuration-edit")).toBeOnTheScreen();
    await fireEvent.press(rules.getByTestId("key-rules-all"));
    expect(mockPush).toHaveBeenLastCalledWith("/admin/configuration");
  });

  it("has a drawing for every page", () => {
    const drawings = ADMIN_SECTIONS.map(({ key }) => settingsPageIcon(key));
    expect(drawings).not.toContain("settings");
    expect(new Set(drawings).size).toBe(ADMIN_SECTIONS.length);
  });
});
