import type { TaskSummary } from "@ampm/core";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { TasksScreen, type TasksScreenProps } from "./tasks-screen";
import {
  CHAIRS,
  DONE,
  HENNA,
  KAPOOR,
  onBothWeddings,
  overviewFixture,
  PERMIT,
  taskDetailFixture,
  taskFixture,
  taskRoutes,
} from "./tasks.test-utils";

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: mockReplace }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
type Api = ReturnType<typeof weddingsApi>;
const lists = ({ sent }: Api) =>
  sent.filter(({ path }) => path === "/tasks").map(({ query }) => query.toString());

async function open(
  props: Omit<TasksScreenProps, "tabBar"> = {},
  me = onBothWeddings(),
  routes = taskRoutes(),
): Promise<Api> {
  const api = weddingsApi(me, routes);
  await renderWithApi(<TasksScreen {...props} />, api.fetch);
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe("the tasks (TW-70, D-319)", () => {
  it("groups them under the days they are due by, what is late first", async () => {
    await open();
    expect(await screen.findByRole("header", { name: "3 to do this week" })).toBeOnTheScreen();
    expect(screen.getByText("One is late, for Ananya & Kabir")).toBeOnTheScreen();
    const late = within(await screen.findByTestId("tasks-late"));
    expect(late.getByText(CHAIRS.title)).toBeOnTheScreen();
    expect(late.getByText(/, two days late$/)).toBeOnTheScreen();
    expect(late.getByText("Under way")).toBeOnTheScreen();
    const today = within(screen.getByTestId("tasks-today"));
    expect(today.getByText(/, by 14:00$/)).toBeOnTheScreen();
    expect(today.getByText("Urgent")).toBeOnTheScreen();
    const week = within(screen.getByTestId("tasks-week"));
    expect(week.getByText("Ananya & Kabir, Mehendi, by Monday")).toBeOnTheScreen();
    // The reader's own say so; somebody else's have a name.
    expect(week.getByText("You")).toBeOnTheScreen();
    expect(within(screen.getByTestId("tasks-undated")).getByText("AMPM")).toBeOnTheScreen();
    expect(screen.queryByTestId("tasks-later")).toBeNull();
  });

  it("says a row in one breath, and opens its page", async () => {
    await open();
    const name = "Confirm the henna artist, Ananya & Kabir, Mehendi, by Monday, Priya Manager";
    await fireEvent.press(await screen.findByLabelText(name));
    const href = { pathname: "/tasks/[taskId]", params: { taskId: HENNA.id } };
    expect(mockPush).toHaveBeenCalledWith(href);
  });

  it("opens on everyone's for a Project Manager", async () => {
    const api = await open();
    await screen.findByTestId("tasks-late");
    expect(lists(api)).toEqual(["who=everyone&limit=100&state=open"]);
  });

  it("opens on their own for someone who looks after nobody else's", async () => {
    const api = await open({}, weddingsMe(["VC"]));
    await screen.findByTestId("tasks-late");
    expect(lists(api)).toEqual(["who=mine&limit=100&state=open"]);
    // Whose they are goes without saying.
    expect(screen.queryByText("Priya Manager")).toBeNull();
  });

  it("opens on everyone's from a wedding's page, whoever comes from there", async () => {
    const api = await open({ projectId: WEDDING_ID }, onBothWeddings(weddingsMe(["VC"])));
    await screen.findByTestId("tasks-late");
    expect(lists(api)).toEqual([`who=everyone&limit=100&projectId=${WEDDING_ID}&state=open`]);
  });

  it("narrows to one wedding, whose numbers it then shows", async () => {
    const api = await open();
    await press(`tasks-wedding-${KAPOOR.id}`);
    // Its name is on the chip, so the line under the heading leaves it out.
    expect(await screen.findByText("One is late")).toBeOnTheScreen();
    expect(lists(api).at(-1)).toBe(`who=everyone&limit=100&projectId=${KAPOOR.id}&state=open`);
    const overviews = api.sent.filter(({ path }) => path === "/tasks/overview");
    expect(overviews.at(-1)?.query.get("projectId")).toBe(KAPOOR.id);
  });

  it("keeps the chip of a wedding with nothing left open", async () => {
    const none = { late: 0, today: 0, week: 0, later: 0, undated: 0 };
    const routes = taskRoutes({
      "/tasks": () => ok({ items: [], nextCursor: null }),
      "/tasks/overview": () => ok(overviewFixture({ counts: none, weddings: [] })),
    });
    await open({ projectId: WEDDING_ID }, onBothWeddings(), routes);
    expect(await screen.findByText("Nothing to do")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Nothing due this week" })).toBeOnTheScreen();
    expect(await screen.findByLabelText(/^This wedding/)).toBeOnTheScreen();
  });

  it("shows how far along each is, and what is done", async () => {
    const api = await open();
    await screen.findByTestId("tasks-late");
    await fireEvent.press(screen.getByText("By progress"));
    expect(await screen.findByTestId("tasks-blocked")).toBeOnTheScreen();
    await waitFor(() => expect(lists(api)).toHaveLength(4));
    expect(lists(api).map((query) => query.split("state=")[1])).toEqual([
      "open",
      "not_started",
      "in_progress",
      "blocked",
    ]);
    await fireEvent.press(screen.getByText("Done"));
    expect(await screen.findByTestId("tasks-done")).toBeOnTheScreen();
    expect(lists(api).at(-1)).toContain("state=closed");
  });

  it("says when nothing matches a search", async () => {
    const none = { items: [], nextCursor: null };
    await open({}, onBothWeddings(), taskRoutes({ "/tasks": () => ok(none) }));
    await fireEvent.changeText(await screen.findByTestId("tasks-search"), "marquee");
    expect(await screen.findByText("No tasks match")).toBeOnTheScreen();
  });

  it("shows the tasks on a phone, with the way to a new one, and the search once asked for", async () => {
    mockWindow.width = 390;
    await open();
    expect(await screen.findByTestId(`task-${PERMIT.id}-tick`)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Tasks" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "New task" })).toBeOnTheScreen();
    expect(screen.queryByTestId("tasks-search")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Search tasks" }));
    expect(await screen.findByTestId("tasks-search")).toBeOnTheScreen();
  });

  it("chooses whose and which wedding's in one row on a phone", async () => {
    mockWindow.width = 390;
    const api = await open({ isMine: true });
    await screen.findByTestId("tasks-late");
    expect(screen.queryByTestId("tasks-who")).toBeNull();
    expect(lists(api).at(-1)).toBe("who=mine&limit=100&state=open");
    await press("tasks-everyone");
    await waitFor(() => expect(lists(api).at(-1)).toBe("who=everyone&limit=100&state=open"));
    await press(`tasks-wedding-${KAPOOR.id}`);
    expect(await screen.findByText("One is late")).toBeOnTheScreen();
    expect(lists(api).at(-1)).toContain(`who=everyone&limit=100&projectId=${KAPOOR.id}`);
  });
});

describe("ticking a task off its list", () => {
  it("marks it as done, and takes it back", async () => {
    let task: TaskSummary = HENNA;
    const move = `/tasks/${HENNA.id}/status`;
    const routes = taskRoutes({
      "/tasks": () => ok({ items: [task], nextCursor: null }),
      [move]: (init) => {
        task = { ...task, ...(JSON.parse(String(init?.body)) as Pick<TaskSummary, "status">) };
        return ok(taskDetailFixture({ status: task.status }));
      },
    });
    const api = await open({}, onBothWeddings(), routes);
    const box = await screen.findByTestId(`task-${HENNA.id}-tick`);
    expect(box).toHaveAccessibleName(`Done: ${HENNA.title}`);
    await fireEvent.press(box);
    expect(await screen.findByText(`Done: ${HENNA.title}`)).toBeOnTheScreen();
    expect(screen.getByTestId(`task-${HENNA.id}-tick`)).toBeChecked();
    await fireEvent.press(await screen.findByText("Undo"));
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api).map(({ path, body }) => [path, body])).toEqual([
      [`/tasks/${HENNA.id}/status`, { status: "completed" }],
      [`/tasks/${HENNA.id}/status`, { status: "in_progress" }],
    ]);
    await waitFor(() => expect(screen.getByTestId(`task-${HENNA.id}-tick`)).not.toBeChecked());
  });

  it("puts the box back when the server refuses, and says why", async () => {
    const refusal = "Another task must be done first";
    const routes = { [`/tasks/${HENNA.id}/status`]: () => failure("conflict", 409, refusal) };
    await open({}, onBothWeddings(), taskRoutes(routes));
    await press(`task-${HENNA.id}-tick`);
    expect(await screen.findByText(refusal)).toBeOnTheScreen();
    expect(screen.getByTestId(`task-${HENNA.id}-tick`)).not.toBeChecked();
  });

  it("dims the box of one that isn't theirs to tick, and of one that waits", async () => {
    const waits = taskFixture({ id: CHAIRS.id, waitingFor: 1 });
    const items = [waits, { ...PERMIT, wedding: KAPOOR }];
    const routes = taskRoutes({ "/tasks": () => ok({ items, nextCursor: null }) });
    await open({}, weddingsMe(["VC"]), routes);
    expect(await screen.findByTestId(`task-${PERMIT.id}-tick`)).toBeDisabled();
    expect(screen.getByTestId(`task-${waits.id}-tick`)).toBeDisabled();
    expect(screen.getByText("Waits for another")).toBeOnTheScreen();
  });

  it("opens one again from what is done", async () => {
    const routes = taskRoutes({
      "/tasks": () => ok({ items: [DONE], nextCursor: null }),
      [`/tasks/${DONE.id}/status`]: () => ok(taskDetailFixture()),
    });
    const api = await open({}, onBothWeddings(), routes);
    await fireEvent.press(await screen.findByText("Done"));
    await press(`task-${DONE.id}-tick`);
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toEqual({ status: "in_progress" });
  });
});

describe("who sees the tasks", () => {
  it("says so while weddings are switched off, and asks for nothing", async () => {
    const api = await open({}, { ...onBothWeddings(), features: [] });
    expect(await screen.findByTestId("tasks-off")).toBeOnTheScreen();
    expect(lists(api)).toEqual([]);
  });

  it("asks a signed-out person to sign in instead of loading for ever", async () => {
    await open({}, onBothWeddings(), { "/me": () => failure("unauthenticated", 401) });
    expect(await screen.findByText("Sign in to view the tasks")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("offers to try again when the list fails", async () => {
    await open({}, onBothWeddings(), taskRoutes({ "/tasks": () => failure("internal", 500) }));
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });
});
