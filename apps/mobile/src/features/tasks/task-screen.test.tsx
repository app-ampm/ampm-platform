import { ME_QUERY_KEY } from "@ampm/api-client";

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
import { TaskScreen } from "./task-screen";
import {
  CHAIRS,
  commentFixture,
  linkedFixture,
  onBothWeddings,
  PERMIT,
  PRIYA,
  stepFixture,
  TASK_ID,
  taskDetailFixture,
  taskRoutes,
  ZOYA,
} from "./tasks.test-utils";

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
    replace: mockReplace,
    canGoBack: () => false,
  }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const hasNone = (...testIDs: readonly string[]) => {
  for (const testID of testIDs) expect(screen.queryByTestId(testID)).toBeNull();
};

/** The page once it knows what its reader may do: before that, a missing button proves nothing. */
async function open(task = taskDetailFixture(), me = onBothWeddings(), routes = {}) {
  const api = weddingsApi(me, taskRoutes(routes, task));
  const client = await renderWithApi(<TaskScreen taskId={TASK_ID} />, api.fetch);
  await waitFor(() => expect(client.getQueryState(ME_QUERY_KEY)?.status).toBe("success"));
  return api;
}

/** Someone on Vendors, who neither does the task nor runs its wedding. */
const onlooker = () => weddingsMe(["VC"]);
const wrote = async (api: Awaited<ReturnType<typeof open>>, count = 1) => {
  await waitFor(() => expect(written(api)).toHaveLength(count));
  return written(api).map(({ method, path, body }) => [
    method,
    path.replace(`/tasks/${TASK_ID}`, ""),
    body,
  ]);
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe("one task (TW-71, D-319)", () => {
  it.each([1440, 390])("shows what it is, who does it and by when, at %i wide", async (width) => {
    mockWindow.width = width;
    await open();
    expect(
      await screen.findByRole("header", { name: "Confirm the henna artist" }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("task-status")).toHaveTextContent("Not started");
    expect(screen.getByText("Forty guests want it before the lunch.")).toBeOnTheScreen();
    const details = within(screen.getByTestId("task-details"));
    expect(details.getByText("Priya Manager")).toBeOnTheScreen();
    expect(details.getByText("Monday 9 November 2026")).toBeOnTheScreen();
    expect(details.getByText("1 November 2026")).toBeOnTheScreen();
    expect(within(screen.getByTestId("task-steps")).getByText("1 of 2")).toBeOnTheScreen();
    expect(within(screen.getByTestId("task-files")).getByText("PDF, 1.2 MB")).toBeOnTheScreen();
    expect(await screen.findByText("Zoya Creative, today, 09:20")).toBeOnTheScreen();
    expect(
      screen.getByText("Ananya & Kabir, Mehendi. You do it, by Monday 9 November."),
    ).toBeOnTheScreen();
    // Nothing is wrong with it, so nothing says so.
    hasNone("task-band-late", "task-band-stuck", "task-band-nobody", "task-waits", "task-closed");
  });

  it("opens the wedding and the function it is for", async () => {
    await open();
    await press("task-open-function");
    expect(mockPush).toHaveBeenCalledTimes(1);
    await press("task-open-wedding");
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID } }),
    );
  });

  it("says the same of one that isn't theirs and of one that isn't there", async () => {
    const missing = { [`/tasks/${TASK_ID}`]: () => failure("not_found", 404) };
    const api = weddingsApi(onBothWeddings(), taskRoutes(missing));
    await renderWithApi(<TaskScreen taskId={TASK_ID} />, api.fetch);
    expect(await screen.findByText("This task isn’t here")).toBeOnTheScreen();
  });

  it("gives a reader who may only look nothing to press", async () => {
    await open(taskDetailFixture({ steps: [], files: [] }), onlooker());
    await screen.findByTestId("task-details");
    hasNone("task-done", "task-edit", "task-standing", "task-steps", "task-files", "link-add");
  });
});

describe("what someone should know first", () => {
  it("says how late it is, and who waits for it", async () => {
    const links = { waitsFor: [], holdsUp: [linkedFixture()] };
    await open(taskDetailFixture({ dueDate: "2026-11-04", links }));
    const band = within(await screen.findByTestId("task-band-late"));
    expect(band.getByText("Two days late")).toBeOnTheScreen();
    expect(
      band.getByText("It was due on Wednesday 4 November. Another task waits for it."),
    ).toBeOnTheScreen();
  });

  it("says why it is stuck, and moves it on", async () => {
    const blockedReason = "The hotel hasn’t sent the plan";
    const api = await open(taskDetailFixture({ status: "blocked", blockedReason }));
    expect(await screen.findByText(blockedReason)).toBeOnTheScreen();
    await press("task-resume");
    expect(await wrote(api)).toEqual([["POST", "/status", { status: "in_progress" }]]);
  });

  it("asks for someone else when nobody can open it any more", async () => {
    await open(taskDetailFixture({ isUnattended: true, dueDate: "2026-11-04" }));
    expect(await screen.findByText("Nobody is on it")).toBeOnTheScreen();
    hasNone("task-band-late");
    await press("task-give");
    expect(await screen.findByTestId("task-sheet")).toBeOnTheScreen();
  });

  it("names the task it waits for, and can't be finished until then", async () => {
    const links = { waitsFor: [linkedFixture()], holdsUp: [] };
    await open(taskDetailFixture({ waitingFor: 1, links }));
    expect(await screen.findByText(`It waits for “${PERMIT.title}”`)).toBeOnTheScreen();
    await screen.findByTestId("task-edit");
    hasNone("task-done", "task-start");
  });

  it("says when it was done, and opens it again", async () => {
    const closedAt = "2026-11-05T09:00:00.000Z";
    const api = await open(taskDetailFixture({ status: "completed", closedAt }));
    expect(await screen.findByText("Done on 5 November 2026")).toBeOnTheScreen();
    // What it says stays as it was, though the receipt may still be added.
    expect(await screen.findByTestId("file-add")).toBeOnTheScreen();
    hasNone("task-edit", "step-add", "task-band-late");
    await fireEvent.press(screen.getByRole("button", { name: "Open it again" }));
    expect(await wrote(api)).toEqual([["POST", "/status", { status: "in_progress" }]]);
  });
});

describe("moving a task along", () => {
  it("opens the form to give it to someone else", async () => {
    await open();
    await fireEvent.press(await screen.findByRole("button", { name: "Give it to someone" }));
    expect(await screen.findByTestId("task-sheet")).toBeOnTheScreen();
  });

  // From the heading at a desk; under the steps on a phone, and only there.
  it.each([1440, 390])("marks it as done, at %i wide", async (width) => {
    mockWindow.width = width;
    const api = await open();
    await fireEvent.press(await screen.findByRole("button", { name: "Mark as done" }));
    expect(await wrote(api)).toEqual([["POST", "/status", { status: "completed" }]]);
  });

  it("starts it", async () => {
    const api = await open();
    await press("task-start");
    expect(await wrote(api)).toEqual([["POST", "/status", { status: "in_progress" }]]);
    expect(await screen.findByText("It’s under way")).toBeOnTheScreen();
  });

  it("asks what it is stuck on before saying so", async () => {
    const api = await open();
    await press("task-stick");
    await fireEvent.press(await screen.findByRole("button", { name: "Say it’s stuck" }));
    expect(await screen.findByText("Say what it is stuck on")).toBeOnTheScreen();
    expect(written(api)).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId("task-stuck-reason"), "  No hall plan  ");
    await fireEvent.press(screen.getByRole("button", { name: "Say it’s stuck" }));
    expect(await wrote(api)).toEqual([
      ["POST", "/status", { status: "blocked", blockedReason: "No hall plan" }],
    ]);
  });

  it("cancels it only once asked", async () => {
    const api = await open();
    await press("task-cancel");
    expect(await screen.findByText("Cancel this task?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Cancel the task" }));
    expect(await wrote(api)).toEqual([["POST", "/status", { status: "cancelled" }]]);
  });

  it("takes one given out by mistake off, and leaves its page", async () => {
    const task = taskDetailFixture();
    const api = await open(task, onBothWeddings(), {
      [`/tasks/${TASK_ID}`]: (init: RequestInit | undefined) =>
        ok(init?.method === "DELETE" ? { id: TASK_ID } : task),
    });
    await press("task-remove");
    const buttons = await screen.findAllByRole("button", { name: "Take it off" });
    await fireEvent.press(buttons.at(-1)!);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/tasks"));
    expect((await wrote(api))[0]?.[0]).toBe("DELETE");
  });
});

describe("its steps", () => {
  it("ticks one in place", async () => {
    const api = await open();
    const step = stepFixture();
    // The box is locked until the page knows that its reader may tick it.
    await screen.findByTestId("step-new");
    await press(`step-${step.id}-tick`);
    expect(await wrote(api)).toEqual([["PATCH", `/steps/${step.id}`, { isDone: true }]]);
  });

  it("adds the next one, and stays open for the one after", async () => {
    const api = await open();
    const field = await screen.findByTestId("step-new");
    expect(screen.getByTestId("step-add")).toBeDisabled();
    await fireEvent.changeText(field, " Pay the deposit ");
    await press("step-add");
    expect(await wrote(api)).toEqual([["POST", "/steps", { title: "Pay the deposit" }]]);
    await waitFor(() => expect(screen.getByTestId("step-new")).toHaveDisplayValue(""));
  });

  it("sends what the field holds on Return, and keeps what is typed after it", async () => {
    const api = await open();
    const field = await screen.findByTestId("step-new");
    await fireEvent.changeText(field, "Pay the deposi");
    // Return can arrive before the last letter is drawn.
    await fireEvent(field, "submitEditing", { nativeEvent: { text: "Pay the deposit" } });
    await fireEvent.changeText(field, "Ring the florist");
    expect(await wrote(api)).toEqual([["POST", "/steps", { title: "Pay the deposit" }]]);
    await screen.findByTestId("step-add");
    expect(screen.getByTestId("step-new")).toHaveDisplayValue("Ring the florist");
  });

  it("holds a step again when it didn't get there", async () => {
    await open(taskDetailFixture(), onBothWeddings(), {
      [`/tasks/${TASK_ID}/steps`]: () => failure("conflict", 409, "This task is closed"),
    });
    await fireEvent.changeText(await screen.findByTestId("step-new"), "Pay the deposit");
    await press("step-add");
    expect(await screen.findByText("This task is closed")).toBeOnTheScreen();
    expect(screen.getByTestId("step-new")).toHaveDisplayValue("Pay the deposit");
  });

  it("changes only what was changed on one", async () => {
    const api = await open();
    const step = stepFixture();
    await press(`step-${step.id}-change`);
    await fireEvent.changeText(await screen.findByTestId("step-title"), "Ask for three samples");
    await press("step-submit");
    expect(await wrote(api)).toEqual([
      ["PATCH", `/steps/${step.id}`, { title: "Ask for three samples" }],
    ]);
  });

  it("takes one off", async () => {
    const api = await open();
    const step = stepFixture();
    await press(`step-${step.id}-change`);
    await press("step-remove");
    expect((await wrote(api))[0]?.slice(0, 2)).toEqual(["DELETE", `/steps/${step.id}`]);
    expect(await screen.findByText("The step is off")).toBeOnTheScreen();
  });
});

describe("the talk about it", () => {
  it("shows whose words are the reader's own, and sends the next", async () => {
    const mine = commentFixture({ author: PRIYA });
    const api = await open(taskDetailFixture(), onBothWeddings(), {
      [`/tasks/${TASK_ID}/comments`]: () => ok({ items: [mine], nextCursor: null }),
    });
    expect(await screen.findByText("You, today, 09:20")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("task-comment-field"), "Book her");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect((await wrote(api))[0]).toEqual(["POST", "/comments", { body: "Book her" }]);
  });
});

describe("what it waits for", () => {
  it("offers the wedding's other open tasks, and shows a refusal under the choice", async () => {
    const refusal = "That task already waits for this one";
    const details = [{ path: "taskId", message: refusal }];
    const api = await open(taskDetailFixture(), onBothWeddings(), {
      [`/tasks/${TASK_ID}/waits-for`]: () =>
        failure("validation_failed", 422, "Check the task", details),
    });
    await press("link-add");
    await press("link-task");
    // Never itself.
    expect(await screen.findByText(CHAIRS.title)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText(CHAIRS.title));
    await press("link-submit");
    expect(await screen.findByText(refusal)).toBeOnTheScreen();
    expect((await wrote(api))[0]).toEqual(["POST", "/waits-for", { taskId: CHAIRS.id }]);
  });

  it("stops waiting", async () => {
    const other = linkedFixture();
    const links = { waitsFor: [other], holdsUp: [linkedFixture({ id: CHAIRS.id, owner: ZOYA })] };
    const api = await open(taskDetailFixture({ links, waitingFor: 1 }), onBothWeddings(), {
      [`/tasks/${TASK_ID}/waits-for/${other.id}`]: () => ok(taskDetailFixture()),
    });
    // The other side is that task's to undo.
    await screen.findByTestId(`link-${other.id}-remove`);
    hasNone(`link-${CHAIRS.id}-remove`);
    await press(`link-${other.id}-remove`);
    expect((await wrote(api))[0]?.slice(0, 2)).toEqual(["DELETE", `/waits-for/${other.id}`]);
  });

  it("hides the links from a reader who may not see them", async () => {
    await open(taskDetailFixture({ links: null }));
    await screen.findByTestId("task-details");
    hasNone("task-links");
  });
});
