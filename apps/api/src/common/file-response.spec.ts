import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { ExpressAdapter } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { Request, Response } from "express";

import { sendFile, type ServedFile } from "./file-response.js";

/** The headers and body a file response sends. */
function served(file: Omit<ServedFile, "bytes" | "cacheControl">) {
  const headers = new Map<string, string>();
  const send = vi.fn();
  const res = { setHeader: (name: string, value: string) => headers.set(name, value), send };
  const bytes = Buffer.from("bytes");
  sendFile(res as never, { ...file, bytes, cacheControl: "private, no-store" });
  expect(send).toHaveBeenCalledWith(bytes);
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

describe("sendFile: a video, in the pieces a player asks for (D-248)", () => {
  const bytes = Buffer.from("0123456789");
  let server: Server;
  let url = "";

  beforeAll(async () => {
    const app = new ExpressAdapter();
    app.get("/video", (_req: Request, res: Response) =>
      sendFile(res, {
        bytes,
        mimeType: "video/mp4",
        fileName: "video.mp4",
        cacheControl: "private",
      }),
    );
    server = createServer(app.getInstance());
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/video`;
  });
  afterAll(() => server.close());

  /** The status, range headers and body the server answers a request with these headers. */
  async function ask(headers: Record<string, string> = {}) {
    const response = await fetch(url, { headers });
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
