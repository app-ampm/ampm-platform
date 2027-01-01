import type { WeddingToday } from "@ampm/core";

import { everyAnswer } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { EVENING, ROSTER, rosterFixture, SANGEET } from "../roster/roster.test-utils";
import {
  failure,
  ok,
  renderWithApi,
  WEDDING_ID,
  weddingsApi,
  written,
} from "../weddings/weddings.test-utils";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { TeamHome } from "./team-home";
import { QUIET } from "./team-home.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const TODAY = "/projects-admin/today";
const STATUS = `${ROSTER}/shifts/${EVENING.id}/status`;
const wedding = { id: WEDDING_ID, name: "Rhea & Aarav" };
const today = (overrides: Partial<WeddingToday> = {}): WeddingToday => ({
  ...{ wedding, functions: [SANGEET], shifts: [EVENING], call: null },
  ...overrides,
});
const ON = { ...SANGEET, wentLiveAt: "2027-02-13T14:00:00.000Z" };
const CALL = {
  ...{ id: "018f0000-0000-7000-8000-000000900901", functionId: SANGEET.id },
  ...{ title: "The cake", startsAt: "2027-02-13T16:30:00.000Z" },
};

const open = async (weddings: readonly WeddingToday[] | "down") => {
  const me = dayMe("CD");
  const api = weddingsApi(me, {
    ...QUIET,
    [TODAY]: () => (weddings === "down" ? failure("internal", 500) : ok({ weddings })),
    [STATUS]: () => ok(rosterFixture({ shifts: [{ ...EVENING, status: "on_duty" }] })),
  });
  await everyAnswer(await renderWithApi(<TeamHome me={me} />, api.fetch));
  await waitFor(() => expect(screen.queryByTestId("home-loading")).toBeNull());
  return api;
};

beforeEach(() => {
  setToday("2027-02-13T10:20:00.000Z");
  mockPush.mockClear();
});

describe("the weddings that are on today, on the team's first page (TW-01, D-421)", () => {
  it("say what is on and what is the reader's, with the way to the day", async () => {
    const api = await open([today()]);
    const card = within(await screen.findByTestId(`today-${WEDDING_ID}`));
    expect(card.getByText(/^Sangeet, 19:30/)).toBeOnTheScreen();
    expect(card.queryByText("Live")).toBeNull();
    await fireEvent.press(card.getByRole("button", { name: "I’m here" }));
    const body = { status: "on_duty", version: EVENING.version };
    await waitFor(() => expect(written(api)).toMatchObject([{ path: STATUS, body }]));
    await fireEvent.press(card.getByTestId(`today-open-${WEDDING_ID}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/today",
      params: { projectId: WEDDING_ID },
    });
  });

  it("name the next moment the reader calls, once it goes on", async () => {
    await open([today({ functions: [ON], call: CALL })]);
    const card = within(await screen.findByTestId(`today-${WEDDING_ID}`));
    expect(card.getByText("Live")).toBeOnTheScreen();
    expect(card.getByText("You call next: The cake, 22:00")).toBeOnTheScreen();
  });

  it("are not there on a quiet day, and say so when they could not be read", async () => {
    await open([]);
    expect(screen.queryByTestId(/^today-/)).toBeNull();
    await screen.unmount();
    await open("down");
    expect(await screen.findByText("What is on today")).toBeOnTheScreen();
  });
});
