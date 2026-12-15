import { AppError, type MediaAssetView } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { hotelMediaQueryKey } from "./use-hotel-media";
import { useRetireHotelRow, useSetPhotoSubject } from "./use-hotel-rows";
import { staffHotelQueryKey } from "./use-staff-hotels";

/*
 * The row hooks (D-200): each route's method, path and body, the answer parsed by its strict core
 * schema, what each refreshes, and the 409 for a row live rate cards still price passed on with its count.
 */

const HOTEL_ID = "0192f1a0-0000-7000-8000-0000000000a1";
const ROW_ID = "0192f1a0-0000-7000-8000-0000000000c1";
const MEDIA_ID = "0192f1a0-0000-7000-8000-0000000000d1";
const BASE = `http://api.test/hotels-admin/hotels/${HOTEL_ID}`;

interface Seen {
  mutationFn: ((variables: unknown) => Promise<unknown>) | null;
  onSuccess: ((data: unknown) => void) | null;
  answer: Response;
  readonly calls: { url: string; method: string; body: unknown }[];
  readonly invalidated: unknown[];
}

const seen = vi.hoisted((): Seen => ({
  mutationFn: null,
  onSuccess: null,
  answer: new Response(null),
  calls: [],
  invalidated: [],
}));

vi.mock("@tanstack/react-query", () => ({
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

const PHOTO: MediaAssetView = {
  id: MEDIA_ID,
  ownerType: "hotel",
  ownerId: HOTEL_ID,
  kind: "image",
  mimeType: "image/jpeg",
  sizeBytes: 1024,
  scanStatus: "clean",
  caption: null,
  sortOrder: null,
  visibility: "internal",
  rightsStatus: "consent_required",
  consentSourceProjectId: null,
  consentDocumentId: null,
  uploadedBy: null,
  purpose: "room",
  subjectType: "room",
  subjectId: ROW_ID,
  createdAt: "2026-12-15T10:00:00.000Z",
};

beforeEach(() => {
  seen.mutationFn = null;
  seen.onSuccess = null;
  seen.answer = new Response(null);
  seen.calls.length = 0;
  seen.invalidated.length = 0;
});

describe("useRetireHotelRow", () => {
  it("posts to the row's retire route and refreshes the hotel and its photos", async () => {
    seen.answer = ok({ id: ROW_ID, kind: "venue" });
    useRetireHotelRow(HOTEL_ID);
    await expect(mutate({ kind: "venue", id: ROW_ID })).resolves.toEqual({
      id: ROW_ID,
      kind: "venue",
    });
    expect(seen.calls).toEqual([
      { url: `${BASE}/venues/${ROW_ID}/retire`, method: "POST", body: undefined },
    ]);
    seen.onSuccess?.(undefined);
    expect(seen.invalidated).toEqual([staffHotelQueryKey(HOTEL_ID), hotelMediaQueryKey(HOTEL_ID)]);
  });

  it("passes on the 409 for a row live rate cards still price, with the count", async () => {
    const refusal = {
      error: {
        code: "conflict",
        message: "Live rate cards still price this row: retire or edit them first",
        details: [{ path: "rateItems", message: "2 live rate items price it" }],
      },
    };
    seen.answer = new Response(JSON.stringify(refusal), { status: 409 });
    useRetireHotelRow(HOTEL_ID);
    const error = await mutate({ kind: "room", id: ROW_ID }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "conflict", details: refusal.error.details });
    expect(seen.calls[0]?.url).toBe(`${BASE}/rooms/${ROW_ID}/retire`);
  });
});

describe("useSetPhotoSubject", () => {
  it("patches the photo's subject and refreshes the hotel's photos", async () => {
    seen.answer = ok(PHOTO);
    useSetPhotoSubject(HOTEL_ID);
    const body = { purpose: "room", subjectType: "room", subjectId: ROW_ID };
    await expect(mutate({ mediaId: MEDIA_ID, body })).resolves.toEqual(PHOTO);
    expect(seen.calls).toEqual([
      { url: `${BASE}/media/${MEDIA_ID}/subject`, method: "PATCH", body },
    ]);
    seen.onSuccess?.(PHOTO);
    expect(seen.invalidated).toEqual([hotelMediaQueryKey(HOTEL_ID)]);
  });
});
