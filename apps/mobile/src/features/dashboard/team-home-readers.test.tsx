import { setAccessToken } from "@/lib/session";
import { withTeamLook } from "@/navigation/team-look.fixtures";

import { ok, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { screen, within } from "../../test/render";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import { NO_VIEWS } from "../wedding-payments/wedding-payments.test-utils";
import { TODAY } from "../weddings/weddings.test-utils";
import { DashboardScreen } from "./dashboard-screen";
import { FAMILIES, homeApi } from "./team-home.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

beforeEach(() => {
  setToday(TODAY);
  setAccessToken("signed-in-token");
});

describe("someone who waits for a colleague's answer", () => {
  it("is not Finance's to answer: they are told who waits, not that everyone has an answer", async () => {
    const me = onBothWeddings(withTeamLook({ roles: ["FA"] }, { hasWeddings: true }));
    const api = homeApi(me, { [FAMILIES]: () => ok(NO_VIEWS) });
    await renderWithApi(<DashboardScreen />, api.fetch);
    const waiting = within(await screen.findByTestId("home-waiting"));
    expect(waiting.getByText("Waiting for a reply")).toBeOnTheScreen();
    expect(waiting.getByText("Ananya Sharma")).toBeOnTheScreen();
    expect(screen.queryByText(/^Answer/)).toBeNull();
    expect(screen.queryByTestId("home-all-answered")).toBeNull();
  });
});
