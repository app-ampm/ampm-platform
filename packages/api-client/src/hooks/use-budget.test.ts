import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddBudgetLine,
  useBudgetLine,
  useBudgetLineCosts,
  useRemoveBudgetLine,
  useUpdateBudgetLine,
  useWeddingBudget,
  useWeddingBudgetCosts,
} from "./use-budget";
import {
  useAddBudgetProposal,
  useBudgetLineHistory,
  useBudgetProposals,
} from "./use-budget-behind";
import {
  useBudgetCategories,
  useCreateBudgetCategory,
  useUpdateBudgetCategory,
} from "./use-budget-categories";
import {
  useAskAboutBudget,
  useCorrectApprovedAmount,
  useShareBudgetLines,
  useTakeBackBudgetAsk,
} from "./use-budget-family";
import { useClientBudget, useClientBudgetLine } from "./use-client-budget";

/* A wedding's budget: what is asked for and where it is kept, what is sent, and what is read again after. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const LINE = "0192f1a0-0000-7000-8000-0000000e0001";
const PATH = `/projects-admin/weddings/${PROJECT}/budget`;
const KEY = ["projects-admin", "weddings", PROJECT, "budget"];
const APPROVALS = ["approvals-admin", "approvals"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess?: (answer: unknown, given?: unknown) => void;
  readonly onSettled?: () => void;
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
  seen.asked = [];
  seen.request.mockClear();
});

describe("what is read of a budget", () => {
  it.each([
    ["the budget", () => useWeddingBudget(PROJECT), PATH, KEY],
    ["its costs", () => useWeddingBudgetCosts(PROJECT), `${PATH}/costs`, [...KEY, "costs"]],
    ["one line", () => useBudgetLine(PROJECT, LINE), `${PATH}/lines/${LINE}`, [...KEY, LINE]],
    [
      "one line's cost",
      () => useBudgetLineCosts(PROJECT, LINE),
      `${PATH}/lines/${LINE}/costs`,
      [...KEY, LINE, "costs"],
    ],
    [
      "the family's own",
      () => useClientBudget(PROJECT),
      `/projects/weddings/${PROJECT}/budget`,
      ["projects", "weddings", PROJECT, "budget"],
    ],
    [
      "one line's history",
      () => useBudgetLineHistory(PROJECT, LINE),
      `${PATH}/lines/${LINE}/history`,
      [...KEY, LINE, "history"],
    ],
    [
      "the proposals it can take",
      () => useBudgetProposals(PROJECT),
      `${PATH}/proposals`,
      [...KEY, "proposals"],
    ],
    [
      "one line of the family's own",
      () => useClientBudgetLine(PROJECT, LINE),
      `/projects/weddings/${PROJECT}/budget/lines/${LINE}`,
      ["projects", "weddings", PROJECT, "budget", LINE],
    ],
    [
      "the categories",
      () => useBudgetCategories(),
      "/projects-admin/budget-categories",
      ["projects-admin", "budget-categories"],
    ],
  ])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for no cost while its reader may not know it", () => {
    const off = { enabled: false };
    expect(useQueryOf(() => useWeddingBudgetCosts(PROJECT, off)).enabled).toBe(false);
    expect(useQueryOf(() => useBudgetLineCosts(PROJECT, LINE, off)).enabled).toBe(false);
  });
});

describe("what is changed", () => {
  it.each([
    ["adds a line", () => useAddBudgetLine(PROJECT), "POST", "/lines", { title: "Flowers" }],
    [
      "edits one",
      () => useUpdateBudgetLine(PROJECT, LINE),
      "PATCH",
      `/lines/${LINE}`,
      { side: null },
    ],
    [
      "takes an accepted proposal",
      () => useAddBudgetProposal(PROJECT),
      "POST",
      "/proposals",
      { proposalId: LINE, categoryId: LINE },
    ],
    ["shares", () => useShareBudgetLines(PROJECT), "POST", "/sharing", { lineIds: [LINE] }],
    ["asks", () => useAskAboutBudget(PROJECT), "POST", "/approvals", { lineIds: [LINE] }],
    [
      "corrects",
      () => useCorrectApprovedAmount(PROJECT, LINE),
      "POST",
      `/lines/${LINE}/correction`,
      { reason: "Paid directly" },
    ],
  ])(
    "%s, and reads the budget again whatever came of it",
    async (_what, useHook, method, path, body) => {
      const { mutationFn, onSettled } = useMutationOf(useHook);
      await mutationFn(body);
      expect(seen.request).toHaveBeenCalledWith(
        `${PATH}${path}`,
        expect.objectContaining({ method, body }),
      );
      onSettled?.();
      expect(seen.invalidated).toContainEqual(KEY);
    },
  );

  it("reads the approvals again too once the family is asked, or no longer is", async () => {
    useMutationOf(() => useAskAboutBudget(PROJECT)).onSettled?.();
    expect(seen.invalidated).toEqual([KEY, APPROVALS]);
    const { mutationFn, onSettled } = useMutationOf(() => useTakeBackBudgetAsk(PROJECT, LINE));
    await mutationFn();
    expect(seen.request).toHaveBeenCalledWith(
      `${PATH}/lines/${LINE}/approval`,
      expect.objectContaining({ method: "DELETE" }),
    );
    onSettled?.();
    expect(seen.invalidated).toHaveLength(4);
  });

  it("forgets a line that was taken off", async () => {
    const { mutationFn, onSuccess } = useMutationOf(() => useRemoveBudgetLine(PROJECT));
    await mutationFn(LINE);
    expect(seen.request).toHaveBeenCalledWith(
      `${PATH}/lines/${LINE}`,
      expect.objectContaining({ method: "DELETE" }),
    );
    onSuccess?.({}, LINE);
    expect(seen.removed).toEqual([[...KEY, LINE]]);
  });

  it("reads the weddings again when a category changes, since its name is on their lines", async () => {
    const add = useMutationOf(() => useCreateBudgetCategory());
    await add.mutationFn({ name: "Fireworks" });
    add.onSuccess?.({});
    const rename = useMutationOf(() => useUpdateBudgetCategory());
    await rename.mutationFn({ id: LINE, body: { name: "Fire" } });
    expect(seen.request).toHaveBeenLastCalledWith(
      `/projects-admin/budget-categories/${LINE}`,
      expect.objectContaining({ method: "PATCH", body: { name: "Fire" } }),
    );
    expect(seen.invalidated).toEqual([
      ["projects-admin", "budget-categories"],
      ["projects-admin", "weddings"],
    ]);
  });
});
