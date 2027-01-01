import { onlineManager } from "@tanstack/react-query";
import type { ReactElement } from "react";

import { phoneOf } from "@ampm/api-client";
import { meResponse, type MeResponse } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { DashboardScreen } from "@/features/dashboard/dashboard-screen";
import { ArrivalsScreen } from "@/features/arrivals/arrivals-screen";
import { arrivalsApi } from "@/features/arrivals/arrivals.test-utils";
import { INCIDENTS, incidentsFixture, NOW } from "@/features/incidents/incidents.test-utils";
import { ROSTER, rosterFixture } from "@/features/roster/roster.test-utils";
import { RUN_OF_SHOW, runOfShowFixture } from "@/features/run-of-show/run-of-show.test-utils";
import { TaskScreen } from "@/features/tasks/task-screen";
import { TasksScreen } from "@/features/tasks/tasks-screen";
import { TASK_ID, taskRoutes } from "@/features/tasks/tasks.test-utils";
import { TravelScreen } from "@/features/travel/travel-screen";
import { functionRoutes, SANGEET } from "@/features/wedding-functions/wedding-functions.test-utils";
import { PRODUCTION, productionFixture } from "@/features/wedding-production/production.test-utils";
import {
  dayMe,
  READINESS,
  readinessFixture,
} from "@/features/wedding-readiness/readiness.test-utils";
import { FunctionScreen } from "@/features/wedding-functions/function-screen";
import { WeddingScreen } from "@/features/weddings/wedding-screen";
import type { WeddingSection } from "@/features/weddings/wedding-here";
import { WeddingsListScreen } from "@/features/weddings/weddings-list-screen";
import { WEDDING_ID, weddingSummaryFixture } from "@/features/weddings/weddings.test-utils";
import { DayKeeper } from "@/lib/day-store/day-keeper";
import { testFile } from "@/lib/day-store/day-store.test-utils";

import {
  createTestQueryClient,
  offlineFetch,
  ok,
  renderWithApi,
  TEST_API_BASE,
} from "../../test/api";
import { setToday } from "../../test/clock";
import { screen, waitFor } from "../../test/render";
import { pullWeddings } from "./pull-weddings";

/* AC-13.5, AC-14.5 and AC-33.1: every page of a wedding's day opens on a phone without a signal, though nobody opened it
   before. */

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    setParams: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ projectId: "0192f3a0-7d3e-7b1a-9c2f-0000000000a1" }),
  usePathname: () => "/weddings",
}));

const me: MeResponse = {
  ...dayMe("PM"),
  features: ["weddings", "guests", "wedding_day", "team_look"],
};
const NAMED = {
  closesAfterHours: 72,
  signInEndsAt: null,
  weddings: [{ wedding: weddingSummaryFixture(), from: "2027-02-05", until: "2027-02-16" }],
};
const api = arrivalsApi(me, {
  routes: {
    ...functionRoutes(),
    ...taskRoutes(),
    "/day-phone/weddings": () => ok(NAMED),
    [READINESS]: () => ok(readinessFixture()),
    [RUN_OF_SHOW]: () => ok(runOfShowFixture()),
    [INCIDENTS]: () => ok(incidentsFixture()),
    [ROSTER]: () => ok(rosterFixture()),
    [PRODUCTION]: () => ok(productionFixture()),
  },
});

let made = 0;
const random = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;

async function pulled() {
  const keeper = new DayKeeper({ file: testFile(), random });
  const { client } = phoneOf(keeper)({
    asked: { baseUrl: TEST_API_BASE, fetch: api.fetch },
    queries: createTestQueryClient(),
  });
  await client.request("/me", { schema: meResponse });
  await pullWeddings({
    api: client,
    keeper,
    me,
    signal: new AbortController().signal,
    now: new Date(NOW),
  });
  return keeper;
}

const wedding = (section: WeddingSection) => (
  <WeddingScreen projectId={WEDDING_ID} section={section} />
);
/** Each page a phone opens without a signal, and something only its own answer says. */
const PAGES: readonly (readonly [string, ReactElement, string | RegExp])[] = [
  ["the weddings", <WeddingsListScreen key="page" />, "12 to 14 February 2027"],
  ["the functions", wedding("functions"), /Ghat Side Lawn/],
  ["the checks", wedding("readiness"), "Sound check"],
  ["the run of show", wedding("run-of-show"), "Dinner opens"],
  ["the incidents", wedding("incidents"), "Water near the stage cable"],
  ["the roster", wedding("roster"), "Function lead"],
  ["the artists", wedding("production"), "Dhol for the entry"],
  [
    "a function",
    <FunctionScreen key="page" projectId={WEDDING_ID} functionId={SANGEET.id} />,
    "The couple’s dance",
  ],
  ["a task", <TaskScreen key="page" taskId={TASK_ID} />, "Get her number"],
  ["the journeys", <TravelScreen key="page" />, "Going home Monday 15 February"],
  ["the arrivals", <ArrivalsScreen key="page" />, "Rao family, 2"],
];
const NO_SIGNAL = uiCopy.offline.description;

/** Opens a page on a phone that AMPM has just gone out of reach of. */
async function open(page: ReactElement) {
  const kept = await pulled();
  onlineManager.setOnline(false);
  await renderWithApi(page, offlineFetch, { kept });
}

beforeEach(() => setToday(NOW));
afterEach(() => onlineManager.setOnline(true));

it.each(PAGES)("shows %s", async (_name, page, words) => {
  await open(page);
  expect((await screen.findAllByText(words)).length).toBeGreaterThan(0);
});

it("shows a wedding with one line for all that needs a signal", async () => {
  await open(wedding("overview"));
  expect(await screen.findByText("The functions, day by day")).toBeOnTheScreen();
  expect(screen.getByText("Raj Niwas Palace")).toBeOnTheScreen();
  expect(await screen.findByTestId("needs-signal")).toBeOnTheScreen();
  expect(await screen.findByText("Yours to do")).toBeOnTheScreen();
  await waitFor(() => expect(screen.queryByText("Try again")).toBeNull());
  expect(screen.queryByText(NO_SIGNAL)).toBeNull();
});

it("opens on the weddings it keeps when the day itself can't be read", async () => {
  await open(<DashboardScreen />);
  expect(await screen.findByText("Your wedding still opens")).toBeOnTheScreen();
  expect(
    screen.getByRole("link", { name: /^Ananya & Kabir, 12 to 14 February/ }),
  ).toBeOnTheScreen();
  expect(screen.queryByText(NO_SIGNAL)).toBeNull();
});

it("opens the tasks on one's own, which are all it keeps", async () => {
  await open(<TasksScreen />);
  expect(await screen.findByText("Nothing for you to do")).toBeOnTheScreen();
  expect(screen.queryByText(NO_SIGNAL)).toBeNull();
});
