import { afterEach, describe, expect, it, vi } from "vitest";

import { useAttachContractFile, useContractFileLink, useMoveContract } from "./use-contract-steps";
import {
  useClientContracts,
  useCreateClientContract,
  useCreateSupplierContract,
  useSupplierContracts,
  useUpdateClientContract,
  useUpdateSupplierContract,
} from "./use-contracts";
import {
  useAddCostEntry,
  useCorrectCostEntry,
  useCostEntries,
  useRemoveCostEntry,
} from "./use-cost-entries";

/* A wedding's contracts and what was spent: what is asked for and where it is kept, and what is read again. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const LINE = "0192f1a0-0000-7000-8000-0000000e0001";
const ID = "0192f1a0-0000-7000-8000-0000000f0001";
const WEDDING = `/projects-admin/weddings/${PROJECT}`;
const KEY = ["projects-admin", "weddings", PROJECT];
const COSTS = `${WEDDING}/budget/lines/${LINE}/cost-entries`;

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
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
  request: vi.fn(async () => ({ url: "/documents/links/abc" })),
  upload: vi.fn(async () => ({})),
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
  }),
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    upload: seen.upload,
    mediaUrl: (path: string) => `https://api.example.com${path}`,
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
  seen.asked = [];
  seen.request.mockClear();
  seen.upload.mockClear();
});

it.each([
  [
    "the client's",
    () => useClientContracts(PROJECT),
    `${WEDDING}/contracts/client`,
    [...KEY, "contracts", "client"],
  ],
  [
    "the hotels' and vendors'",
    () => useSupplierContracts(PROJECT),
    `${WEDDING}/contracts/suppliers`,
    [...KEY, "contracts", "suppliers"],
  ],
  [
    "a line's costs",
    () => useCostEntries(PROJECT, LINE),
    COSTS,
    [...KEY, "budget", LINE, "cost-entries"],
  ],
])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
  const { queryKey, queryFn } = useQueryOf(useHook);
  await queryFn({});
  expect(seen.asked).toEqual([path]);
  expect(queryKey).toEqual(key);
});

it("asks for nothing its reader may not have", () => {
  const off = { enabled: false };
  expect(useQueryOf(() => useClientContracts(PROJECT, off)).enabled).toBe(false);
  expect(useQueryOf(() => useSupplierContracts(PROJECT, off)).enabled).toBe(false);
  expect(useQueryOf(() => useCostEntries(PROJECT, LINE, off)).enabled).toBe(false);
});

describe("what is changed", () => {
  const vendor = { id: ID, party: "vendor" } as const;
  const client = { id: ID, party: "client" } as const;
  const body = { title: "Rooms" };

  it.each([
    ["writes the client's", () => useCreateClientContract(PROJECT), "POST", "client"],
    ["writes a supplier's", () => useCreateSupplierContract(PROJECT), "POST", "suppliers"],
    ["changes the client's", () => useUpdateClientContract(PROJECT, ID), "PATCH", `client/${ID}`],
    [
      "changes a supplier's",
      () => useUpdateSupplierContract(PROJECT, ID),
      "PATCH",
      `suppliers/${ID}`,
    ],
    ["moves the client's", () => useMoveContract(PROJECT, client), "POST", `client/${ID}/moves`],
    ["moves a vendor's", () => useMoveContract(PROJECT, vendor), "POST", `suppliers/${ID}/moves`],
  ])("%s, and reads the contracts and the budget again", async (_what, useHook, method, path) => {
    const { mutationFn, onSettled } = useMutationOf(useHook);
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(
      `${WEDDING}/contracts/${path}`,
      expect.objectContaining({ method, body }),
    );
    onSettled?.();
    // The vendors too: a signed contract moves the vendor it is with (D-335).
    expect(seen.invalidated).toEqual([
      [...KEY, "vendors"],
      ["vendors-admin", "vendors"],
      ["tasks", "late"],
      [...KEY, "contracts"],
      [...KEY, "budget"],
    ]);
  });

  it("reads the enquiries again when one with a hotel moves, whose step it may have moved", () => {
    const hotel = { id: ID, party: "hotel" } as const;
    useMutationOf(() => useMoveContract(PROJECT, hotel)).onSettled?.();
    expect(seen.invalidated).toContainEqual(["consultancy-admin", "enquiries"]);
    // With them, the number the menu has of those that wait.
    expect(seen.invalidated).toContainEqual(["dashboard"]);
    expect(seen.invalidated).toHaveLength(8);
  });

  it("sends a paper as its bytes, and opens it at the API's own address", async () => {
    await useMutationOf(() => useAttachContractFile(PROJECT, vendor)).mutationFn({ file: "%PDF" });
    expect(seen.upload).toHaveBeenCalledWith(
      `${WEDDING}/contracts/suppliers/${ID}/file`,
      expect.objectContaining({ body: "%PDF", contentType: "application/octet-stream" }),
    );
    const link = await useMutationOf(() => useContractFileLink(PROJECT, client)).mutationFn();
    expect(seen.request).toHaveBeenCalledWith(
      `${WEDDING}/contracts/client/${ID}/file/link`,
      expect.objectContaining({ method: "POST" }),
    );
    expect(link).toEqual({ url: "https://api.example.com/documents/links/abc" });
  });

  it("adds, corrects and takes off a cost, and reads the budget again for its totals", async () => {
    const entry = { description: "Advance" };
    const add = useMutationOf(() => useAddCostEntry(PROJECT, LINE));
    await add.mutationFn(entry);
    await useMutationOf(() => useCorrectCostEntry(PROJECT, LINE)).mutationFn({
      id: ID,
      body: entry,
    });
    await useMutationOf(() => useRemoveCostEntry(PROJECT, LINE)).mutationFn(ID);
    expect(seen.request.mock.calls).toEqual([
      [COSTS, expect.objectContaining({ method: "POST", body: entry })],
      [`${COSTS}/${ID}`, expect.objectContaining({ method: "PATCH", body: entry })],
      [`${COSTS}/${ID}`, expect.objectContaining({ method: "DELETE" })],
    ]);
    add.onSettled?.();
    expect(seen.invalidated).toEqual([[...KEY, "budget"]]);
  });
});
