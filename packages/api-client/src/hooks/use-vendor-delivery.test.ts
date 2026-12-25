import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddVendorDeliverable,
  useFinishVendor,
  useMoveVendorDeliverable,
  useRemoveVendorDeliverable,
  useShareVendorContact,
  useUpdateVendorDeliverable,
  useVendorDelivery,
  useVendorWork,
} from "./use-vendor-delivery";

/* What a chosen vendor brings, and what each does for AMPM: what is asked for, and what is read again. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const OPTION = "0192f1a0-0000-7000-8000-0000000f0001";
const ID = "0192f1a0-0000-7000-8000-0000000d0001";
const VENDOR = `/projects-admin/weddings/${PROJECT}/vendors/${OPTION}`;
const KEY = ["projects-admin", "weddings", PROJECT, "vendors"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}
interface Queries {
  readonly queries: readonly Query[];
  readonly combine: (
    results: readonly { readonly data?: unknown; readonly isLoading: boolean }[],
  ) => unknown;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  invalidated: [] as unknown[],
  request: vi.fn(async () => ({})),
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useQueries: (options: unknown) => {
    seen.query = options;
    return new Map();
  },
  useMutation: (options: unknown) => {
    seen.mutation = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
  }),
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => seen.asked.push(path),
  }),
}));

afterEach(() => {
  seen.invalidated = [];
  seen.asked = [];
  seen.request.mockClear();
});

function useWorkOf(ids: readonly string[]): Queries {
  useVendorWork(ids);
  return seen.query as Queries;
}

describe("what is read", () => {
  it("asks for what one vendor brings under the wedding's vendors, only for who may read it", async () => {
    useVendorDelivery(PROJECT, OPTION, { enabled: false });
    const { queryKey, queryFn, enabled } = seen.query as Query;
    await queryFn({});
    expect(seen.asked).toEqual([`${VENDOR}/deliverables`]);
    expect(queryKey).toEqual([...KEY, OPTION, "deliverables"]);
    expect(enabled).toBe(false);
  });

  it("asks what vendors do a page at a time, and answers by the vendor's id", async () => {
    const ids = Array.from({ length: 51 }, (_, at) => `v${at}`);
    const { queries, combine } = useWorkOf(ids);
    for (const { queryFn } of queries) await queryFn({});
    expect(seen.asked).toEqual([
      `/vendors-admin/work?ids=${ids.slice(0, 50).join(",")}`,
      "/vendors-admin/work?ids=v50",
    ]);
    const work = { vendorId: "v50", weddings: 2, next: null };
    const answers = [{ isLoading: true }, { data: { items: [work] }, isLoading: false }];
    expect(combine(answers)).toEqual({ work: new Map([["v50", work]]), isPending: true });
    expect(combine(answers.slice(1))).toMatchObject({ isPending: false });
    expect(useWorkOf([]).queries).toEqual([]);
  });
});

describe("what is changed", () => {
  const body = { title: "The album" };

  it.each([
    ["adds one", () => useAddVendorDeliverable(PROJECT, OPTION), "POST", "/deliverables"],
    [
      "changes one",
      () => useUpdateVendorDeliverable(PROJECT, OPTION, ID),
      "PATCH",
      `/deliverables/${ID}`,
    ],
    [
      "moves one",
      () => useMoveVendorDeliverable(PROJECT, OPTION, ID),
      "POST",
      `/deliverables/${ID}/moves`,
    ],
    ["shares who to ring", () => useShareVendorContact(PROJECT, OPTION), "PUT", "/contact-sharing"],
  ])("%s, and reads the vendors again", async (_what, useHook, method, path) => {
    useHook();
    const { mutationFn, onSettled } = seen.mutation as Mutation;
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(
      `${VENDOR}${path}`,
      expect.objectContaining({ method, body }),
    );
    onSettled?.();
    expect(seen.invalidated).toEqual([KEY, ["vendors-admin", "vendors"], ["tasks", "late"]]);
  });

  it("takes one off, and says the vendor is finished", async () => {
    useRemoveVendorDeliverable(PROJECT, OPTION, ID);
    await (seen.mutation as Mutation).mutationFn();
    useFinishVendor(PROJECT, OPTION);
    await (seen.mutation as Mutation).mutationFn();
    expect(seen.request.mock.calls).toEqual([
      [`${VENDOR}/deliverables/${ID}`, expect.objectContaining({ method: "DELETE" })],
      [`${VENDOR}/finish`, expect.objectContaining({ method: "POST" })],
    ]);
  });
});
