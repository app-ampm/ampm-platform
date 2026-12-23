import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddVendorDays,
  useConfirmVendorDays,
  useUpdateVendorDays,
  useVendorAvailability,
} from "./use-vendor-availability";
import {
  useCreateVendorCategory,
  useUpdateVendorCategory,
  useVendorCategories,
} from "./use-vendor-categories";
import {
  useAttachVendorBankDetails,
  useVendorBankDetails,
  useVendorBankDetailsLink,
  useVendorContact,
  useVendorNotes,
  useWriteVendorContact,
  useWriteVendorNotes,
} from "./use-vendor-private";
import {
  useCreateVendor,
  useRemoveVendor,
  useUpdateVendor,
  useVendor,
  useVendorCounts,
  useVendors,
  vendorsPath,
} from "./use-vendors";

/* AMPM's vendors: what is asked for and where it is kept, and what is read again. */

const VENDOR = "0192f1a0-0000-7000-8000-0000000c0001";
const ID = "0192f1a0-0000-7000-8000-0000000c0002";
const PATH = "/vendors-admin/vendors";
const KEY = ["vendors-admin", "vendors"];
const DAYS = { from: "2027-04-22", to: "2027-04-24" };

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSettled?: () => void;
  readonly onSuccess?: (answer: unknown, given?: unknown) => void;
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
  request: vi.fn(async () => ({ url: "/documents/links/abc" })),
  upload: vi.fn(async () => ({})),
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => ({
  keepPreviousData: () => undefined,
  useQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useInfiniteQuery: (options: unknown) => {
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
  seen.removed = [];
  seen.asked = [];
  seen.request.mockClear();
  seen.upload.mockClear();
});

describe("what is read", () => {
  it.each([
    ["one", () => useVendor(VENDOR), `${PATH}/${VENDOR}`, [...KEY, VENDOR]],
    [
      "the counts",
      () => useVendorCounts({ status: "active", ...DAYS }),
      `${PATH}/counts?status=active&from=2027-04-22&to=2027-04-24`,
      [...KEY, "counts", { status: "active", ...DAYS }],
    ],
    ["every count", () => useVendorCounts(), `${PATH}/counts`, [...KEY, "counts", {}]],
    [
      "the contact",
      () => useVendorContact(VENDOR),
      `${PATH}/${VENDOR}/contact`,
      [...KEY, VENDOR, "contact"],
    ],
    [
      "the notes",
      () => useVendorNotes(VENDOR),
      `${PATH}/${VENDOR}/notes`,
      [...KEY, VENDOR, "notes"],
    ],
    [
      "the bank details",
      () => useVendorBankDetails(VENDOR),
      `${PATH}/${VENDOR}/bank-details`,
      [...KEY, VENDOR, "bank-details"],
    ],
    [
      "its days",
      () => useVendorAvailability(VENDOR),
      `${PATH}/${VENDOR}/availability`,
      [...KEY, VENDOR, "availability"],
    ],
    [
      "the categories",
      () => useVendorCategories(),
      "/vendors-admin/categories",
      ["vendors-admin", "categories"],
    ],
  ])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for the list with only the filters given", async () => {
    const query = { categoryId: ID, ...DAYS, leaveOut: "taken" } as const;
    expect(vendorsPath({})).toBe(`${PATH}?limit=50`);
    const { queryKey, queryFn } = useQueryOf(() => useVendors(query));
    await queryFn({});
    expect(seen.asked).toEqual([
      `${PATH}?categoryId=${ID}&from=2027-04-22&to=2027-04-24&leaveOut=taken&limit=50`,
    ]);
    expect(queryKey).toEqual([...KEY, "list", query]);
  });

  it("asks for no part its reader may not have", () => {
    const off = { enabled: false };
    expect(useQueryOf(() => useVendorContact(VENDOR, off)).enabled).toBe(false);
    expect(useQueryOf(() => useVendorNotes(VENDOR, off)).enabled).toBe(false);
    expect(useQueryOf(() => useVendorBankDetails(VENDOR, off)).enabled).toBe(false);
    expect(useQueryOf(() => useVendorAvailability(VENDOR, off)).enabled).toBe(false);
    expect(useQueryOf(() => useVendorCounts({}, off)).enabled).toBe(false);
  });
});

describe("what is changed", () => {
  const body = { name: "Monsoon Frames" };

  it.each([
    ["adds one", () => useCreateVendor(), "POST", ""],
    ["changes one", () => useUpdateVendor(VENDOR), "PATCH", `/${VENDOR}`],
    ["writes the contact", () => useWriteVendorContact(VENDOR), "PUT", `/${VENDOR}/contact`],
    ["writes the notes", () => useWriteVendorNotes(VENDOR), "PUT", `/${VENDOR}/notes`],
    ["writes down days", () => useAddVendorDays(VENDOR), "POST", `/${VENDOR}/availability`],
  ])("%s, and reads the vendors again whatever came of it", async (_what, useHook, method, at) => {
    const { mutationFn, onSettled } = useMutationOf(useHook);
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(
      `${PATH}${at}`,
      expect.objectContaining({ method, body }),
    );
    onSettled?.();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it("changes a run of days, or says it is still so", async () => {
    const change = useMutationOf(() => useUpdateVendorDays(VENDOR));
    await change.mutationFn({ windowId: ID, body: { status: "booked" } });
    expect(seen.request).toHaveBeenLastCalledWith(
      `${PATH}/${VENDOR}/availability/${ID}`,
      expect.objectContaining({ method: "PATCH", body: { status: "booked" } }),
    );
    const confirm = useMutationOf(() => useConfirmVendorDays(VENDOR));
    await confirm.mutationFn(ID);
    expect(seen.request).toHaveBeenLastCalledWith(
      `${PATH}/${VENDOR}/availability/${ID}/confirm`,
      expect.objectContaining({ method: "POST" }),
    );
    change.onSettled?.();
    confirm.onSettled?.();
    expect(seen.invalidated).toEqual([KEY, KEY]);
  });

  it("forgets one that was taken off", async () => {
    const { mutationFn, onSuccess } = useMutationOf(() => useRemoveVendor());
    await mutationFn(VENDOR);
    expect(seen.request).toHaveBeenCalledWith(
      `${PATH}/${VENDOR}`,
      expect.objectContaining({ method: "DELETE" }),
    );
    onSuccess?.({}, VENDOR);
    expect(seen.removed).toEqual([[...KEY, VENDOR]]);
    expect(seen.invalidated).toEqual([KEY]);
  });

  it("sends the bank paper as it is, and opens it through a link of the API's own", async () => {
    const attach = useMutationOf(() => useAttachVendorBankDetails(VENDOR));
    await attach.mutationFn({ file: "the paper" });
    expect(seen.upload).toHaveBeenCalledWith(
      `${PATH}/${VENDOR}/bank-details/file`,
      expect.objectContaining({ body: "the paper", contentType: "application/octet-stream" }),
    );
    const link = await useMutationOf(() => useVendorBankDetailsLink(VENDOR)).mutationFn();
    expect(link).toEqual({ url: "https://api.example.com/documents/links/abc" });
  });

  it("reads the vendors again when a category changes, since its name is on them", async () => {
    const add = useMutationOf(() => useCreateVendorCategory());
    await add.mutationFn({ name: "Fireworks" });
    add.onSuccess?.({});
    const rename = useMutationOf(() => useUpdateVendorCategory());
    await rename.mutationFn({ id: ID, body: { isActive: false } });
    expect(seen.request).toHaveBeenLastCalledWith(
      `/vendors-admin/categories/${ID}`,
      expect.objectContaining({ method: "PATCH", body: { isActive: false } }),
    );
    expect(seen.invalidated).toEqual([["vendors-admin", "categories"], KEY]);
  });
});
