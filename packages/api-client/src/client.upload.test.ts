import { isAppError } from "@ampm/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApiClient, isGivenUp } from "./client";

/*
 * An upload that reports its progress (D-197: the hotel form's progress bar) goes through
 * XMLHttpRequest, the only browser API that reports upload progress, with the same Bearer, envelope and
 * error mapping as fetch; without a progress callback it stays on fetch.
 */

const schema = z.object({ ok: z.boolean() });

interface FakeXhr {
  readonly opened: [string, string][];
  readonly headers: Record<string, string>;
  sent: unknown;
}

/** A stand-in XMLHttpRequest that reports two progress events, then answers `status` with `body`. */
function installXhr(status: number, body: unknown, retryAfter: string | null = null): FakeXhr {
  const seen: FakeXhr = { opened: [], headers: {}, sent: undefined };
  class Xhr {
    status = 0;
    responseText = "";
    upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    open(method: string, url: string) {
      seen.opened.push([method, url]);
    }
    setRequestHeader(name: string, value: string) {
      seen.headers[name] = value;
    }
    getResponseHeader(name: string) {
      return name === "retry-after" ? retryAfter : null;
    }
    abort() {
      this.onabort?.();
    }
    send(sent: unknown) {
      seen.sent = sent;
      const progress = (loaded: number) =>
        ({ lengthComputable: true, loaded, total: 4 }) as ProgressEvent;
      this.upload.onprogress?.(progress(2));
      this.upload.onprogress?.(progress(4));
      this.status = status;
      this.responseText = JSON.stringify(body);
      this.onload?.();
    }
  }
  vi.stubGlobal("XMLHttpRequest", Xhr);
  return seen;
}

const fetchNever = vi.fn(async () => new Response("{}"));
const api = createApiClient({
  baseUrl: "https://api.example.test",
  getAccessToken: () => "staff-t0k3n",
  fetch: fetchNever,
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchNever.mockClear();
});

describe("upload with progress", () => {
  it("gives up once nothing of it moves for a minute, however long it was on its way (D-463)", async () => {
    vi.useFakeTimers();
    try {
      const heard: { moved?: (event: ProgressEvent) => void } = {};
      class Stalling {
        upload = {
          set onprogress(told: (event: ProgressEvent) => void) {
            heard.moved = told;
          },
        };
        open() {}
        setRequestHeader() {}
        send() {}
        abort() {}
      }
      vi.stubGlobal("XMLHttpRequest", Stalling);
      const sent = api
        .upload("/hotel-form/files/f1/content", {
          body: new Uint8Array([1]),
          contentType: "application/octet-stream",
          schema,
          onProgress: () => undefined,
        })
        .then(
          () => "sent",
          (error: Error) => (isGivenUp(error) ? "given up" : error.message),
        );
      for (let minutes = 0; minutes < 4; minutes += 1) {
        await vi.advanceTimersByTimeAsync(55_000);
        heard.moved?.({ lengthComputable: true, loaded: minutes, total: 9 } as ProgressEvent);
      }
      await expect(Promise.race([sent, Promise.resolve("on its way")])).resolves.toBe("on its way");
      await vi.advanceTimersByTimeAsync(60_000);
      await expect(sent).resolves.toBe("given up");
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends through XMLHttpRequest with the token given, telling progress, and reads the envelope", async () => {
    const xhr = installXhr(200, { data: { ok: true } });
    const progress: [number, number][] = [];
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const answer = api.upload("/hotel-form/files/f1/content", {
      body: bytes,
      contentType: "application/octet-stream",
      schema,
      accessToken: "hfs_session",
      onProgress: (sent, total) => progress.push([sent, total]),
    });
    await expect(answer).resolves.toEqual({ ok: true });
    expect(xhr.opened).toEqual([["POST", "https://api.example.test/hotel-form/files/f1/content"]]);
    expect(xhr.headers["authorization"]).toBe("Bearer hfs_session");
    expect(xhr.headers["content-type"]).toBe("application/octet-stream");
    expect(xhr.sent).toBe(bytes);
    expect(progress).toEqual([
      [2, 4],
      [4, 4],
    ]);
    expect(fetchNever).not.toHaveBeenCalled();
  });

  it("maps a refusal to its AppError, with Retry-After", async () => {
    installXhr(503, { error: { code: "unavailable", message: "Busy" } }, "5");
    const refused = await api
      .upload("/x", { body: "b", contentType: "text/plain", schema, onProgress: () => undefined })
      .catch((error: unknown) => error);
    expect(
      isAppError(refused) && [refused.code, refused.message, refused.retryAfterSeconds],
    ).toEqual(["unavailable", "Busy", 5]);
  });

  it("stays on fetch without a progress callback", async () => {
    installXhr(200, { data: { ok: true } });
    fetchNever.mockResolvedValueOnce(new Response(JSON.stringify({ data: { ok: true } })));
    await api.upload("/x", { body: "b", contentType: "text/plain", schema });
    expect(fetchNever).toHaveBeenCalledOnce();
  });
});
