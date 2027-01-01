import { setAccessToken } from "@/lib/session";
import { withTeamLook } from "@/navigation/team-look.fixtures";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import { TODAY } from "../weddings/weddings.test-utils";
import { DashboardScreen } from "./dashboard-screen";
import { CALENDAR, homeApi, QUIET } from "./team-home.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  setToday(TODAY);
  setAccessToken("signed-in-token");
  mockWindow.width = 1440;
});

const someone = (hasWeddings = true) =>
  onBothWeddings(withTeamLook({ roles: ["SA"] }, { hasWeddings }));

describe("the next function over the photograph (ADashboard)", () => {
  it("opens from the team's home at a desk", async () => {
    await renderWithApi(<DashboardScreen />, homeApi(someone()).fetch);
    const next = await screen.findByLabelText(/^Next function, .*Sangeet\. Saturday 14 November/);
    await fireEvent.press(next);
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/weddings/[projectId]/functions/[functionId]" }),
    );
  });

  it("is not there with none ahead, and the calendar is not asked while weddings are off", async () => {
    await renderWithApi(<DashboardScreen />, homeApi(someone(), QUIET).fetch);
    await screen.findByTestId("team-home");
    expect(screen.queryByTestId("home-next-function")).toBeNull();
    await screen.unmount();
    const api = homeApi(someone(false));
    await renderWithApi(<DashboardScreen />, api.fetch);
    await screen.findByTestId("team-home");
    expect(api.asked()).not.toContain(CALENDAR);
  });
});
