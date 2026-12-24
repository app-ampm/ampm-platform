import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { TaskSheet } from "./task-sheet";
import {
  ANANYA,
  onBothWeddings,
  optionsFixture,
  PRIYA,
  TASK_ID,
  taskDetailFixture,
  taskRoutes,
  ZOYA,
} from "./tasks.test-utils";

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const choose = async (testID: string, label: string) => {
  await press(testID);
  const options = await screen.findAllByText(label);
  await fireEvent.press(options.at(-1)!);
};
const onClose = jest.fn();

async function open(
  { task = null, projectId = null }: Partial<Parameters<typeof TaskSheet>[0]> = {},
  me = onBothWeddings(),
  routes = {},
) {
  const api = weddingsApi(me, taskRoutes(routes, task ?? undefined));
  await renderWithApi(
    <TaskSheet task={task} projectId={projectId} open onClose={onClose} />,
    api.fetch,
  );
  await screen.findByTestId("task-sheet");
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  onClose.mockClear();
});

describe("giving a task out", () => {
  it("asks for what it is, its wedding and who does it before sending anything", async () => {
    const api = await open();
    // Whom it can go to depends on the wedding.
    expect(screen.getByTestId("task-owner")).toBeDisabled();
    await press("task-submit");
    expect(await screen.findByText("Say what needs doing")).toBeOnTheScreen();
    expect(screen.getByText("Choose the wedding it is for")).toBeOnTheScreen();
    expect(screen.getByText("Choose the wedding first")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });

  it("sends it for the wedding the list was showing", async () => {
    const api = await open({ projectId: WEDDING_ID });
    await fireEvent.changeText(screen.getByTestId("task-title"), "  Confirm the henna artist ");
    await waitFor(() => expect(screen.getByTestId("task-owner")).toBeEnabled());
    await choose("task-owner", ZOYA.name);
    await press("task-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: "/tasks",
      body: {
        title: "Confirm the henna artist",
        projectId: WEDDING_ID,
        ownerUserId: ZOYA.id,
        functionId: null,
        dueDate: null,
        dueTime: null,
        priority: "normal",
        description: null,
      },
    });
    expect(await screen.findByText("Priya Manager has it now")).toBeOnTheScreen();
    expect(onClose).toHaveBeenCalled();
  });

  it("offers AMPM's own work only to someone who may give it out", async () => {
    const routes = { "/tasks/options": () => ok(optionsFixture({ canBeOnNoWedding: true })) };
    const api = await open({}, weddingsMe(["SA"]), routes);
    await fireEvent.changeText(screen.getByTestId("task-title"), "Renew the insurance");
    await choose("task-wedding", "No wedding");
    await choose("task-owner", PRIYA.name);
    await press("task-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({ projectId: null, ownerUserId: PRIYA.id });
  });

  it("starts who does it afresh when another wedding is chosen", async () => {
    const api = await open({ projectId: WEDDING_ID });
    await waitFor(() => expect(screen.getByTestId("task-owner")).toBeEnabled());
    await choose("task-owner", ZOYA.name);
    await choose("task-wedding", "Kapoor and Shah");
    await press("task-submit");
    expect(await screen.findByText("Choose who does it")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });

  it("shows the server's refusal on its field", async () => {
    const message = "Choose someone on this wedding";
    const details = [{ path: "ownerUserId", message }];
    const routes = {
      "/tasks": () => failure("validation_failed", 422, "Check the task", details),
    };
    await open({ projectId: WEDDING_ID }, onBothWeddings(), routes);
    await fireEvent.changeText(screen.getByTestId("task-title"), "Confirm the henna artist");
    await waitFor(() => expect(screen.getByTestId("task-owner")).toBeEnabled());
    await choose("task-owner", ZOYA.name);
    await press("task-submit");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("changing a task", () => {
  it("sends only what changed, and keeps its wedding", async () => {
    const api = await open({ task: taskDetailFixture(), projectId: ANANYA.id });
    expect(screen.queryByTestId("task-wedding")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("task-title"), "Confirm the henna artists");
    await press("task-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PATCH",
      path: `/tasks/${TASK_ID}`,
      body: { title: "Confirm the henna artists" },
    });
  });

  it("closes without asking the server when nothing changed", async () => {
    const api = await open({ task: taskDetailFixture() });
    await press("task-submit");
    expect(onClose).toHaveBeenCalled();
    expect(written(api)).toEqual([]);
  });
});
