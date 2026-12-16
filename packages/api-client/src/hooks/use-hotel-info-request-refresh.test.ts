import { describe, expect, it, vi } from "vitest";

import {
  useBulkRefreshHotelInfoRequests,
  useRemindHotelInfoRequest,
} from "./use-hotel-info-request-refresh";

/* Bulk refresh requests and a reminder by hand, the staff side (Slice 14, D-201). */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000e0001";
const HOTEL_ID = "0192f1a0-0000-7000-8000-0000000a0001";

const seen = vi.hoisted(() => ({
  options: [] as { mutationFn: (input: unknown) => Promise<unknown>; gcTime?: number }[],
  calls: [] as { url: string; method: string; body: string | null }[],
  invalidated: [] as unknown[],
  answer: new Response(null),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: { mutationFn: (input: unknown) => Promise<unknown>; gcTime?: number }) => {
    seen.options.push(options);
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: (filter: unknown) => {
      seen.invalidated.push(filter);
      return Promise.resolve();
    },
  }),
}));

vi.mock("../provider", async () => {
  const { createApiClient } = await import("../client");
  const fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = typeof init?.body === "string" ? init.body : null;
    seen.calls.push({ url: String(input), method: init?.method ?? "GET", body });
    return Promise.resolve(seen.answer);
  };
  const api = createApiClient({ baseUrl: "http://api.test", fetch });
  return { useApiClient: () => api };
});

const ok = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200 });

describe("useBulkRefreshHotelInfoRequests", () => {
  it("posts the hotels and parses one line per hotel, keeping no answer once let go", async () => {
    seen.options = [];
    seen.calls = [];
    const items = [
      {
        hotelId: HOTEL_ID,
        hotelName: "Synthetic Lake Hotel",
        outcome: "skipped",
        reason: "live_request",
        reference: "HIR-2026-0007",
      },
    ];
    seen.answer = ok({ items });
    useBulkRefreshHotelInfoRequests();
    const [options] = seen.options;
    expect(options?.gcTime).toBe(0);
    await expect(options?.mutationFn({ hotelIds: [HOTEL_ID], emailIt: true })).resolves.toEqual({
      items,
    });
    expect(seen.calls).toEqual([
      {
        url: "http://api.test/hotels-admin/info-requests/bulk",
        method: "POST",
        body: JSON.stringify({ hotelIds: [HOTEL_ID], emailIt: true }),
      },
    ]);
  });
});

describe("useRemindHotelInfoRequest", () => {
  it("posts to the request's remind route with no body", async () => {
    seen.options = [];
    seen.calls = [];
    seen.answer = new Response(JSON.stringify({ error: { code: "conflict", message: "Later" } }), {
      status: 409,
    });
    useRemindHotelInfoRequest();
    await expect(seen.options[0]?.mutationFn(REQUEST_ID)).rejects.toThrow("Later");
    expect(seen.calls).toEqual([
      {
        url: `http://api.test/hotels-admin/info-requests/${REQUEST_ID}/remind`,
        method: "POST",
        body: null,
      },
    ]);
  });
});
