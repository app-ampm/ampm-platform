import { renderAsStaff } from "../../test/as-staff";
import { fireEvent, screen, within } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { AdminConsoleScreen } from "./admin-console-screen";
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
  it("opens the messages that went out from their card", async () => {
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    await fireEvent.press(screen.getByTestId("admin-section-notifications"));
    expect(mockPush).toHaveBeenCalledWith("/admin/notifications");
  });

  it("opens the words of the messages from their card", async () => {
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    await fireEvent.press(screen.getByTestId("admin-section-notification-templates"));
    expect(mockPush).toHaveBeenCalledWith("/admin/notification-templates");
  });

  it("opens the rules from their card", async () => {
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    await fireEvent.press(screen.getByTestId("admin-section-configuration"));
    expect(mockPush).toHaveBeenCalledWith("/admin/configuration");
  });

  it("opens the history from its card", async () => {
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
    expect(screen.queryByTestId("admin-sections-grid")).toBeNull();
  });
});

describe("AdminConsoleScreen arrangement", () => {
  it("lists every page as a row on one card on a phone", async () => {
    mockWindow.width = 390;
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    expect(screen.getByTestId("admin-sections")).toBeOnTheScreen();
    expect(screen.queryByTestId("admin-sections-grid")).toBeNull();
    expect(within(screen.getByTestId("admin-sections")).getAllByRole("link")).toHaveLength(12);
    const apart = within(screen.getByTestId("admin-sections-apart"));
    expect(apart.getAllByRole("link")).toEqual([apart.getByLabelText(/^Developer: /)]);
    await fireEvent.press(screen.getByTestId("admin-section-users"));
    expect(mockPush).toHaveBeenCalledWith("/admin/users");
  });

  it("sets each page on its own card from 768, two to a row", async () => {
    mockWindow.width = 768;
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    const grid = screen.getByTestId("admin-sections-grid");
    expect(screen.queryByTestId("admin-sections")).toBeNull();
    expect(within(grid).getAllByRole("link")).toHaveLength(12);
    // Six rows, two to a row, and the developer's page apart under them.
    expect(grid.children).toHaveLength(6);
    expect(screen.getByTestId("admin-sections-grid-apart")).toBeOnTheScreen();
    const roles = screen.getByLabelText("Roles: what each role can open");
    expect(within(roles).getByText("What each role can open")).toBeOnTheScreen();
    await fireEvent.press(roles);
    expect(mockPush).toHaveBeenCalledWith("/admin/roles");
  });

  it("sets the cards three to a row from 1024", async () => {
    await renderAsStaff("SA", <AdminConsoleScreen />, routedFetch({}));
    // Twelve pages: four rows, three to a row.
    expect(screen.getByTestId("admin-sections-grid").children).toHaveLength(4);
  });
});
