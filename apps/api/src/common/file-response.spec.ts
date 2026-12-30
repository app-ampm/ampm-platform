import { once } from "node:events";
import { ReadStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ExpressAdapter } from "@nestjs/platform-express";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { Request, Response } from "express";

import { LocalStorageAdapter, OPEN_FILES_MAX } from "../storage/local.adapter.js";
import { sendFile, type ServedFile } from "./file-response.js";

const LARGE = 25 * 1024 * 1024;

/** The headers and body a file response sends. */
function served(file: Omit<ServedFile, "content" | "cacheControl">) {
  const headers = new Map<string, string>();
  const send = vi.fn();
  const res = { setHeader: (name: string, value: string) => headers.set(name, value), send };
  const content = Buffer.from("bytes");
  void sendFile(res as never, { ...file, content, cacheControl: "private, no-store" });
  expect(send).toHaveBeenCalledWith(content);
  return Object.fromEntries(headers);
}

describe("sendFile: a stored file, served restrictively (D-187 §5)", () => {
  it("serves a PDF inline under its detected type, with no active content and same-site only", () => {
    expect(served({ mimeType: "application/pdf", fileName: "contract.pdf" })).toEqual({
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "Cross-Origin-Resource-Policy": "same-site",
      "Content-Disposition": 'inline; filename="contract.pdf"',
      "Cache-Control": "private, no-store",
    });
  });

  it.each([
    ["image/jpeg", "consent.jpg"],
    ["image/png", "floor-plan.png"],
    ["image/webp", "image.webp"],
    ["image/gif", "image.gif"],
  ])("serves a raster image (%s) inline in a sandbox", (mimeType, fileName) => {
    expect(served({ mimeType, fileName })).toMatchObject({
      "Content-Type": mimeType,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": `inline; filename="${fileName}"`,
    });
  });

  it.each([
    [
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "fact-sheet.pptx",
    ],
    ["application/vnd.ms-excel", "menu.xls"],
    ["application/octet-stream", "contract.bin"],
  ])("serves anything else (%s) as a download", (mimeType, fileName) => {
    expect(served({ mimeType, fileName })).toMatchObject({
      "Content-Security-Policy": "default-src 'none'",
      "Cross-Origin-Resource-Policy": "same-site",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    });
  });
});

/** A store with two files, and a server that sends them. */
async function startStore() {
  const dir = await mkdtemp(join(tmpdir(), "ampm-sending-"));
  const store = new LocalStorageAdapter(dir, "test-media-signing-secret-at-least-32-chars");
  await store.putObject("small", Buffer.from("0123456789"), "video/mp4");
  await store.putObject("large", Buffer.alloc(LARGE), "video/mp4");
  const app = new ExpressAdapter();
  let mimeType = "video/mp4";
  const sending: Promise<void>[] = [];
  app.get("/:name", async (req: Request<{ name: string }>, res: Response) => {
    const content = await store.openObject(req.params.name);
    const file = { content, mimeType, fileName: "video.mp4", cacheControl: "private" };
    sending.push(sendFile(res, file));
  });
  const server = createServer(app.getInstance());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    ...{ store, url, sending },
    sendAs: (type: string) => (mimeType = type),
    stop: async () => {
      server.close();
      server.closeAllConnections();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

describe("sendFile: a stored video, in the pieces a player asks for (D-248)", () => {
  let on: Awaited<ReturnType<typeof startStore>>;
  beforeAll(async () => (on = await startStore()));
  afterAll(() => on.stop());

  /** The status, range headers and body the server answers a request with these headers. */
  async function ask(headers: Record<string, string> = {}) {
    const response = await fetch(`${on.url}/small`, { headers });
    return {
      status: response.status,
      range: response.headers.get("content-range"),
      length: response.headers.get("content-length"),
      disposition: response.headers.get("content-disposition"),
      accepts: response.headers.get("accept-ranges"),
      body: await response.text(),
    };
  }

  it("sends the whole video, as a download, and says it answers ranges", async () => {
    expect(await ask()).toEqual({
      status: 200,
      range: null,
      length: "10",
      disposition: 'attachment; filename="video.mp4"',
      accepts: "bytes",
      body: "0123456789",
    });
  });

  it.each([
    ["bytes=0-1", "bytes 0-1/10", "01"], // Safari's first question
    ["bytes=4-", "bytes 4-9/10", "456789"],
    ["bytes=-3", "bytes 7-9/10", "789"],
    ["bytes=8-99", "bytes 8-9/10", "89"],
  ])("sends the piece %s asks for", async (range, contentRange, body) => {
    expect(await ask({ range })).toMatchObject({
      status: 206,
      range: contentRange,
      length: String(body.length),
      body,
    });
  });

  it("refuses a piece past the end", async () => {
    expect(await ask({ range: "bytes=10-" })).toMatchObject({ status: 416, range: "bytes */10" });
  });

  it.each([
    ["several pieces", { range: "bytes=0-1,5-6" }],
    ["another unit", { range: "items=0-1" }],
    ["a malformed range", { range: "bytes" }],
    ["a piece of an earlier copy", { range: "bytes=0-1", "if-range": '"old"' }],
  ])("sends the whole video for %s", async (_name, headers) => {
    expect(await ask(headers)).toMatchObject({ status: 200, range: null, body: "0123456789" });
  });
});

describe("sendFile: a stored file, never whole in memory (D-460)", () => {
  let on: Awaited<ReturnType<typeof startStore>>;
  beforeEach(async () => (on = await startStore()));
  afterEach(() => on.stop());

  it("reads no further ahead than it is taken, and closes the file when somebody goes", async () => {
    const reads = vi.spyOn(ReadStream.prototype, "push");
    const socket = connect(Number(new URL(on.url).port), "127.0.0.1");
    socket.pause();
    socket.write("GET /large HTTP/1.1\r\nHost: x\r\n\r\n");
    const taken = () =>
      reads.mock.calls.reduce((sum, [piece]) => sum + ((piece as Buffer | null)?.length ?? 0), 0);
    await vi.waitFor(async () => {
      const before = taken();
      expect(before).toBeGreaterThan(0);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(taken()).toBe(before);
    });
    expect(taken()).toBeLessThan(LARGE / 4);
    reads.mockRestore();
    socket.destroy();
    await expect(Promise.all(on.sending)).resolves.toBeDefined();
  });

  it("takes somebody who left before the file began for no fault, and closes the file", async () => {
    const content = await on.store.openObject("small");
    const closed = vi.spyOn(content, "close");
    const server = createServer((_req, res) => {
      res.destroy();
      res.once("close", () => {
        const file = {
          content,
          mimeType: "image/webp",
          fileName: "a.webp",
          cacheControl: "private",
        };
        on.sending.push(
          sendFile(Object.assign(res, { req: { headers: {}, method: "GET" } }) as never, file),
        );
      });
    }).listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    await expect(fetch(`http://127.0.0.1:${port}/`)).rejects.toThrow();
    await vi.waitFor(() => expect(on.sending).toHaveLength(1));
    await expect(on.sending[0]).resolves.toBeUndefined();
    expect(closed).toHaveBeenCalled();
    server.close();
  });

  it("answers that the copy a browser kept is still right", async () => {
    on.sendAs("image/webp");
    const first = await fetch(`${on.url}/small`);
    expect(await first.text()).toBe("0123456789");
    const etag = first.headers.get("etag") ?? "";
    expect(etag).toMatch(/^W\/"[0-9a-f]+-[0-9a-f]+"$/);
    const again = await fetch(`${on.url}/small`, {
      headers: { "if-none-match": etag, "cache-control": "max-age=0" },
    });
    expect([again.status, await again.text()]).toEqual([304, ""]);
  });

  it("answers what it would send without sending it", async () => {
    const res = await fetch(`${on.url}/large`, { method: "HEAD" });
    expect([res.status, res.headers.get("content-length")]).toEqual([200, String(LARGE)]);
    expect(await res.text()).toBe("");
  });

  it("opens no more than it may at once, and one again as soon as one is closed", async () => {
    const all = await Promise.all(
      Array.from({ length: OPEN_FILES_MAX }, () => on.store.openObject("small")),
    );
    const busy = { code: "unavailable", retryAfterSeconds: 5 };
    await expect(on.store.openObject("small")).rejects.toMatchObject(busy);
    await all[0]?.close();
    await all[0]?.close();
    const next = await on.store.openObject("small");
    await expect(on.store.openObject("small")).rejects.toMatchObject(busy);
    await Promise.all([next, ...all].map((one) => one.close()));
    await expect(on.store.openObject("absent")).rejects.toMatchObject({ code: "not_found" });
  });
});
