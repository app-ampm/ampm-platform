import type { UpdatesBoard } from "@ampm/core";

import { failure } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import type * as SizedWindow from "../../test/sized-window";
import { openAt } from "../../test/sized-window";
import {
  board,
  job,
  keys,
  NEW,
  OLD,
  payments,
  phones,
  report,
  showDeveloper,
  TODAY,
} from "./developer.test-utils";

/* The Updates tab of the Developer page (D-437, D-440). Synthetic data only. */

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
const ALL_KEYS = keys({ sets: [payments] });
const NO_PHONES = { ...phones, apps: phones.apps.filter(({ build }) => build === null) };
const ALL_LIVE: Partial<UpdatesBoard> = {
  report: report({ server: NEW, portal: NEW, waiting: [], waitingCount: 0 }),
};

beforeEach(() => {
  mockSetParams.mockClear();
  mockPlace = {};
  openAt(1440);
});

describe("the overview", () => {
  it("lists what needs the reader with the way to it, and says when the server looked", async () => {
    await showDeveloper();
    const card = within(await screen.findByTestId("developer-attention"));
    expect(card.getByText("1 new change is ready to put live")).toBeOnTheScreen();
    expect(await card.findByText("1 change waits for the iPhone app")).toBeOnTheScreen();
    expect(card.getByTestId("developer-looked")).toHaveTextContent(/looks by itself every minute/);
    await press("developer-go-phone-ios");
    expect(mockSetParams).toHaveBeenLastCalledWith({ system: "phones" });
    await press("developer-go-keys-missing");
    expect(mockSetParams).toHaveBeenLastCalledWith({ tab: "keys", system: undefined });
  });

  it("has the server look again when asked", async () => {
    const sent = await showDeveloper();
    await press("developer-look");
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.path).toBe("/admin/developer/updates/look");
  });

  it("shows how each system stands, and opens the one that is pressed", async () => {
    await showDeveloper();
    const tile = await screen.findByLabelText("GitHub: tests passed");
    expect(screen.getByTestId("developer-open-live")).toBeSelected();
    await fireEvent.press(tile);
    expect(mockSetParams).toHaveBeenLastCalledWith({ system: "github" });
  });

  it("gives an opened system the page to itself on a phone, with a way back", async () => {
    openAt(390);
    mockPlace = { system: "github" };
    await showDeveloper();
    expect(await screen.findByTestId("developer-github")).toBeOnTheScreen();
    expect(screen.queryByTestId("developer-attention")).toBeNull();
    await press("developer-overview");
    expect(mockSetParams).toHaveBeenLastCalledWith({ system: undefined });
  });

  it("opens nothing by itself on a phone", async () => {
    openAt(390);
    await showDeveloper();
    expect(await screen.findByTestId("developer-attention")).toBeOnTheScreen();
    expect(screen.queryByTestId("developer-live")).toBeNull();
  });

  it("shows the job that runs with its steps, and starts no other", async () => {
    await showDeveloper({ board: board({ current: job() }) });
    expect(await screen.findByText("Putting the newest version live")).toBeOnTheScreen();
    expect(screen.getByLabelText(/Building the portal, done/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/Updating the server and the website, current/)).toBeOnTheScreen();
    expect(screen.getByTestId("developer-release")).toBeDisabled();
    await press("developer-live-more");
    expect(screen.getByTestId("developer-roll-back")).toBeDisabled();
  });

  it("says so when nobody listens on the server", async () => {
    await showDeveloper({
      board: board({ helperSeenAt: null, isHelperHere: false, report: null, reportedAt: null }),
    });
    expect(await screen.findByText("The server isn’t set up for this page yet")).toBeOnTheScreen();
    expect(screen.getByTestId("developer-look")).toBeDisabled();
    expect(screen.queryByTestId("developer-release")).toBeNull();
  });

  it("calls nothing in order while part of it isn't known", async () => {
    await showDeveloper({
      board: board({ ...ALL_LIVE, report: null }),
      phones: NO_PHONES,
      keys: ALL_KEYS,
    });
    expect(await screen.findByText("Not everything is known yet")).toBeOnTheScreen();
    expect(screen.queryByText("All in order")).toBeNull();
    expect(screen.queryByText(/Everything else is in order/)).toBeNull();
  });

  it("says that all is in order once everything has answered", async () => {
    await showDeveloper({ board: board(ALL_LIVE), phones: NO_PHONES, keys: ALL_KEYS });
    expect(await screen.findByText("Nothing needs you")).toBeOnTheScreen();
    expect(screen.getByText("All in order")).toBeOnTheScreen();
  });

  it("shows what a silent server said last as what it was", async () => {
    await showDeveloper({ board: board({ ...ALL_LIVE, isHelperHere: false }) });
    expect(await screen.findByTestId("developer-old-report")).toBeOnTheScreen();
    expect(screen.queryByText(/None is on/)).toBeNull();
    expect(screen.queryByText(/this is the newest version/)).toBeNull();
    expect(screen.queryByText(/^Nothing to put live/)).toBeNull();
  });

  it("is nobody else's", async () => {
    await showDeveloper({ board: failure("forbidden", 403) });
    expect(await screen.findByText("Only for the Super Admin")).toBeOnTheScreen();
  });
});

describe("the website, the portal and the server", () => {
  it("says what is new, and puts exactly that live once somebody has said yes", async () => {
    const sent = await showDeveloper();
    const waiting = within(await screen.findByTestId("developer-waiting"));
    expect(waiting.getByText(NEW.subject)).toBeOnTheScreen();
    expect(screen.getByText(OLD.subject)).toBeOnTheScreen();
    await press("developer-release");
    expect(await screen.findByText("Put the newest version live?")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press("developer-release-sheet-confirm");
    await waitFor(() =>
      expect(sent).toEqual([{ path: JOBS, body: { kind: "release", commit: NEW.commit } }]),
    );
  });

  it("reminds whoever puts back what was taken off that it was", async () => {
    const at = "2027-01-05T08:00:00.000Z";
    const releases = [
      { version: OLD, kind: "back" as const, at },
      { version: NEW, kind: "release" as const, at },
    ];
    await showDeveloper({ board: board({ report: report({ releases }) }) });
    await press("developer-release");
    expect(await screen.findByText(/^You went back from this version once/)).toBeOnTheScreen();
  });

  it.each([
    [
      "By Asha Rao, from this page",
      [job({ status: "failed", commit: OLD.commit, finishedAt: TODAY })],
    ],
    ["Not from this page, so by hand on the server", []],
  ])("says whose doing the live version is: %s", async (words, history) => {
    await showDeveloper({ board: board({ history }) });
    expect(await screen.findByText(words)).toBeOnTheScreen();
  });

  it("has nothing to press once the newest version is live", async () => {
    await showDeveloper({ board: board(ALL_LIVE) });
    expect(await screen.findByText(/^Nothing to put live/)).toBeOnTheScreen();
    expect(screen.queryByTestId("developer-release")).toBeNull();
  });

  it.each([
    [{ checks: "running" }, /tests of the newest version are still running/],
    [{ checks: "failed" }, /failed, so it can’t go live/],
    [{ weddingLive: "AMPM-2027-0007" }, /A wedding is on.*It is AMPM-2027-0007/],
    [{ freeDiskGb: 3 }, /disk is too full/],
  ] as const)("says why an update waits: %j", async (over, words) => {
    await showDeveloper({ board: board({ report: report(over) }) });
    expect(await screen.findByTestId("developer-reason")).toHaveTextContent(words);
    expect(screen.getByTestId("developer-release")).toBeDisabled();
    // The way back stays open whatever keeps the way forward shut.
    await press("developer-live-more");
    expect(screen.getByTestId("developer-roll-back")).toBeEnabled();
  });

  it("goes back only from the history, after asking, and names what it goes back to", async () => {
    const sent = await showDeveloper();
    await screen.findByTestId("developer-live");
    expect(screen.queryByTestId("developer-roll-back")).toBeNull();
    await press("developer-live-more");
    await press("developer-roll-back");
    expect(await screen.findByText(/go back to “Begin”/)).toBeOnTheScreen();
    expect(screen.getByText(/changed the database, and going back doesn’t undo/)).toBeOnTheScreen();
    await press("developer-roll-back-sheet-confirm");
    await waitFor(() => expect(sent).toEqual([{ path: JOBS, body: { kind: "roll_back" } }]));
  });

  it("keeps the way back where the server has no list of versions yet", async () => {
    await showDeveloper({ board: board({ report: report({ releases: [] }) }) });
    await press("developer-live-more");
    expect(screen.getByText("The version before is “Begin”.")).toBeOnTheScreen();
    expect(screen.getByTestId("developer-roll-back")).toBeEnabled();
  });

  it("asks for the authenticator code first, and again for a new one when it was refused", async () => {
    const words = "That code isn’t right. Enter the one your app shows now";
    const sent = await showDeveloper({
      board: board({ asksForCode: true }),
      change: failure("validation_failed", 400, words, [{ path: "code", message: words }]),
    });
    await press("developer-release");
    await press("developer-release-sheet-confirm");
    expect(await screen.findByText("Six digits")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await fireEvent.changeText(screen.getByTestId("authenticator-code"), "123456");
    await press("developer-release-sheet-confirm");
    const body = { kind: "release", commit: NEW.commit, code: "123456" };
    await waitFor(() => expect(sent).toEqual([{ path: JOBS, body }]));
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByTestId("authenticator-code").props.value).toBe("");
  });

  it("says why AMPM refused, and leaves the question open", async () => {
    const words = "A newer version came in. Look at it first, then put it live";
    await showDeveloper({ change: failure("conflict", 409, words) });
    await press("developer-release");
    await press("developer-release-sheet-confirm");
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByText("Put the newest version live?")).toBeOnTheScreen();
  });

  it("has what each part runs, one by one", async () => {
    await showDeveloper();
    await press("developer-live-more");
    const parts = within(screen.getByTestId("developer-parts"));
    for (const name of ["Server", "Background work", "Website", "Portal"]) {
      expect(parts.getByText(name)).toBeOnTheScreen();
    }
  });

  it("keeps why a job failed, with what the server wrote", async () => {
    const problem = "The new version did not start as it should.";
    const finishedAt = "2027-01-05T09:10:00.000Z";
    const failed = job({ status: "failed", problem, log: "last line", finishedAt });
    await showDeveloper({ board: board({ history: [failed] }) });
    await press("developer-live-more");
    const history = within(screen.getByTestId("developer-history"));
    expect(history.getByText("New version not put live")).toBeOnTheScreen();
    expect(history.getByText(problem)).toBeOnTheScreen();
    await press(`developer-log-${failed.id}`);
    expect(await screen.findByText("last line")).toBeOnTheScreen();
  });
});
