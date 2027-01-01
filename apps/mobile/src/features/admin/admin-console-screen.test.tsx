import { renderAsStaff } from "../../test/as-staff";
import { fireEvent, screen, within } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { AdminConsoleScreen } from "./admin-console-screen";
import { ADMIN_SECTIONS } from "./admin-sections";
import { failure, ok, renderWithApi, routedFetch } from "./admin.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: mockPush }),
}));

const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  mockWindow.width = 1280;
  mockPush.mockClear();
});

describe("AdminConsoleScreen", () => {
  it("opens the messages that went out from their row", async () => {
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    await fireEvent.press(screen.getByTestId("admin-section-notifications"));
    expect(mockPush).toHaveBeenCalledWith("/admin/notifications");
  });

  it("opens the words of the messages from their row", async () => {
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    await fireEvent.press(screen.getByTestId("admin-section-notification-templates"));
    expect(mockPush).toHaveBeenCalledWith("/admin/notification-templates");
  });

  it("opens the rules from their row", async () => {
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    await fireEvent.press(screen.getByTestId("admin-section-configuration"));
    expect(mockPush).toHaveBeenCalledWith("/admin/configuration");
  });

  it("opens the history from its row", async () => {
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    await fireEvent.press(screen.getByTestId("admin-section-audit"));
    expect(mockPush).toHaveBeenCalledWith("/admin/audit");
  });
});

describe("AdminConsoleScreen for someone who does not run the platform (D-266)", () => {
  it("asks someone signed out to sign in", async () => {
    await renderWithApi(
      <AdminConsoleScreen />,
      routedFetch({ "/me": () => failure("unauthenticated", 401) }),
    );
    expect(await screen.findByText("Sign in to see the settings")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    expect(screen.queryByText("Rules")).toBeNull();
  });

  it("says it isn't open to them instead of listing pages that refuse", async () => {
    await renderWithApi(
      <AdminConsoleScreen />,
      routedFetch({ "/me": () => ok(staffMeFixture(["HT"])) }),
    );
    expect(await screen.findByTestId("admin-closed")).toBeOnTheScreen();
    expect(screen.queryByTestId("admin-section-users")).toBeNull();
  });
});

describe("AdminConsoleScreen arrangement", () => {
  it.each([390, 768, 1280])("lists every page as a row, %i wide", async (width) => {
    mockWindow.width = width;
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    const pages = screen.getAllByTestId(/^admin-section-/);
    expect(pages).toHaveLength(ADMIN_SECTIONS.filter(({ feature }) => !feature).length);
    // The developer's page stands apart from the others.
    const apart = within(screen.getByTestId("admin-apart"));
    expect(apart.getAllByRole("link")).toEqual([apart.getByLabelText(/^Developer: /)]);
    const roles = screen.getByLabelText("Roles: what each role can open");
    expect(within(roles).getByText("What each role can open")).toBeOnTheScreen();
    await fireEvent.press(roles);
    expect(mockPush).toHaveBeenCalledWith("/admin/roles");
  });
});
