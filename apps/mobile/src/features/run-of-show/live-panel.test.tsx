import type { Cue, FunctionRunOfShow } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { INCIDENTS, incidentsFixture } from "../incidents/incidents.test-utils";
import { dayMe, SANGEET_ID } from "../wedding-readiness/readiness.test-utils";
import {
  failure,
  ok,
  renderWithApi,
  weddingFixture,
  written,
} from "../weddings/weddings.test-utils";
import { RunOfShowPage } from "./run-of-show-page";
import {
  CARS,
  DINNER,
  DOORS,
  PHOTOS,
  RUN_OF_SHOW,
  runOfShowApi,
  runOfShowFixture,
  sheetOf,
} from "./run-of-show.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const page = <RunOfShowPage wedding={weddingFixture({ status: "live" })} />;
/** 21:12 on the evening: the doors are open since 18:34, and dinner was to open at 21:00. */
const NOW = "2027-02-13T15:42:00.000Z";
const OPENED: Cue = {
  ...DOORS,
  ...{ status: "done", startedAt: null, endedAt: "2027-02-13T13:04:00.000Z", version: 2 },
};
const DINNER_ON: Cue = {
  ...DINNER,
  ...{ status: "in_progress", startedAt: "2027-02-13T15:40:00.000Z", version: 2 },
};
const live = (cues: Cue[], overrides: Partial<FunctionRunOfShow> = {}) => {
  const sheet = sheetOf({ isLive: true, cues, ...overrides });
  const fn = { ...sheet.function, wentLiveAt: "2027-02-13T13:00:00.000Z" };
  return runOfShowFixture({ functions: [{ ...sheet, function: fn }] });
};
const EVENING = live([OPENED, DINNER, PHOTOS, CARS]);
const DINNER_STATUS = `${RUN_OF_SHOW}/cues/${DINNER.id}/status`;
const SHIFT = `${RUN_OF_SHOW}/functions/${SANGEET_ID}/shift`;
const withIncidents = { [INCIDENTS]: () => ok(incidentsFixture()) };
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => setToday(NOW));

describe("a function while it goes on (Team-Live, D-420)", () => {
  it("says the time, how late it is, what is now and what is next", async () => {
    await renderWithApi(page, runOfShowApi(dayMe("PM"), EVENING, withIncidents).fetch);
    const panel = within(await screen.findByTestId("live-panel"));
    expect(panel.getByTestId("live-clock")).toHaveTextContent("21:12");
    expect(panel.getByTestId("live-standing")).toHaveTextContent("12 min late");
    expect(panel.getByText("Now")).toBeOnTheScreen();
    expect(panel.getByText("Planned 21:00, until 21:45")).toBeOnTheScreen();
    expect(panel.getByText("Dinner opens")).toBeOnTheScreen();
    expect(panel.getByTestId(`live-next-${PHOTOS.id}`)).toBeOnTheScreen();
    const sheet = within(screen.getByTestId("run-of-show-sheet"));
    expect(sheet.getByText("1 done, 3 to come")).toBeOnTheScreen();
    expect(sheet.getByText("Done 18:34")).toBeOnTheScreen();
    // Everybody reads the one sheet now: nothing is sent, and what is new since the last version is old news.
    expect(screen.queryByTestId("run-of-show-to-crew")).toBeNull();
    expect(screen.queryByTestId("run-of-show-news")).toBeNull();
    expect(await panel.findByTestId("live-report")).toBeOnTheScreen();
  });

  it("starts what lasts a while, and takes the press back", async () => {
    const api = runOfShowApi(dayMe("PM"), EVENING, {
      [DINNER_STATUS]: () => ok(live([OPENED, DINNER_ON, PHOTOS, CARS])),
    });
    await renderWithApi(page, api.fetch);
    expect(screen.queryByTestId("live-undo")).toBeNull();
    await press("live-start");
    expect(await screen.findByText("Since 21:10, until 21:45")).toBeOnTheScreen();
    expect(screen.getByTestId("live-standing")).toHaveTextContent("On time");
    await press("live-undo");
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api).map(({ body }) => body)).toEqual([
      { version: 1, status: "in_progress", skipReason: null },
      { version: 2, status: "pending", skipReason: null },
    ]);
  });

  it("moves the times of what is to come by five minutes, and back", async () => {
    const later = (iso: string) => new Date(Date.parse(iso) + 300_000).toISOString();
    const moved = [DINNER, PHOTOS, CARS].map((cue) => ({ ...cue, startsAt: later(cue.startsAt) }));
    const api = runOfShowApi(dayMe("PM"), EVENING, {
      [SHIFT]: () => ok(live([OPENED, ...moved])),
    });
    await renderWithApi(page, api.fetch);
    await press("live-late");
    expect(await screen.findByText("Planned 21:05, until 21:45")).toBeOnTheScreen();
    await press("live-undo");
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api).map(({ body }) => body)).toEqual([
      { minutes: 5, fromCueId: DINNER.id, seen: DINNER.startsAt },
      { minutes: -5, fromCueId: DINNER.id, seen: later(DINNER.startsAt) },
    ]);
  });

  it("doesn't take back what somebody else changed since", async () => {
    const skipped: Cue = { ...DINNER, status: "skipped", skipReason: "Rain", version: 3 };
    const api = runOfShowApi(dayMe("PM"), EVENING, {
      [DINNER_STATUS]: () => ok(live([OPENED, skipped, PHOTOS, CARS])),
    });
    await renderWithApi(page, api.fetch);
    await press("live-start");
    expect(await screen.findByText("Skipped: Rain")).toBeOnTheScreen();
    expect(screen.queryByTestId("live-undo")).toBeNull();
  });

  it("asks why a moment is skipped", async () => {
    const api = runOfShowApi(dayMe("PM"), EVENING);
    await renderWithApi(page, api.fetch);
    await press("live-skip");
    await press("cue-skip-confirm");
    expect(await screen.findByText("Say why it is skipped")).toBeOnTheScreen();
    expect(written(api)).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId("cue-skip-reason"), " The kitchen is late ");
    await press("cue-skip-confirm");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: DINNER_STATUS,
      body: { version: 1, status: "skipped", skipReason: "The kitchen is late" },
    });
    await waitFor(() => expect(screen.queryByTestId("cue-skip-confirm")).toBeNull());
  });

  it("ends what is still on beside the moment that is due", async () => {
    setToday("2027-02-13T16:00:00.000Z");
    const api = runOfShowApi(dayMe("PM"), live([OPENED, DINNER_ON, PHOTOS, CARS]));
    await renderWithApi(page, api.fetch);
    const now = within(await screen.findByTestId("live-now"));
    expect(now.getByText("The couple’s photos")).toBeOnTheScreen();
    expect(now.getByTestId("live-done")).toBeOnTheScreen();
    await press(`live-on-${DINNER.id}-done`);
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({ version: 2, status: "done" });
  });

  it("lets a mistake be put right from the sheet", async () => {
    const api = runOfShowApi(dayMe("PM"), EVENING);
    await renderWithApi(page, api.fetch);
    await press(`cue-${DOORS.id}-open`);
    expect(screen.queryByTestId(`cue-${DOORS.id}-done`)).toBeNull();
    await press(`cue-${DOORS.id}-back`);
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({ version: 2, status: "pending" });
  });

  it("gives the presses to whoever calls the moment, and to nobody else of the crew", async () => {
    // Zoya, the hotel's or a stylist: they read the sheet and write none of it.
    const reader = dayMe("CD");
    const theirs = { ...DINNER, caller: { userId: reader.principal.userId, name: "Priya" } };
    const api = runOfShowApi(reader, live([OPENED, theirs, PHOTOS, CARS]));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId("live-start")).toBeOnTheScreen();
    expect(screen.getByTestId("live-skip")).toBeOnTheScreen();
    expect(screen.queryByTestId("live-late")).toBeNull();
    expect(screen.getAllByText("You call it").length).toBeGreaterThan(0);
    await screen.unmount();
    await renderWithApi(page, runOfShowApi(reader, EVENING).fetch);
    expect(await screen.findByTestId("live-now")).toBeOnTheScreen();
    for (const id of ["live-start", "live-skip", "live-late"]) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
    expect(screen.queryByTestId(`cue-${PHOTOS.id}-open`)).toBeNull();
  });

  it("says a refusal in the server's words, and keeps nothing to undo", async () => {
    const gone = "Somebody changed this meanwhile. Look at it again";
    const api = runOfShowApi(dayMe("PM"), EVENING, {
      [DINNER_STATUS]: () => failure("conflict", 409, gone),
    });
    await renderWithApi(page, api.fetch);
    await press("live-start");
    expect((await screen.findAllByText(gone)).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("live-undo")).toBeNull();
  });

  it("is over once everything is done, and gone once the function is", async () => {
    const all = [OPENED, DINNER, PHOTOS, CARS].map((cue): Cue => ({ ...cue, status: "done" }));
    await renderWithApi(page, runOfShowApi(dayMe("PM"), live(all)).fetch);
    expect(await screen.findByText("Everything on the sheet is done")).toBeOnTheScreen();
    expect(screen.queryByTestId("live-skip")).toBeNull();
    await screen.unmount();
    const over = live(all);
    const [entry] = over.functions;
    const ended = entry && { ...entry, function: { ...entry.function, endedAt: NOW } };
    const after = runOfShowApi(dayMe("PM"), { ...over, functions: ended ? [ended] : [] });
    await renderWithApi(page, after.fetch);
    expect(await screen.findByText("4 done")).toBeOnTheScreen();
    expect(screen.queryByTestId("live-panel")).toBeNull();
  });
});
