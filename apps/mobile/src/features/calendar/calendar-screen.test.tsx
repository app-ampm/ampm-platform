import type { MeResponse } from "@ampm/core";

import { failure, ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import { CalendarScreen } from "./calendar-screen";
import {
  ANANYA,
  calendarRoutes,
  CHAIRS,
  DECOR,
  DEPOSIT,
  SANGEET,
  VISIT,
} from "./calendar.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const CALENDAR = "/projects-admin/calendar";
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const inDay = (day: string) => within(screen.getByTestId(`day-${day}`));
const asked = ({ sent }: WeddingsApi) =>
  sent.filter(({ path }) => path === CALENDAR).map(({ query }) => query.toString());

async function open(
  routes: Readonly<Record<string, Route>> = calendarRoutes(),
  me: MeResponse = priyasMe(),
): Promise<WeddingsApi> {
  const api = weddingsApi(me, routes);
  await renderWithApi(<CalendarScreen />, api.fetch);
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the team's calendar at a desk (TW-02, D-341)", () => {
  it("shows the month with what is on each day, and today's list under it", async () => {
    const api = await open();
    await screen.findByTestId("calendar-month");
    expect(screen.getByRole("header", { name: "November 2026" })).toBeOnTheScreen();
    expect(
      screen.getByText("One wedding this month, one visit and three things due"),
    ).toBeOnTheScreen();
    expect(asked(api)).toEqual(["from=2026-11-01&to=2026-11-30"]);
    expect(inDay("2026-11-14").getByText("Sangeet, Kapoor and Shah")).toBeOnTheScreen();
    expect(inDay(TODAY.slice(0, 10)).getByText("Today")).toBeOnTheScreen();
    const today = within(screen.getByTestId("calendar-day-panel"));
    expect(today.getByText("Today, Friday 6 November")).toBeOnTheScreen();
    expect(today.getByText("Raj Niwas Palace")).toBeOnTheScreen();
  });

  it("opens the list of a day, and each thing on it where it is looked after", async () => {
    await open();
    await press("day-2026-11-04");
    const sheet = within(await screen.findByTestId("calendar-day"));
    expect(sheet.getByText("Wednesday 4 November")).toBeOnTheScreen();
    expect(sheet.getByText("Late")).toBeOnTheScreen();
    await fireEvent.press(sheet.getByTestId(`entry-${CHAIRS.id}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/tasks/[taskId]",
      params: { taskId: CHAIRS.id },
    });
    await waitFor(() => expect(screen.queryByText("Wednesday 4 November")).toBeNull());
  });

  it("says how many more there are than a day's card has room for", async () => {
    const more = ["a", "b"].map((end) => ({ ...DEPOSIT, id: `${DEPOSIT.id.slice(0, -1)}${end}` }));
    await open(calendarRoutes([VISIT, DEPOSIT, DECOR, ...more]));
    await screen.findByTestId("calendar-month");
    expect(inDay("2026-11-06").getByText("2 more")).toBeOnTheScreen();
  });

  it("narrows to a kind and to one wedding, with how many of each", async () => {
    await open();
    await screen.findByTestId("calendar-month");
    expect(within(screen.getByTestId("calendar-show-due")).getByText("3")).toBeOnTheScreen();
    await press("calendar-show-due");
    expect(screen.queryByTestId("day-2026-11-14")).toBeNull();
    expect(screen.getByText("Three things due this month")).toBeOnTheScreen();
    await press(`calendar-wedding-${ANANYA.id}`);
    expect(within(screen.getByTestId("calendar-show-due")).getByText("2")).toBeOnTheScreen();
    expect(screen.getByText("Two things due this month")).toBeOnTheScreen();
    await press(`calendar-wedding-${ANANYA.id}`);
    expect(screen.getByText("Three things due this month")).toBeOnTheScreen();
  });

  it("goes to the months beside it and back to today", async () => {
    const api = await open();
    expect(screen.queryByTestId("calendar-today")).toBeNull();
    await press("calendar-after");
    expect(await screen.findByRole("header", { name: "December 2026" })).toBeOnTheScreen();
    await press("calendar-today");
    expect(await screen.findByRole("header", { name: "November 2026" })).toBeOnTheScreen();
    await waitFor(() => expect(asked(api)).toContain("from=2026-12-01&to=2026-12-31"));
  });

  it("shows a week in columns, whose entries open", async () => {
    const api = await open();
    await screen.findByTestId("calendar-month");
    await fireEvent.press(screen.getByText("Week"));
    await screen.findByTestId("calendar-week");
    expect(screen.getByRole("header", { name: "This week" })).toBeOnTheScreen();
    expect(screen.getByText(/^2 to 8 November 2026\. /)).toBeOnTheScreen();
    expect(asked(api).at(-1)).toBe("from=2026-11-02&to=2026-11-08");
    expect(screen.getByRole("header", { name: "Fri 6 Nov, today" })).toBeOnTheScreen();
    await press("calendar-after");
    await fireEvent.press(await screen.findByTestId(`entry-${SANGEET.id}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/functions/[functionId]",
      params: { projectId: SANGEET.wedding.id, functionId: SANGEET.id },
    });
  });
});

describe("the team's calendar on a phone", () => {
  beforeEach(() => {
    mockWindow.width = 390;
  });

  it("marks the days and lists the one chosen, today first", async () => {
    await open();
    const panel = () => within(screen.getByTestId("calendar-day-panel"));
    await screen.findByTestId("calendar-month");
    expect(panel().getByText("Today, Friday 6 November")).toBeOnTheScreen();
    await press("day-2026-11-14");
    expect(panel().getByText("Saturday 14 November")).toBeOnTheScreen();
    expect(screen.getByTestId("day-2026-11-14")).toBeSelected();
    await press("day-2026-11-20");
    expect(panel().getByText("Nothing is on.")).toBeOnTheScreen();
  });

  it("keeps the day chosen when it turns to its week, and lists its seven days", async () => {
    await open();
    await press("day-2026-11-14");
    await fireEvent.press(screen.getByText("Week"));
    expect(await screen.findByRole("header", { name: "9 to 15 November 2026" })).toBeOnTheScreen();
    await screen.findByTestId("calendar-week");
    expect(inDay("2026-11-14").getByText("Sangeet")).toBeOnTheScreen();
    expect(inDay("2026-11-10").getByText("Nothing planned")).toBeOnTheScreen();
  });

  it("says so when nothing is on in a week", async () => {
    await open(calendarRoutes([]));
    await screen.findByTestId("calendar-month");
    await fireEvent.press(screen.getByText("Week"));
    expect(await screen.findByText("Nothing on these days")).toBeOnTheScreen();
  });
});

describe("when the calendar cannot be shown", () => {
  it("is not there while weddings are switched off, and asks for nothing", async () => {
    const api = await open(calendarRoutes(), weddingsMe(["PM"], { features: [] }));
    expect(await screen.findByTestId("calendar-off")).toBeOnTheScreen();
    expect(asked(api)).toEqual([]);
  });

  it("says when it did not come, and tries again", async () => {
    let isDown = true;
    await open({
      [CALENDAR]: () => (isDown ? failure("internal", 500) : ok({ entries: [CHAIRS] })),
    });
    const again = await screen.findByRole("button", { name: /try again/i });
    isDown = false;
    await fireEvent.press(again);
    expect(await screen.findByTestId("calendar-month")).toBeOnTheScreen();
    expect(CHAIRS.wedding?.id).toBe(WEDDING_ID);
  });
});
