import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddToWeddingTeam,
  useAddWeddingRepresentative,
  useInviteRepresentativeAgain,
  useLetOpenIdentity,
  useRemoveFromWeddingTeam,
  useRemoveWeddingRepresentative,
} from "./use-wedding-people";

/* The people on a wedding (D-309): what is sent, what is kept, and what is read again after. */

const PROJECT_ID = "0192f1a0-0000-7000-8000-0000000a0001";
const ZOYA = "0192f1a0-0000-7000-8000-0000000b0001";
const PATH = `/projects-admin/weddings/${PROJECT_ID}`;
const KEY = ["projects-admin", "weddings", PROJECT_ID];

interface Options {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  cached: [] as unknown[],
  request: vi.fn(async () => ({})),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({}),
  useMutation: (options: unknown) => {
    seen.options = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: (filter: { queryKey: unknown }) => seen.invalidated.push(filter.queryKey),
    setQueryData: (...set: unknown[]) => seen.cached.push(set),
  }),
}));
vi.mock("../provider", () => ({ useApiClient: () => ({ request: seen.request }) }));

function useOptionsOf(useHook: (projectId: string) => unknown): Options {
  useHook(PROJECT_ID);
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.cached = [];
  seen.request.mockClear();
});

describe("the people on a wedding", () => {
  it("sends each change to its own address", async () => {
    const asked = { kind: "contact", contactId: ZOYA, clientSide: "bride" };
    await useOptionsOf(useAddToWeddingTeam).mutationFn(ZOYA);
    await useOptionsOf(useRemoveFromWeddingTeam).mutationFn(ZOYA);
    await useOptionsOf(useLetOpenIdentity).mutationFn({ userId: ZOYA, isAllowed: true });
    await useOptionsOf(useAddWeddingRepresentative).mutationFn(asked);
    await useOptionsOf(useInviteRepresentativeAgain).mutationFn(ZOYA);
    await useOptionsOf(useRemoveWeddingRepresentative).mutationFn(ZOYA);
    expect(seen.request.mock.calls).toMatchObject([
      [`${PATH}/team`, { method: "POST", body: { userId: ZOYA } }],
      [`${PATH}/team/${ZOYA}`, { method: "DELETE" }],
      [`${PATH}/team/${ZOYA}/identity`, { method: "PUT", body: { isAllowed: true } }],
      [`${PATH}/family`, { method: "POST", body: asked }],
      [`${PATH}/family/${ZOYA}/invite-again`, { method: "POST" }],
      [`${PATH}/family/${ZOYA}`, { method: "DELETE" }],
    ]);
  });

  it("keeps the team as answered, and reads the choices and whose weddings are listed again", () => {
    const team = { items: [] };
    useOptionsOf(useAddToWeddingTeam).onSuccess(team);
    expect(seen.cached).toEqual([[[...KEY, "team"], team]]);
    expect(seen.invalidated).toEqual([[...KEY, "team", "options"], ["me"]]);
  });

  it("keeps the family without what became of the invitation, and reads the client again", () => {
    useOptionsOf(useAddWeddingRepresentative).onSuccess({ items: [], invitation: "sent" });
    expect(seen.cached).toEqual([[[...KEY, "family"], { items: [] }]]);
    expect(seen.invalidated).toEqual([
      [...KEY, "family", "options"],
      ["crm", "accounts"],
    ]);
  });

  it("reads the list again when a change is refused", () => {
    useOptionsOf(useRemoveFromWeddingTeam).onError();
    useOptionsOf(useRemoveWeddingRepresentative).onError();
    expect(seen.invalidated).toEqual([
      [...KEY, "team"],
      [...KEY, "family"],
    ]);
  });
});
