import type { Request, Response } from "express";
import { describe, expect, it } from "vitest";

import { requestContext, type RequestContext } from "./request-context.js";
import { requestContextMiddleware } from "./request-context.middleware.js";

/** What a request with these headers is remembered as. */
function contextOf(headers: Record<string, string>): RequestContext | undefined {
  const req = { headers, header: (name: string) => headers[name], ip: "10.0.0.1" };
  let context: RequestContext | undefined;
  requestContextMiddleware(
    req as unknown as Request,
    { setHeader: () => undefined } as unknown as Response,
    () => (context = requestContext.get()),
  );
  return context;
}

describe("requestContextMiddleware", () => {
  it("knows an app that takes new fields by the contract it names", () => {
    expect(contextOf({ "x-ampm-contract": "1" })?.takesNewFields).toBe(true);
    expect(contextOf({})?.takesNewFields).toBeUndefined();
  });
});
