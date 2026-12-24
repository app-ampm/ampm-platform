import { afterEach, describe, expect, it, vi } from "vitest";

import { useRecordVendorAnswer } from "./use-vendor-answers";
import { useCancelVendorOption } from "./use-vendor-options";
import {
  useAttachVendorProposalFile,
  useCreateVendorProposal,
  useShareVendorProposal,
  useUpdateVendorProposal,
  useVendorProposalFileLink,
  useVendorProposalPlaces,
  useVendorProposals,
  useWithdrawVendorProposal,
} from "./use-vendor-proposals";
import {
  useAddVendorQuote,
  useAttachVendorQuoteFile,
  useRemoveVendorQuote,
  useUpdateVendorQuote,
  useVendorQuoteFileLink,
  useVendorQuotes,
  useVendorWeddingQuotes,
} from "./use-vendor-quotes";

/* What a wedding's vendors ask and what the family is offered (D-332): where each lives, and what is read again. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const VENDOR = "0192f1a0-0000-7000-8000-0000000e0001";
const ID = "0192f1a0-0000-7000-8000-0000000f0001";
const WEDDING = `/projects-admin/weddings/${PROJECT}`;
const KEY = ["projects-admin", "weddings", PROJECT];
const VENDORS = [
  [...KEY, "vendors"],
  ["vendors-admin", "vendors"],
  ["tasks", "late"],
];
const AND_BUDGET = [...VENDORS, [...KEY, "budget"], ["approvals-admin", "approvals"]];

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
    [
      "the quotes",
      () => useVendorQuotes(PROJECT),
      `${WEDDING}/vendor-quotes`,
      [...KEY, "vendors", "quotes"],
    ],
    [
      "the proposals",
      () => useVendorProposals(PROJECT),
      `${WEDDING}/vendor-proposals`,
      [...KEY, "vendors", "proposals"],
    ],
    [
      "where a price can go",
      () => useVendorProposalPlaces(PROJECT),
      `${WEDDING}/vendor-proposals/places`,
      [...KEY, "vendors", "proposals", "places"],
    ],
  ])("asks for %s at its own address, under the vendors'", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for nothing its reader may not have", () => {
    const off = { enabled: false };
    expect(useQueryOf(() => useVendorQuotes(PROJECT, off)).enabled).toBe(false);
    expect(useQueryOf(() => useVendorProposals(PROJECT, off)).enabled).toBe(false);
    expect(useQueryOf(() => useVendorProposalPlaces(PROJECT, off)).enabled).toBe(false);
  });

  it("keeps what a vendor asked everywhere under the vendor, a page at a time", async () => {
    const { queryKey, queryFn } = useQueryOf(() => useVendorWeddingQuotes(VENDOR));
    await queryFn({ pageParam: undefined });
    await queryFn({ pageParam: ID });
    const path = `/vendors-admin/vendors/${VENDOR}/quotes`;
    expect(seen.asked).toEqual([path, `${path}?cursor=${ID}`]);
    expect(queryKey).toEqual(expect.arrayContaining([VENDOR, "quotes"]));
  });
});

describe("what is changed", () => {
  const body = { title: "Photography" };
  const quotes = `${WEDDING}/vendor-quotes`;
  const proposals = `${WEDDING}/vendor-proposals`;

  it.each([
    ["writes a quote", () => useAddVendorQuote(PROJECT), "POST", quotes],
    ["puts one right", () => useUpdateVendorQuote(PROJECT, ID), "PATCH", `${quotes}/${ID}`],
    ["begins a version", () => useCreateVendorProposal(PROJECT), "POST", proposals],
    ["changes it", () => useUpdateVendorProposal(PROJECT, ID), "PATCH", `${proposals}/${ID}`],
  ])("%s, and reads the vendors again", async (_what, useHook, method, path) => {
    const { mutationFn, onSettled } = useMutationOf(useHook);
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method, body }));
    onSettled?.();
    expect(seen.invalidated).toEqual(VENDORS);
  });

  it("reads the budget and the approvals again when a price goes to the family or comes back", async () => {
    const share = useMutationOf(() => useShareVendorProposal(PROJECT, ID));
    const withdraw = useMutationOf(() => useWithdrawVendorProposal(PROJECT, ID));
    await share.mutationFn(body);
    await withdraw.mutationFn();
    expect(seen.request.mock.calls).toEqual([
      [`${proposals}/${ID}/share`, expect.objectContaining({ method: "POST", body })],
      [`${proposals}/${ID}/withdraw`, expect.objectContaining({ method: "POST" })],
    ]);
    const ending = [share, withdraw, useMutationOf(() => useRecordVendorAnswer(PROJECT, ID))];
    for (const { onSettled } of ending) {
      seen.invalidated = [];
      onSettled?.();
      expect(seen.invalidated).toEqual(AND_BUDGET);
    }
    // A contract nobody signed ends with the vendor, too (D-335).
    seen.invalidated = [];
    useMutationOf(() => useCancelVendorOption(PROJECT, ID)).onSettled?.();
    expect(seen.invalidated).toEqual([...AND_BUDGET, [...KEY, "contracts"]]);
  });

  it("takes a quote off, and sends each file as its bytes", async () => {
    await useMutationOf(() => useRemoveVendorQuote(PROJECT)).mutationFn(ID);
    expect(seen.request).toHaveBeenCalledWith(
      `${quotes}/${ID}`,
      expect.objectContaining({ method: "DELETE" }),
    );
    const bytes = expect.objectContaining({
      body: "%PDF",
      contentType: "application/octet-stream",
    }) as unknown;
    const file = "%PDF";
    await useMutationOf(() => useAttachVendorQuoteFile(PROJECT)).mutationFn({ quoteId: ID, file });
    await useMutationOf(() => useAttachVendorProposalFile(PROJECT)).mutationFn({
      proposalId: ID,
      file,
    });
    expect(seen.upload.mock.calls).toEqual([
      [`${quotes}/${ID}/file`, bytes],
      [`${proposals}/${ID}/file`, bytes],
    ]);
  });

  it.each([
    ["a quote", () => useVendorQuoteFileLink(PROJECT), `${quotes}/${ID}/file/link`],
    ["a version", () => useVendorProposalFileLink(PROJECT), `${proposals}/${ID}/file/link`],
  ])("opens the file of %s at the API's own address", async (_what, useHook, path) => {
    const link = await useMutationOf(useHook).mutationFn(ID);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method: "POST" }));
    expect(link).toEqual({ url: "https://api.example.com/documents/links/abc" });
  });
});
