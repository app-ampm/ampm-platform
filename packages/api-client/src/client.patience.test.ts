import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApiClient, isGivenUp } from "./client";

const schema = z.object({ ok: z.boolean() });

/* How long the app waits for an answer (D-463). */

describe("a request whose answer is long in coming", () => {
  it("doesn't wait for the rest of an answer longer than its caller can", async () => {
    const onAnswered = vi.fn();
    // The first line comes, and nothing after it until the wait is over.
    const stalled: typeof fetch = async (_input, init) => {
      const body = new ReadableStream({
        start: (stream) =>
          init?.signal?.addEventListener("abort", () => stream.error(new Error("aborted"))),
      });
      return new Response(body, { status: 200 });
    };
    const api = createApiClient({ baseUrl: "http://api.test", fetch: stalled, onAnswered });
    await expect(api.request("/me", { schema, patienceMs: 10 })).rejects.toMatchObject({
      code: "network_error",
    });
    expect(onAnswered.mock.calls).toEqual([[false]]);
  });

  it("gives up on a server that never answers, a read before a change (D-463)", async () => {
    vi.useFakeTimers();
    try {
      const never: typeof fetch = (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      const api = createApiClient({ baseUrl: "http://api.test", fetch: never });
      const ends = (asked: Promise<unknown>) =>
        asked.then(
          () => "answered",
          (error: Error) => (isGivenUp(error) ? "given up" : error.message),
        );
      const read = ends(api.get("/me", schema));
      const change = ends(api.request("/me", { method: "POST", body: {}, schema }));
      const soon = () => Promise.resolve("waits");
      await vi.advanceTimersByTimeAsync(20_000);
      await expect(read).resolves.toBe("given up");
      await expect(Promise.race([change, soon()])).resolves.toBe("waits");
      await vi.advanceTimersByTimeAsync(40_000);
      await expect(change).resolves.toBe("given up");
    } finally {
      vi.useRealTimers();
    }
  });

  it("waits on after a phone has slept, whose timers stood still with it", async () => {
    vi.useFakeTimers();
    try {
      let answer: (response: Response) => void = () => undefined;
      const slow: typeof fetch = (_input, init) =>
        new Promise((resolve, reject) => {
          answer = resolve;
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      const api = createApiClient({ baseUrl: "http://api.test", fetch: slow });
      const read = api.get("/me", schema);
      await vi.advanceTimersByTimeAsync(5_000);
      vi.setSystemTime(Date.now() + 10 * 60_000);
      await vi.advanceTimersByTimeAsync(15_000);
      answer(Response.json({ data: { ok: true } }));
      await expect(read).resolves.toEqual({ ok: true });
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives a large file the time a slow signal takes for it, and a small one five minutes", async () => {
    vi.useFakeTimers();
    try {
      const never: typeof fetch = (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      const api = createApiClient({ baseUrl: "http://api.test", fetch: never });
      const ended: string[] = [];
      const send = (name: string, body: BodyInit) =>
        api
          .upload("/media", { body, contentType: "application/octet-stream", schema })
          .catch((error: Error) => ended.push(`${name}: ${String(isGivenUp(error))}`));
      void send("small", new Uint8Array(1_000));
      void send("large", new Blob([new Uint8Array(24_000_000)]));
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(ended).toEqual(["small: true"]);
      await vi.advanceTimersByTimeAsync(15 * 60_000);
      expect(ended).toEqual(["small: true", "large: true"]);
    } finally {
      vi.useRealTimers();
    }
  });
});
