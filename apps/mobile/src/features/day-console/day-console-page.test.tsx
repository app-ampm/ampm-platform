import type { MeResponse, Shift } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { journeyFixture, TRAVEL, travelFixture } from "../travel/travel.test-utils";
import { INCIDENTS, incidentsFixture, VAN, WATER } from "../incidents/incidents.test-utils";
import { EVENING, KABIR, ROSTER, rosterFixture, shiftFixture } from "../roster/roster.test-utils";
import {
  DOORS,
  HALDI_SHEET,
  PHOTOS,
  RUN_OF_SHOW,
  runOfShowFixture,
  sheetOf,
} from "../run-of-show/run-of-show.test-utils";
import {
  dayMe,
  READINESS,
  readinessFixture,
  SANGEET_ID,
} from "../wedding-readiness/readiness.test-utils";
import {
  failure,
  ok,
  renderWithApi,
  weddingFixture,
  weddingsApi,
  written,
} from "../weddings/weddings.test-utils";
import {
  CHECK_INS,
  checkInsFixture,
  doorMe,
  doorOf,
  ROHAN_IN,
} from "../check-ins/check-ins.test-utils";
import { DayConsolePage } from "./day-console-page";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

/** 16:20 on the Sangeet's day, with everybody due since 16:00; it begins at half past seven. */
const AFTERNOON = "2027-02-13T10:50:00.000Z";
/** 21:12 that evening. */
const NIGHT = "2027-02-13T15:42:00.000Z";
const BEGUN = { wentLiveAt: "2027-02-13T13:00:00.000Z" };
const LIVE = runOfShowFixture({
  functions: [
    HALDI_SHEET,
    sheetOf({
      isLive: true,
      cues: [{ ...DOORS, status: "done", endedAt: "2027-02-13T13:04:00.000Z" }, PHOTOS],
      function: { ...sheetOf().function, ...BEGUN },
    }),
  ],
});
/** Kabir from 16:00 to 01:00 too, whom nobody has seen yet. */
const KABIRS = shiftFixture({
  ...EVENING,
  id: "018f0000-0000-7000-8000-000000900111",
  person: KABIR,
});
const statusOf = ({ id }: Shift): string => `${ROSTER}/shifts/${id}/status`;

/** Whoever reads is Priya, who has a shift of their own. */
const asPriya = (me: MeResponse): MeResponse => ({
  ...me,
  principal: { ...me.principal, userId: EVENING.person.id },
});

const open = async (
  me: MeResponse,
  routes: Parameters<typeof weddingsApi>[1] = {},
  status: "live" | "closed" = "live",
) => {
  const roster = () => ok(rosterFixture({ shifts: [EVENING, KABIRS] }));
  const api = weddingsApi(me, {
    [RUN_OF_SHOW]: () => ok(runOfShowFixture()),
    [READINESS]: () => ok(readinessFixture()),
    [INCIDENTS]: () => ok(incidentsFixture()),
    [ROSTER]: roster,
    [statusOf(EVENING)]: roster,
    [statusOf(KABIRS)]: roster,
    ...routes,
  });
  await renderWithApi(<DayConsolePage wedding={weddingFixture({ status })} />, api.fetch);
  await screen.findByTestId("day-console");
  return api;
};

beforeEach(() => {
  setToday(AFTERNOON);
  mockPush.mockClear();
});

describe("the console before a function begins (TW-76, D-421)", () => {
  it("names what is next, how long there is, and how ready it is", async () => {
    await open(dayMe("PM"));
    expect(screen.getByRole("header", { name: "The Sangeet is next" })).toBeOnTheScreen();
    const next = within(screen.getByTestId("console-next"));
    expect(next.getByTestId("console-until")).toHaveTextContent("In 3 h 10 min");
    await fireEvent.press(next.getByTestId("console-to-checks"));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/weddings/[projectId]/readiness" }),
    );
    // The Haldi was the day before.
    const today = within(await screen.findByTestId("console-functions"));
    expect(today.getByTestId(`console-function-${SANGEET_ID}`)).toBeOnTheScreen();
    expect(today.queryByText("Haldi")).toBeNull();
  });

  it("lets somebody say that they are here, and whoever writes the roster say it of others", async () => {
    const api = await open(asPriya(dayMe("PM")));
    const mine = within(await screen.findByTestId("my-duty"));
    expect(mine.getByText("You’re on from 16:00 to 01:00")).toBeOnTheScreen();
    await fireEvent.press(mine.getByRole("button", { name: "I’m here" }));
    const duty = within(screen.getByTestId("console-duty"));
    expect(duty.getByText("2 missing")).toBeOnTheScreen();
    const kabir = within(duty.getByTestId(`on-duty-${KABIRS.id}`));
    expect(kabir.getByText("Should be here since 16:00")).toBeOnTheScreen();
    await fireEvent.press(kabir.getByRole("button", { name: `${KABIR.name}: Here` }));
    await waitFor(() => expect(written(api)).toHaveLength(2));
    const body = { status: "on_duty", version: EVENING.version };
    expect(written(api)).toMatchObject([
      { path: statusOf(EVENING), body },
      { path: statusOf(KABIRS), body },
    ]);
  });

  it("has their own times alone for somebody who writes no roster", async () => {
    const roster = rosterFixture({ shifts: [EVENING], people: [] });
    await open(asPriya(dayMe("CD")), { [ROSTER]: () => ok(roster) });
    expect(await screen.findByTestId("my-duty")).toBeOnTheScreen();
    expect(screen.queryByTestId("console-duty")).toBeNull();
    expect(screen.queryByTestId("console-arriving")).toBeNull();
  });
});

describe("the console while a function goes on (Team-Console)", () => {
  beforeEach(() => setToday(NIGHT));

  it("has the moment to see to, and what is open with how long it is", async () => {
    await open(dayMe("PM"), { [RUN_OF_SHOW]: () => ok(LIVE) });
    expect(screen.getByRole("header", { name: "Sangeet, tonight" })).toBeOnTheScreen();
    const live = within(screen.getByTestId("live-panel"));
    expect(live.getByTestId("live-clock")).toHaveTextContent("21:12");
    const incidents = within(await screen.findByTestId("console-incidents"));
    expect(incidents.getByText("Incidents, 2 open")).toBeOnTheScreen();
    const van = within(incidents.getByTestId(`incident-row-${VAN.id}`));
    expect(van.getByText("3 hours")).toBeOnTheScreen();
    const rows = incidents.getAllByTestId(/^incident-row-/).map(({ props }) => props.testID);
    expect(rows).toEqual([WATER.id, VAN.id].map((id) => `incident-row-${id}`));
  });

  it("reports an incident without leaving the page (AC-14.1)", async () => {
    const reported = incidentsFixture({ incidents: [{ ...VAN, reportedAt: NIGHT }] });
    const api = await open(dayMe("HL"), {
      [RUN_OF_SHOW]: () => ok(LIVE),
      [INCIDENTS]: (init) =>
        ok(init?.method === "POST" ? reported : incidentsFixture({ incidents: [] })),
    });
    const panel = within(await screen.findByTestId("console-incidents"));
    expect(panel.getByText("Nothing is open.")).toBeOnTheScreen();
    await fireEvent.press(panel.getByTestId("live-report"));
    await fireEvent.changeText(await screen.findByTestId("incident-text"), "The van is late");
    await fireEvent.press(screen.getByRole("radio", { name: /^Cars/ }));
    await fireEvent.press(screen.getByRole("radio", { name: /^Medium/ }));
    await fireEvent.press(screen.getByTestId("incident-report-save"));
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(await panel.findByText("Just now")).toBeOnTheScreen();
  });

  it("says which part could not be read, and keeps the others", async () => {
    await open(dayMe("PM"), {
      [RUN_OF_SHOW]: () => ok(LIVE),
      [ROSTER]: () => failure("internal", 500),
    });
    expect(await screen.findByText("On duty")).toBeOnTheScreen();
    expect(screen.getByTestId("live-panel")).toBeOnTheScreen();
    expect(await screen.findByTestId("console-incidents")).toBeOnTheScreen();
  });

  it("has who arrives within the hour, for whoever reads the travel", async () => {
    const soon = journeyFixture({ date: "2027-02-13", time: "21:50" });
    const later = journeyFixture({
      id: `${soon.id.slice(0, -4)}0999`,
      date: soon.date,
      time: "23:55",
    });
    const me = { ...dayMe("HL"), features: ["weddings", "wedding_day", "guests"] };
    await open(me, {
      [RUN_OF_SHOW]: () => ok(LIVE),
      [TRAVEL]: () => ok(travelFixture({ journeys: [soon, later] })),
    });
    const arriving = within(await screen.findByTestId("console-arriving"));
    expect(arriving.getByTestId(`due-${soon.id}`)).toBeOnTheScreen();
    expect(arriving.queryByTestId(`due-${later.id}`)).toBeNull();
  });
});

describe("who is in the room, on the console (D-422)", () => {
  const inside = { [CHECK_INS]: () => ok(checkInsFixture(doorOf({ inside: [ROHAN_IN] }))) };

  it("is counted on the function’s day, with the way to check guests in", async () => {
    await open(doorMe("PM"), inside);
    const door = within(await screen.findByTestId("console-door"));
    const [isIn, toCome] = ["in", "to-come"].map((key) =>
      door.getByTestId(`console-door-figures-${key}`),
    );
    expect(isIn).toHaveTextContent("1In, of 2");
    expect(toCome).toHaveTextContent("1Still to come");
    // Nobody came without a yes, so nothing is said of it.
    expect(door.queryByText("Came without a yes")).toBeNull();
    await fireEvent.press(door.getByTestId("console-check-in"));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/weddings/[projectId]/check-in" }),
    );
  });

  it("is not there while the guests are switched off", async () => {
    await open(dayMe("PM"), inside);
    expect(await screen.findByTestId("console-functions")).toBeOnTheScreen();
    expect(screen.queryByTestId("console-door")).toBeNull();
  });
});

describe("the console of a wedding that is closed (D-432)", () => {
  it("has nobody due any more, and nobody to call", async () => {
    const calm = () => ok(incidentsFixture({ incidents: [] }));
    await open(dayMe("HL"), { [INCIDENTS]: calm });
    expect(await screen.findByTestId("console-call-lead")).toBeOnTheScreen();
    await screen.unmount();
    await open(dayMe("PM"), { [INCIDENTS]: calm }, "closed");
    expect(await screen.findByText("Nothing is open.")).toBeOnTheScreen();
    expect(screen.queryByTestId("console-call-lead")).toBeNull();
    expect(screen.queryByTestId("console-duty")).toBeNull();
    expect(screen.queryByTestId("live-report")).toBeNull();
  });
});
