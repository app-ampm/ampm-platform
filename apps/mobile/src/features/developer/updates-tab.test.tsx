import { failure } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { board, job, NEW, OLD, report, showDeveloper } from "./developer.test-utils";

/* The Updates tab of the Developer page (D-437). Synthetic data only. */

const mockSetParams = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), setParams: mockSetParams }),
  useLocalSearchParams: () => ({}),
}));

const JOBS = "/admin/developer/updates/jobs";
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => mockSetParams.mockClear());

describe("the website, the portal and the server", () => {
  it("says what is new, and puts exactly that live once somebody has said yes", async () => {
    const sent = await showDeveloper();
    expect(await screen.findByText("1 new change to put live")).toBeOnTheScreen();
    expect(screen.getByText(OLD.subject)).toBeOnTheScreen();
    await press("developer-release");
    expect(await screen.findByText("Put the latest version live?")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press("developer-release-sheet-confirm");
    await waitFor(() =>
      expect(sent).toEqual([{ path: JOBS, body: { kind: "release", commit: NEW.commit } }]),
    );
  });

  it("has nothing to press once the latest version is live", async () => {
    await showDeveloper({
      board: board({ report: report({ server: NEW, portal: NEW, waiting: [], waitingCount: 0 }) }),
    });
    expect(await screen.findByText("The latest version is live")).toBeOnTheScreen();
    expect(screen.queryByTestId("developer-release")).toBeNull();
  });

  it.each([
    [{ checks: "running" }, /tests of the latest version are still running/],
    [{ checks: "failed" }, /can’t go live/],
    [{ weddingLive: "AMPM-2027-0007" }, /A wedding is on.*It is AMPM-2027-0007/],
    [{ freeDiskGb: 3 }, /disk is too full/],
  ] as const)("says why an update waits: %j", async (over, words) => {
    await showDeveloper({ board: board({ report: report(over) }) });
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByTestId("developer-release")).toBeDisabled();
    // The way back stays open whatever keeps the way forward shut.
    expect(screen.getByTestId("developer-roll-back")).toBeEnabled();
  });

  it("goes back after asking, and names what it goes back to", async () => {
    const sent = await showDeveloper();
    await press("developer-roll-back");
    expect(await screen.findByText(/go back to “Begin”/)).toBeOnTheScreen();
    await press("developer-roll-back-sheet-confirm");
    await waitFor(() => expect(sent).toEqual([{ path: JOBS, body: { kind: "roll_back" } }]));
  });

  it("says why AMPM refused, and leaves the question open", async () => {
    const words = "A newer version came in. Look at it first, then put it live";
    await showDeveloper({ change: failure("conflict", 409, words) });
    await press("developer-release");
    await press("developer-release-sheet-confirm");
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByText("Put the latest version live?")).toBeOnTheScreen();
  });

  it("shows the job that runs with its steps, and starts no other", async () => {
    await showDeveloper({ board: board({ current: job() }) });
    expect(await screen.findByText("Putting the latest version live")).toBeOnTheScreen();
    expect(screen.getByLabelText(/Building the portal, done/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/Updating the server and the website, current/)).toBeOnTheScreen();
    for (const button of ["release", "roll-back", "update", "build-ios"]) {
      expect(await screen.findByTestId(`developer-${button}`)).toBeDisabled();
    }
  });

  it("says so when nobody listens on the server", async () => {
    await showDeveloper({
      board: board({ helperSeenAt: null, isHelperHere: false, report: null, reportedAt: null }),
    });
    expect(await screen.findByText("The server isn’t set up for this yet")).toBeOnTheScreen();
    expect(screen.getByTestId("developer-look")).toBeDisabled();
    expect(screen.queryByTestId("developer-release")).toBeNull();
  });

  it("keeps why a job failed, with what the server wrote", async () => {
    const problem = "The new version did not start as it should.";
    const failed = job({
      status: "failed",
      problem,
      log: "last line",
      finishedAt: "2027-01-05T09:10:00.000Z",
    });
    await showDeveloper({ board: board({ history: [failed] }) });
    const history = await screen.findByTestId("developer-history");
    expect(within(history).getByText("New version not put live")).toBeOnTheScreen();
    expect(within(history).getByText(problem)).toBeOnTheScreen();
    await press(`developer-log-${failed.id}`);
    expect(await screen.findByText("last line")).toBeOnTheScreen();
  });

  it("is nobody else's", async () => {
    await showDeveloper({ board: failure("forbidden", 403) });
    expect(await screen.findByText("Only for the Super Admin")).toBeOnTheScreen();
  });
});

describe("the phone apps", () => {
  it("shows each app, and sends the live version with what changed", async () => {
    const sent = await showDeveloper();
    expect(await screen.findByText(/^1\.0\.0 \(8\), made/)).toBeOnTheScreen();
    expect(screen.getByText("No app made yet")).toBeOnTheScreen();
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

  it("sends the phones nothing while a wedding is on, and says so", async () => {
    await showDeveloper({ board: board({ report: report({ weddingLive: "AMPM-2027-0007" }) }) });
    expect(await screen.findByTestId("developer-phones-reason")).toBeOnTheScreen();
    expect(screen.getByTestId("developer-update")).toBeDisabled();
    expect(screen.getByTestId("developer-build-ios")).toBeDisabled();
  });

  it("makes a new app only for phones that have one, after asking", async () => {
    const sent = await showDeveloper();
    await press("developer-build-ios");
    expect(screen.queryByTestId("developer-build-android")).toBeNull();
    await press("developer-build-ios-sheet-confirm");
    const body = { kind: "app_build", platform: "ios" };
    await waitFor(() => expect(sent).toEqual([{ path: JOBS, body }]));
  });

  it("shows the way to the keys when Expo can't be asked", async () => {
    await showDeveloper({ phones: { state: "no_key" } });
    await press("developer-to-keys");
    expect(mockSetParams).toHaveBeenCalledWith({ tab: "keys" });
    expect(screen.queryByTestId("developer-update")).toBeNull();
  });
});
