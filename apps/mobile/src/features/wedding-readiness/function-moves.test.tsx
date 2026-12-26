import type { FunctionChecks, FunctionReadiness, WeddingProjectStatus } from "@ampm/core";
import type { StaffRole } from "@ampm/policy";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  failure,
  ok,
  renderWithApi,
  WEDDING_ID,
  weddingFixture,
  written,
} from "../weddings/weddings.test-utils";
import { functionMoves } from "./function-moves";
import {
  dayMe,
  HEADCOUNT,
  readinessApi,
  readinessFixture,
  sangeet,
  SANGEET_ID,
  THE_WEEK_BEFORE,
} from "./readiness.test-utils";
import { WeddingReadinessPage } from "./wedding-readiness-page";

/* A function live, over, and back again (AC-13.1, D-419). */

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const THE_EVENING = "2027-02-13T14:05:00.000Z";
const PATH = `/projects-admin/weddings/${WEDDING_ID}/functions/${SANGEET_ID}`;
const BEGAN = { wentLiveAt: "2027-02-13T14:02:00.000Z", endedAt: null };

const standing = (readiness: FunctionReadiness, times: object = {}): FunctionChecks => {
  const entry = sangeet([HEADCOUNT]);
  return { ...entry, readiness, function: { ...entry.function, ...times } };
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

/** The Checks page over a Sangeet that stands here, answering `verb` with what comes of it. */
async function show(
  entry: FunctionChecks,
  verb: string,
  answer: () => Response,
  role: Parameters<typeof dayMe>[0] = "PM",
) {
  const api = readinessApi(dayMe(role), readinessFixture({ functions: [entry] }), {
    [`${PATH}/${verb}`]: answer,
  });
  const wedding = weddingFixture({ status: "ready" });
  await renderWithApi(<WeddingReadinessPage wedding={wedding} />, api.fetch);
  return api;
}

describe("functionMoves (permission-matrix §7)", () => {
  const staff = (role: StaffRole, projectIds = [WEDDING_ID]) =>
    ({ type: "staff", userId: "u1", roles: [role], projectIds }) as const;
  const movesOf = (
    role: StaffRole,
    readiness: FunctionReadiness,
    { at = THE_EVENING, status = "ready" as WeddingProjectStatus } = {},
  ) => {
    const wedding = { id: WEDDING_ID, status };
    return functionMoves(staff(role), wedding, standing(readiness), new Date(at));
  };

  it("begins, ends and takes back for whoever runs the wedding", () => {
    for (const role of ["PM", "SA"] as const) {
      expect(movesOf(role, "ready", { at: THE_WEEK_BEFORE })).toEqual(["go-live"]);
      expect(movesOf(role, "live")).toEqual(["finish", "take-back"]);
      expect(movesOf(role, "completed")).toEqual(["take-back"]);
      expect(movesOf(role, "blocked")).toEqual([]);
    }
  });

  it("begins for Hospitality on its day alone, and is nobody else's", () => {
    expect(movesOf("HL", "ready")).toEqual(["go-live"]);
    expect(movesOf("HL", "ready", { at: THE_WEEK_BEFORE })).toEqual([]);
    expect(movesOf("HL", "live")).toEqual(["take-back"]);
    expect(movesOf("VC", "ready")).toEqual([]);
  });

  it("waits for a wedding that is getting ready, and stops with one on hold", () => {
    for (const status of ["planning", "approvals", "on_hold", "closed"] as const) {
      expect(movesOf("PM", "ready", { status })).toEqual([]);
    }
    expect(movesOf("PM", "ready", { status: "pre_production" })).toEqual(["go-live"]);
    expect(functionMoves(null, weddingFixture(), standing("ready"), new Date())).toEqual([]);
  });
});

describe("a function on its day (TW-74)", () => {
  beforeEach(() => setToday(THE_EVENING));

  it("goes live once more is asked, and says since when", async () => {
    const live = readinessFixture({ functions: [standing("live", BEGAN)] });
    const api = await show(standing("ready"), "go-live", () => ok(live), "HL");
    await press(`function-go-live-${SANGEET_ID}`);
    expect(await screen.findByText("Has the Sangeet begun?")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await press("function-move-confirm");
    expect(await screen.findByText("The Sangeet is live")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([{ method: "POST", path: `${PATH}/go-live`, body: {} }]);
    expect(await screen.findByText("It has been going on since 13 Feb, 19:32.")).toBeOnTheScreen();
    expect(screen.queryByTestId(`function-finish-${SANGEET_ID}`)).toBeNull();
  });

  it("AC-13.1: says which check keeps it, and stays where it was", async () => {
    const open = "“Fire permit” is still open, so the Sangeet can’t go live yet";
    await show(standing("ready"), "go-live", () => failure("conflict", 409, open));
    await press(`function-go-live-${SANGEET_ID}`);
    await press("function-move-confirm");
    expect(await screen.findByText(open)).toBeOnTheScreen();
    expect(screen.getByTestId("function-move-confirm")).toBeOnTheScreen();
  });

  it("is taken back with a reason, from where it was seen", async () => {
    const over = { ...BEGAN, endedAt: "2027-02-13T18:20:00.000Z" };
    const live = readinessFixture({ functions: [standing("live", BEGAN)] });
    const api = await show(standing("completed", over), "take-back", () => ok(live));
    expect(await screen.findByText("It ended 13 Feb, 23:50.")).toBeOnTheScreen();
    await press(`function-take-back-${SANGEET_ID}`);
    await press("function-move-confirm");
    expect(screen.getByText("Give a reason of at least 3 characters.")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    const reason = "The band plays on";
    await fireEvent.changeText(screen.getByTestId("function-move-reason"), ` ${reason} `);
    await press("function-move-confirm");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { path: `${PATH}/take-back`, body: { from: "completed", reason } },
      ]),
    );
    expect(await screen.findByText("The Sangeet is going on again")).toBeOnTheScreen();
  });
});
