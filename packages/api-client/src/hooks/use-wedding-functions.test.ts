import { afterEach, describe, expect, it, vi } from "vitest";

import { useClientFunction, useClientFunctions } from "./use-client-functions";
import {
  useAddProgrammeLine,
  useFunctionProgramme,
  useRemoveProgrammeLine,
  useUpdateProgrammeLine,
} from "./use-function-programme";
import {
  useCreateFunctionType,
  useFunctionTypes,
  useUpdateFunctionType,
} from "./use-function-types";
import {
  useAddFunction,
  useCancelFunction,
  useConfirmFunction,
  useFunctionOptions,
  useRemoveFunction,
  useUpdateFunction,
  useUpdateFunctionLogistics,
  useUpdateFunctionLook,
  useWeddingFunction,
  useWeddingFunctions,
} from "./use-wedding-functions";

/* A wedding's functions: what is asked for, what is sent, what is kept, and what is read again after. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const FUNCTION = "0192f1a0-0000-7000-8000-0000000c0001";
const LINE = "0192f1a0-0000-7000-8000-0000000d0001";
const PATH = `/projects-admin/weddings/${PROJECT}/functions`;
const KEY = ["projects-admin", "weddings", PROJECT, "functions"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown, given?: unknown) => void;
  readonly onError: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  invalidated: [] as unknown[],
  removed: [] as unknown[],
  cached: [] as unknown[],
  request: vi.fn(async () => ({})),
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useMutation: (options: unknown) => {
    seen.mutation = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
    removeQueries: ({ queryKey }: { queryKey: unknown }) => seen.removed.push(queryKey),
    setQueryData: (...set: unknown[]) => seen.cached.push(set),
  }),
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => seen.asked.push(path),
  }),
}));

function useMutationOf(useHook: () => unknown): Mutation {
  useHook();
  return seen.mutation as Mutation;
}
function useQueryOf(useHook: () => unknown): Query {
  useHook();
  return seen.query as Query;
}

afterEach(() => {
  seen.invalidated = [];
  seen.removed = [];
  seen.cached = [];
  seen.request.mockClear();
  seen.asked = [];
});

describe("a wedding's functions", () => {
  it.each([
    ["the list", () => useWeddingFunctions(PROJECT), "", []],
    ["one", () => useWeddingFunction(PROJECT, FUNCTION), `/${FUNCTION}`, [FUNCTION]],
    ["what the form offers", () => useFunctionOptions(PROJECT), "/options", ["options"]],
    [
      "its programme",
      () => useFunctionProgramme(PROJECT, FUNCTION),
      `/${FUNCTION}/programme`,
      [FUNCTION, "programme"],
    ],
  ])(
    "asks for %s at its own address, under the team's one key",
    async (_what, useHook, path, key) => {
      const { queryKey, queryFn } = useQueryOf(useHook);
      await queryFn({});
      expect(seen.asked).toEqual([`${PATH}${path}`]);
      expect(queryKey).toEqual([...KEY, ...key]);
    },
  );

  it("asks nothing of someone who may not add one", () => {
    expect(useQueryOf(() => useFunctionOptions(PROJECT, { enabled: false })).enabled).toBe(false);
  });

  it("sends each change to its own address, and only what it was given", async () => {
    const made = { functionTypeId: LINE, name: "Sangeet", functionDate: "2027-11-21" };
    await useMutationOf(() => useAddFunction(PROJECT)).mutationFn(made);
    await useMutationOf(() => useUpdateFunction(PROJECT, FUNCTION)).mutationFn({ name: "Garba" });
    await useMutationOf(() => useUpdateFunctionLook(PROJECT, FUNCTION)).mutationFn({ theme: null });
    const notes = { logisticsNotes: "Service gate" };
    await useMutationOf(() => useUpdateFunctionLogistics(PROJECT, FUNCTION)).mutationFn(notes);
    await useMutationOf(() => useConfirmFunction(PROJECT, FUNCTION)).mutationFn();
    await useMutationOf(() => useCancelFunction(PROJECT, FUNCTION)).mutationFn();
    await useMutationOf(() => useRemoveFunction(PROJECT)).mutationFn(FUNCTION);
    const one = `${PATH}/${FUNCTION}`;
    expect(seen.request.mock.calls).toMatchObject([
      [PATH, { method: "POST", body: made }],
      [one, { method: "PATCH", body: { name: "Garba" } }],
      [`${one}/look`, { method: "PATCH", body: { theme: null } }],
      [`${one}/logistics`, { method: "PATCH", body: notes }],
      [`${one}/confirm`, { method: "POST" }],
      [`${one}/cancel`, { method: "POST" }],
      [one, { method: "DELETE" }],
    ]);
  });

  it("keeps the function it was answered with, and reads the rest again, refused or not", () => {
    const answer = { id: FUNCTION, status: "cancelled" };
    const { onSuccess, onError } = useMutationOf(() => useCancelFunction(PROJECT, FUNCTION));
    onSuccess(answer);
    expect(seen.cached).toEqual([[[...KEY, FUNCTION], answer]]);
    // A new day has people look again, which is a task for each of them.
    expect(seen.invalidated).toEqual([KEY, ["tasks"]]);
    onError();
    expect(seen.invalidated).toHaveLength(3);
  });

  it("keeps the list a removal answers with, and forgets the one taken off", () => {
    const left = { items: [] };
    useMutationOf(() => useRemoveFunction(PROJECT)).onSuccess(left, FUNCTION);
    expect(seen.cached).toEqual([[KEY, left]]);
    expect(seen.removed).toEqual([[...KEY, FUNCTION]]);
  });
});

describe("a function's programme", () => {
  it("sends each line to its own address, and keeps the programme as answered", async () => {
    const line = { startTime: "20:15", title: "Performances" };
    const add = useMutationOf(() => useAddProgrammeLine(PROJECT, FUNCTION));
    await add.mutationFn(line);
    const change = { itemId: LINE, body: { clientVisible: true } };
    await useMutationOf(() => useUpdateProgrammeLine(PROJECT, FUNCTION)).mutationFn(change);
    await useMutationOf(() => useRemoveProgrammeLine(PROJECT, FUNCTION)).mutationFn(LINE);
    const lines = `${PATH}/${FUNCTION}/programme`;
    expect(seen.request.mock.calls).toMatchObject([
      [lines, { method: "POST", body: line }],
      [`${lines}/${LINE}`, { method: "PATCH", body: change.body }],
      [`${lines}/${LINE}`, { method: "DELETE" }],
    ]);
    add.onSuccess({ items: [] });
    expect(seen.cached).toEqual([[[...KEY, FUNCTION, "programme"], { items: [] }]]);
    // A refusal may mean that the function was cancelled: all of them are read again.
    add.onError();
    expect(seen.invalidated).toEqual([KEY]);
  });
});

describe("the kinds of function", () => {
  it("are read and written at their own address, and a write reads the weddings again", async () => {
    await useQueryOf(() => useFunctionTypes()).queryFn({});
    expect(seen.asked).toEqual(["/projects-admin/function-types"]);
    await useMutationOf(() => useCreateFunctionType()).mutationFn({ name: "Cocktail" });
    const update = useMutationOf(() => useUpdateFunctionType());
    await update.mutationFn({ id: LINE, body: { isActive: false } });
    expect(seen.request.mock.calls).toMatchObject([
      ["/projects-admin/function-types", { method: "POST", body: { name: "Cocktail" } }],
      [`/projects-admin/function-types/${LINE}`, { method: "PATCH", body: { isActive: false } }],
    ]);
    update.onSuccess({});
    expect(seen.invalidated).toEqual([
      ["projects-admin", "function-types"],
      ["projects-admin", "weddings"],
    ]);
  });
});

describe("the family's functions", () => {
  it("are asked for at the family's own address, under the family's own key", async () => {
    const list = useQueryOf(() => useClientFunctions(PROJECT));
    await list.queryFn({});
    const path = `/projects/weddings/${PROJECT}/functions`;
    expect(list.queryKey).toEqual(["projects", "weddings", PROJECT, "functions"]);
    await useQueryOf(() => useClientFunction(PROJECT, FUNCTION)).queryFn({});
    expect(seen.asked).toEqual([path, `${path}/${FUNCTION}`]);
  });
});
