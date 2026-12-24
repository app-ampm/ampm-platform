import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddVendorEvidence,
  useRecordVendorAnswer,
  useVendorEvidenceLink,
} from "./use-vendor-answers";
import {
  useCancelVendorOption,
  useOfferVendors,
  useRemindAboutVendors,
  useSendVendorOptions,
  useUpdateVendorOption,
  useVendorOptionContact,
  useVendorOptionNotes,
  useVendorWeddings,
  useWeddingVendors,
} from "./use-vendor-options";

/* A wedding's vendors: what is asked for and where it is kept, and what is read again. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const VENDOR = "0192f1a0-0000-7000-8000-0000000e0001";
const ID = "0192f1a0-0000-7000-8000-0000000f0001";
const OPTIONS = `/projects-admin/weddings/${PROJECT}/vendors`;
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
    setQueryData: () => undefined,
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

describe("what is read", () => {
  it.each([
    ["the wedding's vendors", () => useWeddingVendors(PROJECT), OPTIONS, KEY],
    [
      "who to ring",
      () => useVendorOptionContact(PROJECT, ID),
      `${OPTIONS}/${ID}/contact`,
      [...KEY, ID, "contact"],
    ],
    [
      "what the team thinks",
      () => useVendorOptionNotes(PROJECT, ID),
      `${OPTIONS}/${ID}/notes`,
      [...KEY, ID, "notes"],
    ],
  ])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for nothing its reader may not have", () => {
    const off = { enabled: false };
    expect(useQueryOf(() => useWeddingVendors(PROJECT, off)).enabled).toBe(false);
    expect(useQueryOf(() => useVendorOptionContact(PROJECT, ID, off)).enabled).toBe(false);
    expect(useQueryOf(() => useVendorOptionNotes(PROJECT, ID, off)).enabled).toBe(false);
  });

  it("keeps a vendor's weddings under the vendor, a page at a time", async () => {
    const { queryKey, queryFn } = useQueryOf(() => useVendorWeddings(VENDOR));
    await queryFn({ pageParam: undefined });
    await queryFn({ pageParam: ID });
    const path = `/vendors-admin/vendors/${VENDOR}/weddings`;
    expect(seen.asked).toEqual([path, `${path}?cursor=${ID}`]);
    expect(queryKey).toEqual(expect.arrayContaining([VENDOR, "weddings"]));
  });
});

describe("what is changed", () => {
  const body = { scopeText: "An album" };

  it.each([
    ["offers some", () => useOfferVendors(PROJECT), "POST", ""],
    ["sends them", () => useSendVendorOptions(PROJECT), "POST", "/send"],
    ["changes one", () => useUpdateVendorOption(PROJECT, ID), "PATCH", `/${ID}`],
    ["takes one off", () => useCancelVendorOption(PROJECT, ID), "POST", `/${ID}/cancel`],
    ["writes an answer down", () => useRecordVendorAnswer(PROJECT, ID), "POST", `/${ID}/decision`],
  ])("%s, and reads the wedding's and the vendors again", async (_what, useHook, method, path) => {
    const { mutationFn, onSettled } = useMutationOf(useHook);
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(
      `${OPTIONS}${path}`,
      expect.objectContaining({ method, body }),
    );
    onSettled?.();
    expect(seen.invalidated.slice(0, 2)).toEqual([KEY, ["vendors-admin", "vendors"]]);
  });

  it("reminds the family of them all in one go, and reads the wedding's again", async () => {
    const { mutationFn, onSettled } = useMutationOf(() => useRemindAboutVendors(PROJECT));
    await mutationFn();
    expect(seen.request).toHaveBeenCalledWith(
      `${OPTIONS}/remind`,
      expect.objectContaining({ method: "POST" }),
    );
    onSettled?.();
    expect(seen.invalidated).toContainEqual(KEY);
  });

  it("sends a family's message as its bytes, and opens it at the API's own address", async () => {
    await useMutationOf(() => useAddVendorEvidence(PROJECT, ID)).mutationFn({ file: "%PDF" });
    expect(seen.upload).toHaveBeenCalledWith(
      `${OPTIONS}/${ID}/evidence`,
      expect.objectContaining({ body: "%PDF", contentType: "application/octet-stream" }),
    );
    const link = await useMutationOf(() => useVendorEvidenceLink(PROJECT, ID)).mutationFn(VENDOR);
    expect(seen.request).toHaveBeenCalledWith(
      `${OPTIONS}/${ID}/evidence/${VENDOR}/link`,
      expect.objectContaining({ method: "POST" }),
    );
    expect(link).toEqual({ url: "https://api.example.com/documents/links/abc" });
  });
});
