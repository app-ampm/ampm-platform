import type { MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";
import { withTeamLook } from "@/navigation/team-look.fixtures";

import { failure, ok, renderWithApi, routedFetch } from "../../test/api";
import { fireEvent, screen, within } from "../../test/render";
import { HelpScreen } from "./help-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    ...{ back: jest.fn(), replace: jest.fn(), canGoBack: () => false },
  }),
}));
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  setAccessToken("signed-in-token");
  mockWindow.width = 390;
  mockPush.mockReset();
});

const open = (me: MeResponse) =>
  renderWithApi(<HelpScreen />, routedFetch({ "/me": () => ok(me) }));

describe("HelpScreen (D-476)", () => {
  it.each([390, 1440])(
    "has each page with what it is for, %i wide, and opens it",
    async (width) => {
      mockWindow.width = width;
      await open(withTeamLook({ roles: ["VC"] }));
      const vendors = within(await screen.findByTestId("help-vendors"));
      expect(vendors.getByText("All vendors")).toBeOnTheScreen();
      await fireEvent.press(vendors.getByText("Everyone we can book, from flowers to music"));
      expect(mockPush).toHaveBeenCalledWith("/vendors");
    },
  );

  it("starts with one thing for each of their roles", async () => {
    await open(withTeamLook({ roles: ["SM", "HT"] }));
    const start = within(await screen.findByTestId("help-start"));
    const buttons = start.getAllByRole("link").map(({ props }) => String(props.accessibilityLabel));
    expect(buttons).toHaveLength(2);
    await fireEvent.press(start.getByText("Open Rates to check"));
    expect(mockPush).toHaveBeenCalledWith("/hotels-admin/verifications");
  });

  it("says what isn't part of the role, and whom to ask", async () => {
    await open(withTeamLook({ roles: ["HT"] }));
    expect(
      await screen.findByText(
        /^Vendors isn’t part of your role\. If something you need isn’t here/,
      ),
    ).toBeOnTheScreen();
  });

  it("asks a Super Admin to ask nobody", async () => {
    await open(withTeamLook({ roles: ["SA"] }));
    expect(await screen.findByTestId("help-settings")).toBeOnTheScreen();
    expect(screen.queryByText(/ask a Super Admin/)).toBeNull();
  });

  it("asks a signed-out person to sign in", async () => {
    await renderWithApi(<HelpScreen />, () => Promise.resolve(failure("unauthenticated", 401)));
    expect(await screen.findByText("Sign in to see your pages")).toBeOnTheScreen();
  });
});
