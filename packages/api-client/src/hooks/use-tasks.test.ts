import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddTaskComment,
  useAddTaskFile,
  useAddTaskLink,
  useAddTaskStep,
  useRemoveTaskFile,
  useRemoveTaskLink,
  useRemoveTaskStep,
  useTaskComments,
  useTaskFileLink,
  useUpdateTaskStep,
} from "./use-task-parts";
import {
  tasksSearch,
  useAddTask,
  useMoveTask,
  useRemoveTask,
  useTask,
  useTaskOptions,
  useTaskOverview,
  useTasks,
  useUpdateTask,
} from "./use-tasks";
import { useWeddingChanges } from "./use-wedding-changes";
import { useLateWeddings, useWeddingLate } from "./use-wedding-late";

/* The team's tasks: what is asked for, what is sent, what is kept, and what is read again after. */

const ID = "0192f1a0-0000-7000-8000-0000000f0001";
const OTHER = "0192f1a0-0000-7000-8000-0000000f0002";
const WEDDING = "0192f1a0-0000-7000-8000-0000000f0003";
const ONE = `/tasks/${ID}`;

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess?: (answer: unknown) => void;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  invalidated: [] as unknown[],
  removed: [] as unknown[],
  cached: [] as unknown[],
  answer: {} as unknown,
  sent: [] as unknown[][],
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => {
  const read = (options: unknown) => {
    seen.query = options;
    return {};
  };
  return {
    useQuery: read,
    useInfiniteQuery: read,
    useMutation: (options: unknown) => {
      seen.mutation = options;
      return {};
    },
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
      removeQueries: ({ queryKey }: { queryKey: unknown }) => seen.removed.push(queryKey),
      setQueryData: (...set: unknown[]) => seen.cached.push(set),
      getQueryData: () => undefined,
      getQueriesData: () => [],
    }),
  };
});
vi.mock("../provider", () => {
  const send = async (path: string, options: object) => {
    const { schema: _schema, ...rest } = options as { schema: unknown };
    seen.sent.push([path, rest]);
    return seen.answer;
  };
  return {
    useApiClient: () => ({
      request: send,
      upload: send,
      get: async (path: string) => {
        seen.asked.push(path);
        return seen.answer;
      },
      mediaUrl: (url: string) => `https://api.test${url}`,
    }),
  };
});

function useMutationOf(useHook: () => unknown): Mutation {
  useHook();
  return seen.mutation as Mutation;
}
function useQueryOf(useHook: () => unknown): Query {
  useHook();
  return seen.query as Query;
}

afterEach(() => {
  Object.assign(seen, {
    invalidated: [],
    removed: [],
    cached: [],
    answer: {},
    sent: [],
    asked: [],
  });
});

describe("reading tasks", () => {
  it("names only what was asked for", () => {
    expect(tasksSearch({})).toBe("");
    expect(tasksSearch({ who: "mine", when: "due", limit: 5 })).toBe("?who=mine&when=due&limit=5");
  });

  it.each([
    ["a list", () => useTasks({ when: "late" }), "/tasks?when=late"],
    ["the counts", () => useTaskOverview({ who: "mine" }), "/tasks/overview?who=mine"],
    ["one", () => useTask(ID), ONE],
    ["the form's choices", () => useTaskOptions(null), "/tasks/options"],
    ["a wedding's choices", () => useTaskOptions(WEDDING), `/tasks/options?projectId=${WEDDING}`],
    ["the talk", () => useTaskComments(ID), `${ONE}/comments`],
  ])("asks for %s under the tasks' one key", async (_what, useHook, path) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey[0]).toBe("tasks");
  });

  it("asks for the page after the one it has", async () => {
    const { queryFn } = useQueryOf(() => useTasks({ who: "mine" }));
    await queryFn({ pageParam: OTHER });
    expect(seen.asked).toEqual([`/tasks?who=mine&cursor=${OTHER}`]);
  });
});

describe("writing tasks", () => {
  const given = { title: "Confirm the cars", ownerUserId: OTHER };
  it.each([
    ["a new one", () => useAddTask(), given, ["/tasks", { method: "POST", body: given }]],
    [
      "an edit",
      () => useUpdateTask(ID),
      { title: "x" },
      [ONE, { method: "PATCH", body: { title: "x" } }],
    ],
    [
      "a move, without its id in the body",
      () => useMoveTask(),
      { taskId: ID, status: "blocked", blockedReason: "No answer" },
      [
        `${ONE}/status`,
        { method: "POST", body: { status: "blocked", blockedReason: "No answer" } },
      ],
    ],
    [
      "a step",
      () => useAddTaskStep(ID),
      { title: "x" },
      [`${ONE}/steps`, { method: "POST", body: { title: "x" } }],
    ],
    [
      "a tick",
      () => useUpdateTaskStep(ID),
      { stepId: OTHER, isDone: true },
      [`${ONE}/steps/${OTHER}`, { method: "PATCH", body: { isDone: true } }],
    ],
    [
      "a step taken off",
      () => useRemoveTaskStep(ID),
      OTHER,
      [`${ONE}/steps/${OTHER}`, { method: "DELETE" }],
    ],
    [
      "what it waits for",
      () => useAddTaskLink(ID),
      OTHER,
      [`${ONE}/waits-for`, { method: "POST", body: { taskId: OTHER } }],
    ],
    [
      "what it waits for no more",
      () => useRemoveTaskLink(ID),
      OTHER,
      [`${ONE}/waits-for/${OTHER}`, { method: "DELETE" }],
    ],
    [
      "a file taken off",
      () => useRemoveTaskFile(ID),
      OTHER,
      [`${ONE}/files/${OTHER}`, { method: "DELETE" }],
    ],
  ])("sends %s, keeps the answer and reads the lists again", async (_what, useHook, body, sent) => {
    const { mutationFn, onSuccess, onSettled } = useMutationOf(useHook);
    await mutationFn(body);
    expect(seen.sent).toEqual([sent]);
    onSuccess?.({ id: ID });
    expect(seen.cached).toEqual([[["tasks", ID], { id: ID }]]);
    onSettled?.();
    expect(seen.invalidated).toEqual([["tasks"]]);
  });

  it("reads the weddings again after a look at one of their changes, and after no other task", () => {
    const { onSuccess } = useMutationOf(() => useMoveTask());
    onSuccess?.({ id: ID, looksAgainAt: null });
    expect(seen.invalidated).toEqual([]);
    onSuccess?.({ id: ID, looksAgainAt: "wedding_dates" });
    expect(seen.invalidated).toEqual([["projects-admin", "weddings", "list"]]);
  });

  it("asks for a wedding's large changes under the tasks they are given out as", async () => {
    const { queryKey, queryFn } = useQueryOf(() => useWeddingChanges(WEDDING));
    await queryFn({});
    expect(seen.asked).toEqual([`/projects-admin/weddings/${WEDDING}/changes`]);
    expect(queryKey[0]).toBe("tasks");
  });

  it("asks for what is late on every wedding and on one, under the tasks too", async () => {
    const everywhere = useQueryOf(() => useLateWeddings());
    const one = useQueryOf(() => useWeddingLate(WEDDING));
    await everywhere.queryFn({});
    await one.queryFn({});
    expect(seen.asked).toEqual([
      "/projects-admin/late",
      `/projects-admin/weddings/${WEDDING}/late`,
    ]);
    expect(everywhere.queryKey).toEqual(["tasks", "late", "everywhere"]);
    expect(one.queryKey).toEqual(["tasks", "late", WEDDING]);
  });

  it("forgets one that was taken off", async () => {
    const { mutationFn, onSuccess } = useMutationOf(() => useRemoveTask(ID));
    await mutationFn();
    expect(seen.sent).toEqual([[ONE, { method: "DELETE" }]]);
    onSuccess?.({ id: ID });
    expect(seen.removed).toEqual([["tasks", ID]]);
    expect(seen.invalidated).toEqual([["tasks"]]);
  });

  it("reads the talk again after a word is added to it", async () => {
    const { mutationFn, onSuccess } = useMutationOf(() => useAddTaskComment(ID));
    await mutationFn("Which gate?");
    expect(seen.sent).toEqual([
      [`${ONE}/comments`, { method: "POST", body: { body: "Which gate?" } }],
    ]);
    onSuccess?.({});
    expect(seen.invalidated).toEqual([["tasks", ID, "comments"]]);
  });

  it("sends a file under its name, and opens one through a link of the API's own", async () => {
    await useMutationOf(() => useAddTaskFile(ID)).mutationFn({ title: "Car list", file: "a" });
    expect(seen.sent).toEqual([
      [`${ONE}/files?title=Car+list`, { body: "a", contentType: "application/octet-stream" }],
    ]);
    seen.answer = { url: "/documents/link/abc", expiresAt: "2027-01-01T00:00:00.000Z" };
    const link = await useMutationOf(() => useTaskFileLink(ID)).mutationFn(OTHER);
    expect(link).toMatchObject({ url: "https://api.test/documents/link/abc" });
  });
});
