import { describe, expect, it, vi } from "vitest";

import { useApproveHotelIntakeRetention } from "./use-hotel-intake-retention";

/* The retention approval hook (Slice 14c, D-201). Synthetic data only. */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000e0001";

const seen = vi.hoisted(() => ({
  options: [] as { mutationFn: (input: unknown) => Promise<unknown> }[],
  calls: [] as { url: string; method: string; body: string | null }[],
  answer: new Response(null),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: { mutationFn: (input: unknown) => Promise<unknown> }) => {
    seen.options.push(options);
    return {};
  },
  useQuery: () => ({}),
  useQueryClient: () => ({ invalidateQueries: () => Promise.resolve() }),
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

describe("useApproveHotelIntakeRetention", () => {
  it("posts the category and requests, and parses what was applied", async () => {
    const items = [{ requestId: REQUEST_ID, outcome: "applied", people: 1, files: 0, traces: 0 }];
    seen.answer = new Response(JSON.stringify({ data: { items } }), { status: 200 });
    useApproveHotelIntakeRetention();
    const body = { category: "expired_people", requestIds: [REQUEST_ID] };
    expect(await seen.options[0]?.mutationFn(body)).toEqual({ items });
    expect(seen.calls).toEqual([
      {
        url: "http://api.test/admin/hotel-intake/retention-candidates/approve",
        method: "POST",
        body: JSON.stringify(body),
      },
    ]);
  });
});
