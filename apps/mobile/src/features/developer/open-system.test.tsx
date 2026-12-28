import { Linking } from "react-native";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import type * as SizedWindow from "../../test/sized-window";
import { openAt } from "../../test/sized-window";
import {
  board,
  github,
  OLD,
  report,
  showDeveloper,
  test as run,
  type Answers,
} from "./developer.test-utils";

/* GitHub, the phones and the connections on the Developer page (D-440). Synthetic data only. */

const mockSetParams = jest.fn();
let mockPlace: { system?: string } = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), setParams: mockSetParams }),
  useLocalSearchParams: () => mockPlace,
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const JOBS = "/admin/developer/updates/jobs";
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const at = (system: string, answers: Answers = {}) => {
  mockPlace = { system };
  return showDeveloper(answers);
};
beforeEach(() => {
  mockSetParams.mockClear();
  openAt(1440);
});

describe("GitHub", () => {
  it("has the repository, the tests, the changes and the open pull requests, each with its link", async () => {
    await at("github");
    const panel = within(await screen.findByTestId("developer-github"));
    expect(panel.getByText("app-ampm/ampm-platform")).toBeOnTheScreen();
    expect(panel.getByText("All 2 passed")).toBeOnTheScreen();
    const main = within(screen.getByTestId("developer-main"));
    expect(main.getByText("Not live yet")).toBeOnTheScreen();
    expect(main.getByText("Live now")).toBeOnTheScreen();
    const pulls = within(screen.getByTestId("developer-pulls"));
    expect(pulls.getByText("Notes on the store builds")).toBeOnTheScreen();
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
    await fireEvent.press(pulls.getByRole("link", { name: "Pull request 229 on GitHub" }));
    expect(openURL).toHaveBeenLastCalledWith("https://github.com/app-ampm/ampm-platform/pull/229");
    openURL.mockRestore();
  });

  it("has each change in two lines on a phone, with the same links", async () => {
    openAt(390);
    await at("github");
    const main = within(await screen.findByTestId("developer-main"));
    expect(main.getByText("Live now")).toBeOnTheScreen();
    expect(main.getAllByRole("link", { name: "Pull request 401 on GitHub" })).toHaveLength(6);
  });

  it("folds tests that passed, and shows them at once when one failed", async () => {
    const tests = [run("lint"), run("api-e2e", "failed")];
    await at("github", {
      board: board({ report: report({ checks: "failed", github: github({ tests }) }) }),
    });
    const open = within(await screen.findByTestId("developer-tests-open"));
    expect(open.getAllByText(/^(lint|api-e2e)$/)[0]).toHaveTextContent("api-e2e");
    expect(screen.getByText("1 of 2 failed")).toBeOnTheScreen();
  });

  it("doesn't call them all passed while the last one hasn't begun", async () => {
    await at("github", { board: board({ report: report({ checks: "running" }) }) });
    expect(await screen.findByText("2 done, and the last is still to come")).toBeOnTheScreen();
  });

  it("says when GitHub didn't answer, and claims nothing", async () => {
    await at("github", {
      board: board({
        report: report({ checks: "unknown", github: github({ tests: [], pulls: null }) }),
      }),
    });
    expect(await screen.findAllByText(/^GitHub hasn’t said/)).toHaveLength(2);
  });
});

describe("the phone apps", () => {
  it("shows each app, and sends the live version with what changed", async () => {
    const sent = await at("phones");
    expect(await screen.findByText("1.0.0 (8)")).toBeOnTheScreen();
    expect(screen.getByText("None made yet")).toBeOnTheScreen();
    await press("developer-update");
    await press("developer-update-send");
    expect(await screen.findByText("Say in a few words what changed")).toBeOnTheScreen();
    await fireEvent.changeText(
      screen.getByTestId("developer-update-message"),
      " The calendar opens on today ",
    );
    await press("developer-update-send");
    const body = { kind: "app_update", message: "The calendar opens on today" };
    await waitFor(() => expect(sent).toEqual([{ path: JOBS, body }]));
  });

  it("names what the phones lack, and keeps what was made and sent", async () => {
    await at("phones");
    await press("developer-lacks-ios");
    expect(screen.getByText(OLD.subject)).toBeOnTheScreen();
    await press("developer-phones-more");
    expect(screen.getByText("@ampm-test/ampm")).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("developer-made")).getByText("iPhone 1.0.0 (8)"),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("developer-sent")).getByText("iPhone and Android"),
    ).toBeOnTheScreen();
  });

  it("sends the phones nothing while a wedding is on, and says so", async () => {
    await at("phones", { board: board({ report: report({ weddingLive: "AMPM-2027-0007" }) }) });
    expect(await screen.findByTestId("developer-phones-reason")).toBeOnTheScreen();
    expect(screen.getByTestId("developer-update")).toBeDisabled();
    expect(screen.getByTestId("developer-build-ios")).toBeDisabled();
  });

  it("makes a new app only for phones that have one, after asking", async () => {
    const sent = await at("phones");
    await press("developer-build-ios");
    expect(screen.queryByTestId("developer-build-android")).toBeNull();
    await press("developer-build-ios-sheet-confirm");
    const body = { kind: "app_build", platform: "ios" };
    await waitFor(() => expect(sent).toEqual([{ path: JOBS, body }]));
  });

  it("shows the way to the keys when Expo can't be asked", async () => {
    await at("phones", { phones: { state: "no_key" } });
    await press("developer-to-keys");
    expect(mockSetParams).toHaveBeenCalledWith({ tab: "keys", system: undefined });
    expect(screen.queryByTestId("developer-update")).toBeNull();
  });
});

describe("the connections", () => {
  it("doesn't say that GitHub answers on the word of a server that is silent", async () => {
    await at("connections", { board: board({ isHelperHere: false }) });
    const panel = within(await screen.findByTestId("developer-connections"));
    expect(panel.getByText("Silent")).toBeOnTheScreen();
    expect(panel.queryByText("Answers")).toBeNull();
  });

  it("has everything AMPM leans on with how it stands, and the way to the keys", async () => {
    await at("connections");
    const panel = within(await screen.findByTestId("developer-connections"));
    expect(panel.getByText("Listening")).toBeOnTheScreen();
    expect(panel.getByText("Answers")).toBeOnTheScreen();
    expect(await panel.findByText("Razorpay")).toBeOnTheScreen();
    await press("developer-to-keys");
    expect(mockSetParams).toHaveBeenCalledWith({ tab: "keys", system: undefined });
  });
});
