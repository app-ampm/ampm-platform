import { describe, expect, it, vi } from "vitest";

import {
  HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY,
  useCorrectHotelIntakeContributor,
  useMaskHotelIntakeContributor,
} from "./use-hotel-intake-contributors";

/* The Super Admin's contributor tool (Slice 14c, D-201): correct and mask. Synthetic data only. */

const PERSON_ID = "0192f1a0-0000-7000-8000-0000000f0001";
const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000e0001";

const seen = vi.hoisted(() => ({
  options: [] as {
    mutationFn: (input: unknown) => Promise<unknown>;
    onSuccess?: () => unknown;
    gcTime?: number;
  }[],
  calls: [] as { url: string; method: string; body: string | null }[],
  invalidated: [] as unknown[],
  answer: new Response(null),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: {
    mutationFn: (input: unknown) => Promise<unknown>;
    onSuccess?: () => unknown;
    gcTime?: number;
  }) => {
    seen.options.push(options);
    return {};
  },
  useQuery: () => ({}),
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

const contributor = {
  id: PERSON_ID,
  requestId: REQUEST_ID,
  reference: "HIR-2026-0009",
  hotelName: "Synthetic Lake Hotel",
  requestStatus: "open",
  isTest: false,
  fullName: "",
  designation: "",
  phone: "",
  codeEnteredAt: "2026-12-01T10:00:00.000Z",
  lastSeenAt: null,
  removalRequestedAt: "2026-12-15T10:00:00.000Z",
  removedAt: "2026-12-16T10:00:00.000Z",
  maskedAt: "2026-12-16T10:00:00.000Z",
};

describe("the contributor tool's hooks", () => {
  it("masks with the reason, parses what was cleared and refreshes every search", async () => {
    seen.options = [];
    seen.calls = [];
    seen.invalidated = [];
    const cleared = { challenges: 2, consents: 1, corrections: 0, changes: 0 };
    seen.answer = ok({ contributor, cleared });
    useMaskHotelIntakeContributor();
    const [options] = seen.options;
    const result = await options?.mutationFn({ id: PERSON_ID, body: { reason: "Asked by email" } });
    expect(result).toEqual({ contributor, cleared });
    expect(seen.calls).toEqual([
      {
        url: `http://api.test/admin/hotel-intake/contributors/${PERSON_ID}/mask`,
        method: "POST",
        body: JSON.stringify({ reason: "Asked by email" }),
      },
    ]);
    expect(options?.gcTime).toBe(0);
    await options?.onSuccess?.();
    expect(seen.invalidated).toEqual([{ queryKey: HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY }]);
  });

  it("patches a correction", async () => {
    seen.options = [];
    seen.calls = [];
    seen.answer = ok({ ...contributor, designation: "Director of Sales", maskedAt: null });
    useCorrectHotelIntakeContributor();
    const [options] = seen.options;
    await options?.mutationFn({ id: PERSON_ID, body: { designation: "Director of Sales" } });
    expect(seen.calls[0]).toMatchObject({ method: "PATCH" });
  });
});
