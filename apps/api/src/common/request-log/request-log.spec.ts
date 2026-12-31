import { EventEmitter } from "node:events";

import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../logger.service.js";
import { requestContext } from "../request-context.js";
import { RequestLog } from "./request-log.js";

const ID = "0196a0b0-0000-7000-8000-00000000a001";

/** A request that is answered with `status`, or left by its caller before it was. */
function make() {
  const written = { info: vi.fn(), debug: vi.fn() };
  const log = new RequestLog(written as unknown as AppLogger);
  const pass = (
    { path, status, isLeft = false }: { path?: string; status: number; isLeft?: boolean },
    inside: () => void = () => undefined,
  ) => {
    const req = { method: "GET", originalUrl: `/hotels/${ID}?q=priya` } as Request;
    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      writableFinished: false,
    }) as unknown as Response & { writableFinished: boolean };
    log.follow(req, res, inside);
    if (path) req.route = { path };
    res.statusCode = status;
    res.writableFinished = !isLeft;
    res.emit("close");
  };
  return { log, written, pass };
}

describe("RequestLog", () => {
  it("writes one line with the route, the status and how long it took", () => {
    vi.useFakeTimers();
    const { written, pass } = make();
    pass({ path: "/hotels/:id", status: 200 }, () => vi.advanceTimersByTime(120));
    vi.useRealTimers();
    expect(written.info).toHaveBeenCalledExactlyOnceWith("http.request", {
      method: "GET",
      route: "/hotels/:id",
      status: 200,
      ms: 120,
    });
  });

  it("never writes the address itself, which may hold a guest's link or a name somebody looked for", () => {
    const { written, pass } = make();
    pass({ status: 404 });
    expect(written.info.mock.calls[0]?.[1]).toMatchObject({ route: "none", status: 404 });
    expect(JSON.stringify(written.info.mock.calls)).not.toMatch(/priya|0196a0b0/);
  });

  it("says when the caller left before the answer was there", () => {
    const { written, pass } = make();
    pass({ path: "/hotels/:id", status: 200, isLeft: true });
    expect(written.info.mock.calls[0]?.[1]).toMatchObject({ status: 499 });
  });

  it("keeps the health check, asked all day long, out of the usual log unless it fails", () => {
    const { written, pass } = make();
    pass({ path: "/health", status: 200 });
    expect(written.info).not.toHaveBeenCalled();
    expect(written.debug).toHaveBeenCalledOnce();
    pass({ path: "/health", status: 503 });
    expect(written.info).toHaveBeenCalledOnce();
  });

  it("writes it as the request's own, whoever ends the answer", () => {
    const { log, written } = make();
    const seen: (string | undefined)[] = [];
    written.info.mockImplementation(() => seen.push(requestContext.requestId()));
    const res = Object.assign(new EventEmitter(), { statusCode: 200, writableFinished: true });
    const context = { requestId: "req-1", ip: null, principal: null, access: null };
    requestContext.run(context, () =>
      log.follow({ method: "GET" } as Request, res as unknown as Response, () => undefined),
    );
    res.emit("close");
    expect(seen).toEqual(["req-1"]);
  });

  it("counts what it saw, for the metrics", () => {
    vi.useFakeTimers();
    const { log, pass } = make();
    pass({ path: "/hotels", status: 200 }, () => vi.advanceTimersByTime(1500));
    pass({ path: "/hotels", status: 500 }, () => vi.advanceTimersByTime(500));
    pass({ path: "/hotels", status: 404 });
    pass({ path: "/health", status: 200 });
    vi.useRealTimers();
    expect(log.figures()).toEqual({ answered: 3, failed: 1, seconds: 2 });
  });
});
