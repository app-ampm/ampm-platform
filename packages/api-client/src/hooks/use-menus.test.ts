import { afterEach, describe, expect, it, vi } from "vitest";

import { useClientMenu, useClientMenus } from "./use-client-menus";
import {
  useDeleteMenuVersion,
  useShareMenuVersion,
  useStartMenuVersion,
  useUpdateMenuVersion,
  useWithdrawMenuVersion,
} from "./use-menu-versions";
import {
  useCreateMenu,
  useDeleteMenu,
  useMenu,
  useMenus,
  useMoveMenu,
  useUpdateMenu,
} from "./use-menus";

/* A wedding's menus (D-378): where each part lives, and what is kept and read again after a change. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const MENU = "0192f1a0-0000-7000-8000-0000000f0001";
const VERSION = "0192f1a0-0000-7000-8000-0000000f0002";
const OF = { projectId: PROJECT, menuId: MENU };
const OF_VERSION = { ...OF, versionId: VERSION };
const LIST = `/projects-admin/weddings/${PROJECT}/menus`;
const ONE = `${LIST}/${MENU}`;
const V = `${ONE}/versions/${VERSION}`;
const KEY = ["projects-admin", "weddings", PROJECT, "menus"];
const THEIRS = `/projects/weddings/${PROJECT}/menus`;
const THEIR_KEY = ["projects", "weddings", PROJECT, "menus"];

interface Options {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onSettled: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled: boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  forgotten: [] as unknown[],
  asked: [] as string[],
  request: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    useQuery: keep,
    useMutation: keep,
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
      removeQueries: ({ queryKey }: { queryKey: unknown }) => seen.forgotten.push(queryKey),
      setQueryData: (...given: unknown[]) => seen.kept.push(given),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => seen.asked.push(path),
  }),
}));

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.kept = [];
  seen.forgotten = [];
  seen.asked = [];
  seen.request.mockClear();
});

describe("what is read", () => {
  it.each([
    ["the list", () => useMenus(PROJECT), LIST, KEY],
    ["one of them", () => useMenu(OF), ONE, [...KEY, MENU]],
    ["the family's list", () => useClientMenus(PROJECT), THEIRS, THEIR_KEY],
    ["one of theirs", () => useClientMenu(OF), `${THEIRS}/${MENU}`, [...THEIR_KEY, MENU]],
  ])("asks for %s at its own address, under the wedding's", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useOptionsOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for nothing its reader may not have", () => {
    expect(useOptionsOf(() => useMenus(PROJECT, { enabled: false })).enabled).toBe(false);
    expect(useOptionsOf(() => useMenu(OF, { enabled: false })).enabled).toBe(false);
    expect(useOptionsOf(() => useClientMenus(PROJECT, { enabled: false })).enabled).toBe(false);
    expect(useOptionsOf(() => useClientMenu({ ...OF, projectId: "" })).enabled).toBe(false);
  });
});

describe("what is changed", () => {
  const body = { title: "Wedding dinner" };
  const APPROVALS = ["approvals-admin", "approvals"];

  it.each([
    ["begins one", () => useCreateMenu(PROJECT), "POST", LIST],
    ["changes one", () => useUpdateMenu(OF), "PATCH", ONE],
    ["starts a version", () => useStartMenuVersion(OF), "POST", `${ONE}/versions`],
    ["changes a draft's dishes", () => useUpdateMenuVersion(OF_VERSION), "PATCH", V],
  ])("%s, keeps what comes back and reads the rest again", async (_what, useHook, method, path) => {
    const { mutationFn, onSuccess, onSettled } = useOptionsOf(useHook);
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method, body }));
    const answer = { id: MENU };
    onSuccess(answer);
    expect(seen.kept).toEqual([[[...KEY, MENU], answer]]);
    onSettled();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it.each([
    ["is shared", () => useShareMenuVersion(OF_VERSION), {}, `${V}/share`],
    ["is taken back", () => useWithdrawMenuVersion(OF_VERSION), undefined, `${V}/withdraw`],
    ["is put away", () => useMoveMenu(OF), "close", `${ONE}/close`],
    ["is brought back", () => useMoveMenu(OF), "reopen", `${ONE}/reopen`],
  ])("reads the approvals again when one %s", async (_what, useHook, given, path) => {
    const { mutationFn, onSettled } = useOptionsOf(useHook);
    await mutationFn(given);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method: "POST" }));
    onSettled();
    expect(seen.invalidated).toEqual([KEY, APPROVALS]);
  });

  it("takes a draft off, and one the family never saw, which is then forgotten", async () => {
    await useOptionsOf(() => useDeleteMenuVersion(OF_VERSION)).mutationFn();
    const { mutationFn, onSuccess } = useOptionsOf(() => useDeleteMenu(OF));
    await mutationFn();
    onSuccess({ id: MENU });
    const DELETE = expect.objectContaining({ method: "DELETE" });
    expect(seen.request.mock.calls).toEqual([
      [V, DELETE],
      [ONE, DELETE],
    ]);
    expect(seen.forgotten).toEqual([[...KEY, MENU]]);
  });
});
