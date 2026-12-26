import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApiClient } from "./client";

const schema = z.object({ ok: z.boolean() });
const KEPT = "k".repeat(43);
const ISSUED = "i".repeat(43);

function fetchAnswering(headers: Record<string, string>, seen: Headers[]): typeof fetch {
  return async (_input: RequestInfo | URL, init?: RequestInit) => {
    seen.push(new Headers(init?.headers));
    return new Response(JSON.stringify({ data: { ok: true } }), {
      status: 200,
      headers: { "content-type": "application/json", ...headers },
    });
  };
}

describe("the device id (D-232)", () => {
  it("sends the kept id on every request, a sign-in included", async () => {
    const seen: Headers[] = [];
    const keep = vi.fn();
    const api = createApiClient({
      baseUrl: "https://api.test",
      fetch: fetchAnswering({}, seen),
      deviceIds: { read: () => KEPT, keep },
    });
    await api.request("/auth/client/sign-in", {
      method: "POST",
      body: {},
      schema,
      anonymous: true,
    });
    await api.get("/me", schema);
    expect(seen.map((headers) => headers.get("x-ampm-device"))).toEqual([KEPT, KEPT]);
    expect(keep).not.toHaveBeenCalled();
  });

  it("keeps an id the API hands back, and ignores a malformed one", async () => {
    const keep = vi.fn();
    const answering = (headers: Record<string, string>) =>
      createApiClient({
        baseUrl: "https://api.test",
        fetch: fetchAnswering(headers, []),
        deviceIds: { read: () => null, keep },
      });
    await answering({ "x-ampm-device": ISSUED }).get("/auth/x", schema);
    await answering({ "x-ampm-device": "bad id!" }).get("/auth/x", schema);
    expect(keep.mock.calls).toEqual([[ISSUED]]);
  });

  it("sends no device header without a store", async () => {
    const seen: Headers[] = [];
    const api = createApiClient({ baseUrl: "https://api.test", fetch: fetchAnswering({}, seen) });
    await api.get("/me", schema);
    expect(seen[0]?.has("x-ampm-device")).toBe(false);
  });
});

describe("whether somebody is using the app (D-415)", () => {
  it("is said of what a phone asks by itself, and of nothing else", async () => {
    const seen: Headers[] = [];
    let isAttended = true;
    const options = { baseUrl: "https://api.test", fetch: fetchAnswering({}, seen) };
    const api = createApiClient({ ...options, isAttended: () => isAttended });
    await api.get("/me", schema);
    isAttended = false;
    await api.get("/me", schema);
    await createApiClient(options).get("/me", schema);
    const said = seen.map((headers) => headers.get("x-ampm-unattended"));
    expect(said).toEqual([null, "1", null]);
  });
});
