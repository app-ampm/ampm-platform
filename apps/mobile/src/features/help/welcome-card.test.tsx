import type { MeResponse } from "@ampm/core";

import { DashboardScreen } from "@/features/dashboard/dashboard-screen";
import { homeApi } from "@/features/dashboard/team-home.test-utils";
import { onBothWeddings } from "@/features/tasks/tasks.test-utils";
import { TODAY } from "@/features/weddings/weddings.test-utils";
import { setAccessToken } from "@/lib/session";
import { withTeamLook } from "@/navigation/team-look.fixtures";

import { everyAnswer, failure, ok, renderWithApi, type FetchFn } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  setToday(TODAY);
  setAccessToken("signed-in-token");
  mockWindow.width = 390;
  mockPush.mockReset();
});

/** Home for somebody, whose welcome AMPM keeps until it hears that it was put away. */
async function open(me: MeResponse, hears: () => Response = () => ok({ isPutAway: true })) {
  let needsWelcome = me.needsWelcome;
  const sent: string[] = [];
  const others = homeApi(me).fetch;
  const fetchImpl: FetchFn = (input, init) => {
    const { pathname } = new URL(String(input));
    if (pathname === "/me") return Promise.resolve(ok({ ...me, needsWelcome }));
    if (pathname !== "/me/welcome") return others(input, init);
    sent.push(String(init?.method));
    const answer = hears();
    if (answer.ok) needsWelcome = undefined;
    return Promise.resolve(answer);
  };
  const client = await renderWithApi(<DashboardScreen />, fetchImpl);
  await everyAnswer(client);
  return { sent, client };
}

const SALES = onBothWeddings(withTeamLook({ roles: ["SM"] }));
const NEWCOMER: MeResponse = { ...SALES, needsWelcome: true };

describe("the welcome of a new colleague (D-476)", () => {
  it("stands over their Home with the role, one thing to start with and where their work is", async () => {
    await open(NEWCOMER);
    const card = within(screen.getByTestId("welcome"));
    expect(card.getByRole("header", { name: "Welcome to AMPM" })).toBeOnTheScreen();
    expect(card.getByText(/^Your role is Sales \/ Relationship Manager\./)).toBeOnTheScreen();
    expect(card.getByText("Call the people who asked about AMPM")).toBeOnTheScreen();
    expect(
      card.getByText("People who asked about AMPM, and the next step with each"),
    ).toBeOnTheScreen();
    expect(card.getByText("You find this again under Help, in Menu.")).toBeOnTheScreen();
    await fireEvent.press(card.getByTestId("welcome-clients"));
    expect(mockPush).toHaveBeenCalledWith("/leads");
    // Looking around is not having read it.
    expect(screen.getByTestId("welcome")).toBeOnTheScreen();
  });

  it("goes for good with one press", async () => {
    const { sent, client } = await open(NEWCOMER);
    await fireEvent.press(screen.getByRole("button", { name: "Got it" }));
    await waitFor(() => expect(screen.queryByTestId("welcome")).toBeNull());
    await everyAnswer(client);
    expect(screen.queryByTestId("welcome")).toBeNull();
    expect(sent).toEqual(["POST"]);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("goes with whoever goes to do the first thing", async () => {
    const { sent, client } = await open(NEWCOMER);
    await fireEvent.press(screen.getByTestId("first-task-open"));
    expect(mockPush).toHaveBeenCalledWith("/leads");
    await everyAnswer(client);
    expect(screen.queryByTestId("welcome")).toBeNull();
    expect(sent).toEqual(["POST"]);
  });

  it("is back, and says so, when AMPM did not hear of it", async () => {
    const { client } = await open(NEWCOMER, () => failure("internal", 500));
    await fireEvent.press(screen.getByRole("button", { name: "Got it" }));
    expect(await screen.findByText(/^Your welcome is back/)).toBeOnTheScreen();
    await everyAnswer(client);
    expect(screen.getByTestId("welcome")).toBeOnTheScreen();
  });

  it("is not there for a colleague who has put it away", async () => {
    await open(SALES);
    expect(screen.queryByTestId("welcome")).toBeNull();
  });

  it("says where Help is at a desk", async () => {
    mockWindow.width = 1440;
    await open(NEWCOMER);
    expect(screen.getByText("You find this again under Help, in Settings.")).toBeOnTheScreen();
  });
});
