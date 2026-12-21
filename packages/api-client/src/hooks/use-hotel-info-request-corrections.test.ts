import { describe, expect, it, vi } from "vitest";

import {
  useMarkHotelInfoRequestCorrection,
  type HotelInfoRequestCorrectionChange,
} from "./use-hotel-info-request-corrections";
import { hotelInfoRequestSubmissionQueryKey } from "./use-hotel-info-requests";

/* Marking a hotel's correction done (D-272): the route, and the submission it is listed on refreshed. */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000e0001";
const CORRECTION_ID = "0192f1a0-0000-7000-8000-0000000f0001";
const AT = "2026-12-21T10:00:00.000Z";

interface Options {
  mutationFn: (change: HotelInfoRequestCorrectionChange) => Promise<unknown>;
  onSuccess: () => unknown;
}

const seen = vi.hoisted(() => ({
  options: null as Options | null,
  calls: [] as { url: string; method: string; body: unknown }[],
  invalidated: [] as unknown[],
  answer: new Response(null),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({}),
  useInfiniteQuery: () => ({}),
  useMutation: (options: Options) => {
    seen.options = options;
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
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined;
    seen.calls.push({ url: String(input), method: init?.method ?? "GET", body });
    return Promise.resolve(seen.answer);
  };
  const api = createApiClient({ baseUrl: "http://api.test", fetch });
  return { useApiClient: () => api };
});

describe("useMarkHotelInfoRequestCorrection", () => {
  it("marks one correction done and refreshes the submission that lists it", async () => {
    const correction = { id: CORRECTION_ID, message: "The lawn", createdAt: AT, handledAt: AT };
    seen.answer = new Response(JSON.stringify({ data: correction }), { status: 200 });
    useMarkHotelInfoRequestCorrection(REQUEST_ID);
    const change = { correctionId: CORRECTION_ID, isHandled: true };
    await expect(seen.options?.mutationFn(change)).resolves.toEqual(correction);
    expect(seen.calls).toEqual([
      {
        url: `http://api.test/hotels-admin/info-requests/${REQUEST_ID}/corrections/${CORRECTION_ID}`,
        method: "PATCH",
        body: { isHandled: true },
      },
    ]);
    await seen.options?.onSuccess();
    expect(seen.invalidated).toEqual([hotelInfoRequestSubmissionQueryKey(REQUEST_ID)]);
  });
});
