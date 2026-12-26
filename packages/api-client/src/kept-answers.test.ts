import { onlineManager } from "@tanstack/react-query";
import { errors } from "@ampm/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApiClient } from "./client";
import { withKeptAnswers, type KeptRead } from "./kept-answers";
import { KEPT_PATIENCE_MS } from "./patience";

/* D-412: a page read without a signal shows what was last answered, and nothing the reader was refused. */

const schema = z.object({ name: z.string() });
const PATH = "/things/1";
const LAST = { data: { name: "kept" } };
const answer = (body: object, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const noSignal = () => Promise.reject(new TypeError("Network request failed"));

const sent = vi.fn<typeof fetch>();
const open = vi.fn<(path: string) => Promise<KeptRead | null>>();
const answered = vi.fn(async (_data: unknown): Promise<unknown> => undefined);
const [refused, onAnswered, onOld, onSignedOut] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
const client = () => {
  const direct = createApiClient({ baseUrl: "http://api.test", fetch: sent, onAnswered });
  return withKeptAnswers(direct, { open }, { onOld, onSignedOut });
};
const holds = (last: KeptRead["last"]) => open.mockResolvedValue({ last, answered, refused });

beforeEach(() => {
  vi.clearAllMocks();
  sent.mockImplementation(() => answer({ data: { name: "new", more: 1 } }));
  holds(LAST);
});
afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("a read with something kept behind it", () => {
  it("answers as ever while there is a signal, and tells what AMPM really said", async () => {
    await expect(client().get(PATH, schema)).resolves.toEqual({ name: "new" });
    expect(answered).toHaveBeenCalledWith({ name: "new", more: 1 });
    expect(onOld).not.toHaveBeenCalled();
  });

  it("shows an answer with what waits on the phone, where that can be read", async () => {
    answered.mockResolvedValueOnce({ name: "new, and changed here" });
    await expect(client().get(PATH, schema)).resolves.toEqual({ name: "new, and changed here" });
    answered.mockResolvedValueOnce({ name: 5 });
    await expect(client().get(PATH, schema)).resolves.toEqual({ name: "new" });
  });

  it("shows what is kept when there is no answer, to be read again; and says so when nothing is", async () => {
    sent.mockImplementation(noSignal);
    await expect(client().get(PATH, schema)).resolves.toEqual({ name: "kept" });
    expect(onOld).toHaveBeenCalledTimes(1);
    holds(null);
    await expect(client().get(PATH, schema)).rejects.toMatchObject({ code: "network_error" });
    expect(refused).not.toHaveBeenCalled();
  });

  it("doesn't ask first while AMPM is known to be out of reach, unless nothing is kept", async () => {
    onlineManager.setOnline(false);
    await expect(client().get(PATH, schema)).resolves.toEqual({ name: "kept" });
    expect(sent).not.toHaveBeenCalled();
    holds(null);
    await client().get(PATH, schema);
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it("waits a few seconds on a bad signal, then shows what is kept and doubts the connection", async () => {
    vi.useFakeTimers();
    sent.mockImplementation(
      (_url, init) =>
        new Promise((_, reject) =>
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
        ),
    );
    const read = client().get(PATH, schema);
    await vi.advanceTimersByTimeAsync(KEPT_PATIENCE_MS);
    await expect(read).resolves.toEqual({ name: "kept" });
    expect(onAnswered).toHaveBeenLastCalledWith(false);
  });

  it("tells of a refusal and never hides it behind what is kept", async () => {
    sent.mockImplementation(() => answer(errors.notFound().toEnvelope(), 404));
    await expect(client().get(PATH, schema)).rejects.toMatchObject({ code: "not_found" });
    expect(refused).toHaveBeenCalledWith(expect.objectContaining({ code: "not_found" }));
  });

  it("takes a kept answer of an older app that no longer fits for none", async () => {
    sent.mockImplementation(noSignal);
    holds({ data: { title: "old" } });
    await expect(client().get(PATH, schema)).rejects.toMatchObject({ code: "network_error" });
  });
});

describe("a request with nothing kept behind it", () => {
  it("goes on as ever for a write, a sign-in, an address not kept, and a store that fails", async () => {
    await client().request(PATH, { method: "POST", body: {}, schema });
    await client().request(PATH, { schema, anonymous: true });
    await client().request(PATH, { schema, accessToken: "another" });
    expect(open).not.toHaveBeenCalled();
    open.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("The file is broken"));
    await expect(client().get(PATH, schema)).resolves.toEqual({ name: "new" });
    await expect(client().get(PATH, schema)).resolves.toEqual({ name: "new" });
    expect(answered).not.toHaveBeenCalled();
  });

  it("fails when only AMPM's own answer will do, and when the page itself gave up", async () => {
    sent.mockImplementation(noSignal);
    const fresh = client().request(PATH, { schema, isFresh: true });
    await expect(fresh).rejects.toMatchObject({ code: "network_error" });
    await expect(client().get(PATH, schema, AbortSignal.abort())).rejects.toThrow();
    expect(onOld).not.toHaveBeenCalled();
  });
});

describe("a session that is over", () => {
  const over = () => answer({ error: { code: "unauthenticated", message: "Sign in" } }, 401);

  it("is told of whatever was asked with its token, kept or not", async () => {
    sent.mockImplementation(over);
    open.mockResolvedValue(null);
    await expect(client().get("/leads", schema)).rejects.toMatchObject({ code: "unauthenticated" });
    await expect(client().request("/leads", { method: "POST", schema })).rejects.toThrow();
    const file = { body: "x", contentType: "text/plain", schema };
    await expect(client().upload("/files", file)).rejects.toThrow();
    expect(onSignedOut).toHaveBeenCalledTimes(3);
  });

  it("isn't meant by a sign-in that is refused, or by any other refusal", async () => {
    sent.mockImplementation(over);
    const signIn = { method: "POST", schema } as const;
    await expect(
      client().request("/auth/sign-in", { ...signIn, anonymous: true }),
    ).rejects.toThrow();
    await expect(client().request("/form", { ...signIn, accessToken: "hfs" })).rejects.toThrow();
    sent.mockImplementation(() => answer({ error: { code: "forbidden", message: "No" } }, 403));
    await expect(client().get(PATH, schema)).rejects.toMatchObject({ code: "forbidden" });
    expect(onSignedOut).not.toHaveBeenCalled();
  });
});
