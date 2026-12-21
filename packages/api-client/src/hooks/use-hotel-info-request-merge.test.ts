import { AppError, type HotelMergePreview, type HotelMergeSummary } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  hotelMergePreviewQueryKey,
  useConfirmHotelContactChannel,
  useHotelMergePreview,
  useMergeHotelInfoRequest,
  useSaveHotelReviewDraft,
} from "./use-hotel-info-request-merge";
import { HOTEL_INFO_REQUESTS_QUERY_KEY } from "./use-hotel-info-requests";
import { STAFF_HOTELS_QUERY_KEY } from "./use-staff-hotels";

/*
 * The merge hooks (D-198): each route's method, path and body, the answer parsed by its strict core
 * schema, a preview answered by a write put straight into the cache, the merge refreshing every request
 * read and the staff hotel lists, and the API's refusal passed on with its message and details.
 */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000000b1";
const HOTEL_ID = "0192f1a0-0000-7000-8000-0000000000a1";
const BASE = `http://api.test/hotels-admin/info-requests/${REQUEST_ID}`;
const HASH = "a".repeat(64);

interface Seen {
  query: Record<string, unknown> | null;
  mutationFn: ((variables: unknown) => Promise<unknown>) | null;
  onSuccess: ((data: unknown) => void) | null;
  answer: Response;
  readonly calls: { url: string; method: string; body: unknown }[];
  readonly invalidated: unknown[];
  readonly cached: [unknown, unknown][];
}

const seen = vi.hoisted((): Seen => ({
  query: null,
  mutationFn: null,
  onSuccess: null,
  answer: new Response(null),
  calls: [],
  invalidated: [],
  cached: [],
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: Record<string, unknown>) => {
    seen.query = options;
    return {};
  },
  useMutation: (options: { mutationFn: Seen["mutationFn"]; onSuccess?: Seen["onSuccess"] }) => {
    seen.mutationFn = options.mutationFn;
    seen.onSuccess = options.onSuccess ?? null;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => {
      seen.invalidated.push(queryKey);
      return Promise.resolve();
    },
    setQueryData: (key: unknown, value: unknown) => seen.cached.push([key, value]),
  }),
}));

vi.mock("../provider", async () => {
  const { createApiClient } = await import("../client");
  const fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
    seen.calls.push({ url: String(input), method: init?.method ?? "GET", body });
    return Promise.resolve(seen.answer);
  };
  const api = createApiClient({ baseUrl: "http://api.test", fetch });
  return { useApiClient: () => api };
});

const ok = (data: unknown): Response => new Response(JSON.stringify({ data }), { status: 200 });
const mutate = (input: unknown): Promise<unknown> =>
  seen.mutationFn?.(input) ?? Promise.reject(new Error("no mutation"));

const PREVIEW: HotelMergePreview = {
  requestId: REQUEST_ID,
  revision: 1,
  reviewVersion: 2,
  photoPermission: "yes",
  hotelId: HOTEL_ID,
  hotelStatus: "active",
  items: [],
  warnings: [],
  blockers: [],
  draft: { decisions: {}, verify: ["profile"] },
  seen: { hotel: HASH, contacts: [], rooms: [], venues: [] },
  rows: { rooms: [], venues: [] },
  planHash: HASH,
  thumbnails: {},
  canMerge: true,
};

const SUMMARY: HotelMergeSummary = {
  requestId: REQUEST_ID,
  hotelId: HOTEL_ID,
  isNewHotel: false,
  revision: 1,
  planHash: HASH,
  mergedAt: "2026-12-15T10:00:00.000Z",
  fields: ["name"],
  contactsCreated: 1,
  contactsUpdated: 0,
  documentsAdopted: 0,
  documentsDeclined: 0,
  roomsCreated: 0,
  roomsUpdated: 0,
  venuesCreated: 0,
  venuesUpdated: 0,
  photosAdopted: 0,
  photosShown: 0,
  verified: ["profile"],
  photoPermission: "yes",
  hasOverride: false,
};

beforeEach(() => {
  seen.query = null;
  seen.mutationFn = null;
  seen.onSuccess = null;
  seen.answer = new Response(null);
  seen.calls.length = 0;
  seen.invalidated.length = 0;
  seen.cached.length = 0;
});

describe("useHotelMergePreview", () => {
  it("reads the preview with a POST under the request's key, and waits without a request", async () => {
    seen.answer = ok(PREVIEW);
    useHotelMergePreview(REQUEST_ID);
    expect(seen.query?.["queryKey"]).toEqual(hotelMergePreviewQueryKey(REQUEST_ID));
    expect(seen.query?.["queryKey"]).toEqual([
      ...HOTEL_INFO_REQUESTS_QUERY_KEY,
      "merge-preview",
      REQUEST_ID,
    ]);
    const queryFn = seen.query?.["queryFn"];
    if (typeof queryFn !== "function") throw new Error("no queryFn");
    await expect(queryFn({ signal: undefined })).resolves.toEqual(PREVIEW);
    expect(seen.calls).toEqual([{ url: `${BASE}/merge-preview`, method: "POST", body: undefined }]);
    useHotelMergePreview(null);
    expect(seen.query?.["enabled"]).toBe(false);
  });
});

describe("useSaveHotelReviewDraft and useConfirmHotelContactChannel", () => {
  it("saves the draft with a PUT over its version and keeps the preview it answers", async () => {
    seen.answer = ok(PREVIEW);
    useSaveHotelReviewDraft();
    const body = { baseVersion: 1, draft: PREVIEW.draft };
    await expect(mutate({ requestId: REQUEST_ID, body })).resolves.toEqual(PREVIEW);
    expect(seen.calls).toEqual([{ url: `${BASE}/review-draft`, method: "PUT", body }]);
    seen.onSuccess?.(PREVIEW);
    expect(seen.cached).toEqual([[hotelMergePreviewQueryKey(REQUEST_ID), PREVIEW]]);
  });

  it("confirms a contact's channel on its row and keeps the preview it answers", async () => {
    seen.answer = ok(PREVIEW);
    useConfirmHotelContactChannel();
    const body = { valueHash: HASH, method: "called_switchboard" };
    await expect(mutate({ requestId: REQUEST_ID, rowRef: 1, body })).resolves.toEqual(PREVIEW);
    expect(seen.calls).toEqual([
      { url: `${BASE}/contacts/1/confirm-channel`, method: "POST", body },
    ]);
    seen.onSuccess?.(PREVIEW);
    expect(seen.cached).toHaveLength(1);
  });
});

describe("useMergeHotelInfoRequest", () => {
  it("applies the plan and refreshes every request read and the staff hotel lists", async () => {
    seen.answer = ok(SUMMARY);
    useMergeHotelInfoRequest();
    const body = { planHash: HASH, seen: PREVIEW.seen };
    await expect(mutate({ requestId: REQUEST_ID, body })).resolves.toEqual(SUMMARY);
    expect(seen.calls).toEqual([{ url: `${BASE}/merge`, method: "POST", body }]);
    seen.onSuccess?.(SUMMARY);
    expect(seen.invalidated).toEqual([HOTEL_INFO_REQUESTS_QUERY_KEY, STAFF_HOTELS_QUERY_KEY]);
  });

  it("passes a stale review's refusal on with the entries it names", async () => {
    const error = {
      code: "conflict",
      message: "The catalogue changed since the review",
      details: [{ path: "hotel", message: "The hotel's details changed" }],
    };
    seen.answer = new Response(JSON.stringify({ error }), { status: 409 });
    useMergeHotelInfoRequest();
    const refused = mutate({ requestId: REQUEST_ID, body: { planHash: HASH, seen: PREVIEW.seen } });
    await expect(refused).rejects.toBeInstanceOf(AppError);
    await expect(refused).rejects.toMatchObject({ code: "conflict", details: error.details });
  });
});
