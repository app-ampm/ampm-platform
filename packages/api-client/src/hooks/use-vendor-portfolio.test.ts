import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddVendorMedia,
  useDeleteVendorMedia,
  useUpdateVendorMedia,
  useVendorClientView,
  useVendorPortfolio,
} from "./use-vendor-portfolio";
import { useChangeVendorStatuses } from "./use-vendors";

/* A vendor's pictures (D-329): where each is asked for and kept, and what an upload that fails leaves behind. */

const VENDOR = "0192f1a0-0000-7000-8000-0000000d0001";
const PICTURE = "0192f1a0-0000-7000-8000-0000000d0002";
const VENDORS = "/vendors-admin/vendors";
const PORTFOLIO = `${VENDORS}/${VENDOR}/portfolio`;
const KEY = ["vendors-admin", "vendors"];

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
  request: vi.fn(async (_path: string, _options: object) => ({
    id: "0192f1a0-0000-7000-8000-0000000d0002",
  })),
  upload: vi.fn(async (_path: string, _options: object) => ({})),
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
  }),
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    upload: seen.upload,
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
  it("asks for the pictures page by page, and only of a reader of pictures", async () => {
    const { queryKey, queryFn } = useQueryOf(() => useVendorPortfolio(VENDOR));
    await queryFn({});
    await queryFn({ pageParam: PICTURE });
    expect(seen.asked).toEqual([PORTFOLIO, `${PORTFOLIO}?cursor=${PICTURE}`]);
    expect(queryKey).toEqual([...KEY, VENDOR, "portfolio"]);
    expect(useQueryOf(() => useVendorPortfolio(VENDOR, { enabled: false })).enabled).toBe(false);
  });

  it("asks for the vendor as a family is shown it", async () => {
    const { queryKey, queryFn } = useQueryOf(() => useVendorClientView(VENDOR));
    await queryFn({});
    expect(seen.asked).toEqual([`${VENDORS}/${VENDOR}/client-view`]);
    expect(queryKey).toEqual([...KEY, VENDOR, "client-view"]);
  });
});

describe("a picture is added", () => {
  const picked = { file: "the bytes", mimeType: "image/jpeg", sizeBytes: 9, kind: "image" };

  it("in two steps: written down, then its bytes sent", async () => {
    const { mutationFn, onSettled } = useMutationOf(() => useAddVendorMedia(VENDOR));
    await mutationFn({ ...picked, caption: "Dusk", visibility: "client", rightsStatus: "owned" });
    const body = { kind: "image", mimeType: "image/jpeg", sizeBytes: 9 };
    expect(seen.request).toHaveBeenCalledExactlyOnceWith(
      PORTFOLIO,
      expect.objectContaining({
        method: "POST",
        body: { ...body, caption: "Dusk", visibility: "client", rightsStatus: "owned" },
      }),
    );
    expect(seen.upload).toHaveBeenCalledWith(
      `${PORTFOLIO}/${PICTURE}/upload`,
      expect.objectContaining({ body: "the bytes", contentType: "application/octet-stream" }),
    );
    onSettled?.();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it("and taken off again when its bytes never land, keeping the reason", async () => {
    seen.upload.mockRejectedValueOnce(new Error("That isn’t a picture"));
    const { mutationFn } = useMutationOf(() => useAddVendorMedia(VENDOR));
    await expect(mutationFn(picked)).rejects.toThrow("That isn’t a picture");
    expect(seen.request).toHaveBeenLastCalledWith(
      `${PORTFOLIO}/${PICTURE}`,
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});

describe("what is changed", () => {
  it("changes one picture, takes one off, and reads the vendors again", async () => {
    const change = useMutationOf(() => useUpdateVendorMedia(VENDOR));
    await change.mutationFn({ mediaId: PICTURE, body: { caption: null } });
    expect(seen.request).toHaveBeenLastCalledWith(
      `${PORTFOLIO}/${PICTURE}`,
      expect.objectContaining({ method: "PATCH", body: { caption: null } }),
    );
    const remove = useMutationOf(() => useDeleteVendorMedia(VENDOR));
    await remove.mutationFn(PICTURE);
    expect(seen.request).toHaveBeenLastCalledWith(
      `${PORTFOLIO}/${PICTURE}`,
      expect.objectContaining({ method: "DELETE" }),
    );
    change.onSettled?.();
    remove.onSettled?.();
    expect(seen.invalidated).toEqual([KEY, KEY]);
  });

  it("changes the status of many vendors in one request", async () => {
    const body = { vendorIds: [VENDOR], status: "inactive" };
    const { mutationFn, onSettled } = useMutationOf(() => useChangeVendorStatuses());
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(
      `${VENDORS}/status`,
      expect.objectContaining({ method: "POST", body }),
    );
    onSettled?.();
    expect(seen.invalidated).toEqual([KEY]);
  });
});
