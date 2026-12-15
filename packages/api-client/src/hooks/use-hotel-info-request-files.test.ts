import { describe, expect, it, vi } from "vitest";

import { useHotelInfoRequestFileLink } from "./use-hotel-info-request-files";

/* The staff side's link to a file a hotel sent with its form (D-197 §3; TW-100). */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000e0001";
const FILE_ID = "0192f1a0-0000-7000-8000-0000000f0001";

const seen = vi.hoisted(() => ({
  mutationFn: null as ((fileId: string) => Promise<unknown>) | null,
  calls: [] as { url: string; method: string }[],
  answer: new Response(null),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: { mutationFn: (fileId: string) => Promise<unknown> }) => {
    seen.mutationFn = options.mutationFn;
    return {};
  },
}));

vi.mock("../provider", async () => {
  const { createApiClient } = await import("../client");
  const fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    seen.calls.push({ url: String(input), method: init?.method ?? "GET" });
    return Promise.resolve(seen.answer);
  };
  const api = createApiClient({ baseUrl: "http://api.test", fetch });
  return { useApiClient: () => api };
});

describe("useHotelInfoRequestFileLink", () => {
  it("mints a 15-minute link to one file, resolved against the API base", async () => {
    const url = "/media/blob?key=hotel-form%2Ffile&sig=abc";
    seen.answer = new Response(
      JSON.stringify({ data: { url, expiresAt: "2026-12-15T10:15:00.000Z" } }),
      { status: 201 },
    );
    useHotelInfoRequestFileLink(REQUEST_ID);
    await expect(seen.mutationFn?.(FILE_ID)).resolves.toEqual({
      url: `http://api.test${url}`,
      expiresAt: "2026-12-15T10:15:00.000Z",
    });
    expect(seen.calls).toEqual([
      {
        url: `http://api.test/hotels-admin/info-requests/${REQUEST_ID}/files/${FILE_ID}/link`,
        method: "POST",
      },
    ]);
  });
});
