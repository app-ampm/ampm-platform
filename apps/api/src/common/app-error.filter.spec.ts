import { HttpException, NotFoundException } from "@nestjs/common";
import { errors, isAppError } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { AppErrorFilter, answerParserRefusal } from "./app-error.filter.js";
import type { AppLogger } from "./logger.service.js";

function run(exception: unknown) {
  const response = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() };
  const request = { method: "GET", route: { path: "/enquiries/:id" }, url: "/enquiries/1?token=x" };
  const http = { getResponse: () => response, getRequest: () => request };
  const host = { switchToHttp: () => http };
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as AppLogger;
  new AppErrorFilter(logger).catch(exception, host as never);
  return {
    status: response.status.mock.calls[0]?.[0],
    body: response.json.mock.calls[0]?.[0],
    headers: response.setHeader.mock.calls,
    logger,
  };
}

/** An error as the express body parser raises it (http-errors): a plain Error with a status. */
function parserError(message: string, status: number, type: string): Error {
  return Object.assign(new Error(message), { status, statusCode: status, type, expose: true });
}

describe("AppErrorFilter", () => {
  it("keeps a typed error's code and status", () => {
    const { status, body } = run(errors.notFound());
    expect(status).toBe(404);
    expect(body).toEqual({ error: { code: "not_found", message: "Not found" } });
  });

  it("answers an error's retryAfterSeconds as Retry-After, outside the envelope (D-189 §3)", () => {
    const limited = run(errors.rateLimited("Too many codes", 27));
    expect(limited.status).toBe(429);
    expect(limited.headers).toEqual([["Retry-After", "27"]]);
    expect(limited.body).toEqual({ error: { code: "rate_limited", message: "Too many codes" } });
    expect(run(errors.unavailable("Try later", 3600)).headers).toEqual([["Retry-After", "3600"]]);
    expect(run(errors.rateLimited()).headers).toEqual([]);
    expect(run(errors.notFound()).headers).toEqual([]);
  });

  it("keeps the field paths of an edge validation failure", () => {
    const { status, body } = run(errors.validation([{ path: "email", message: "Invalid email" }]));
    expect(status).toBe(400);
    expect(body.error).toEqual({
      code: "validation_failed",
      message: "Validation failed",
      details: [{ path: "email", message: "Invalid email" }],
    });
  });

  it("answers a schema failure in server code as internal, not as the caller's mistake", () => {
    // A ZodError that reaches the filter came from the API parsing its own data (a response model);
    // edge validation leaves the pipe as a typed validation error instead.
    const result = z.object({ email: z.email() }).safeParse({ email: "stored-but-invalid" });
    const { status, body, logger } = run(result.success ? null : result.error);
    expect(status).toBe(500);
    expect(body).toEqual({ error: { code: "internal", message: "Something went wrong" } });
    expect(logger.error).toHaveBeenCalled();
  });

  it("maps the body parser's client errors to their status and a fixed message", () => {
    const tooLarge = run(parserError("request entity too large", 413, "entity.too.large"));
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body).toEqual({
      error: { code: "payload_too_large", message: "Request body too large" },
    });
    expect(tooLarge.logger.error).not.toHaveBeenCalled();
    expect(tooLarge.logger.info).toHaveBeenCalled();

    const malformed = run(parserError("Unexpected token } in JSON", 400, "entity.parse.failed"));
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe("validation_failed");
    expect(malformed.body.error.message).not.toContain("Unexpected token");

    const charset = run(parserError('unsupported charset "UTF-7"', 415, "charset.unsupported"));
    expect(charset.status).toBe(415);
    expect(charset.body.error.code).toBe("unsupported_media_type");
  });

  it("answers a parser refusal before Nest rewrites it, by its type and never with its text", () => {
    // As body-parser raises invalid JSON: V8's SyntaxError, quoting the body, with the http-errors
    // fields. Nest would turn a SyntaxError into a BadRequestException carrying that message.
    const quoted = Object.assign(new SyntaxError(`Unexpected token '"', ""secret"" is not JSON`), {
      status: 400,
      statusCode: 400,
      type: "entity.parse.failed",
      body: '"secret"',
    });
    const passed: unknown[] = [];
    const answer = (error: unknown) =>
      answerParserRefusal(error, {}, {}, (next?: unknown) => passed.push(next));
    answer(quoted);
    expect(passed).toHaveLength(1);
    expect(isAppError(passed[0]) && passed[0].toEnvelope()).toEqual({
      error: { code: "validation_failed", message: "Malformed request body" },
    });

    answer(parserError("request entity too large", 413, "entity.too.large"));
    expect(isAppError(passed[1]) && passed[1].status).toBe(413);

    // Anything else passes on unchanged: an unexpected error for the filter to log as internal,
    // a typed error with its own answer.
    const unexpected = new Error("stream encoding should not be set");
    const typed = errors.notFound();
    answer(unexpected);
    answer(typed);
    expect(passed.slice(2)).toEqual([unexpected, typed]);
    expect(passed[3]).toBe(typed);
  });

  it("asks to try again when a limit of the database ran out, and logs which one (D-455)", () => {
    const cause = { originalCode: "55P03" };
    const meta = { driverAdapterError: { cause } };
    const held = run(Object.assign(new Error("Raw query failed"), { code: "P2010", meta }));
    expect(held.status).toBe(503);
    expect(held.headers).toEqual([["Retry-After", "5"]]);
    expect(held.body.error).toEqual({
      code: "unavailable",
      message: "Somebody else is changing this right now. Try again in a moment.",
    });
    const where = { route: "GET /enquiries/:id" };
    expect(held.logger.warn).toHaveBeenCalledWith("request.timed_out", { ...where, limit: "lock" });
    expect(held.logger.error).not.toHaveBeenCalled();

    const full = new Error("timeout exceeded when trying to connect");
    const { status, logger } = run(full);
    expect(status).toBe(503);
    const fields = { ...where, limit: "connection" };
    expect(logger.error).toHaveBeenCalledWith("request.timed_out", fields, full);
  });

  it("maps framework exceptions by status and hides unexpected errors", () => {
    expect(run(new NotFoundException()).body.error.code).toBe("not_found");
    expect(run(new HttpException("teapot", 418)).status).toBe(418);
    const unexpected = run(new Error("database password is hunter2"));
    expect(unexpected.status).toBe(500);
    expect(unexpected.body.error.message).not.toContain("hunter2");
    expect(unexpected.logger.error).toHaveBeenCalled();
    // A status outside 4xx on a non-framework error is never trusted.
    expect(run(Object.assign(new Error("upstream"), { status: 503 })).status).toBe(500);
  });
});
