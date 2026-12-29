import { createHash, timingSafeEqual } from "node:crypto";

import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Set by the web server in front of the API on every request it hands over; the caller's own copy is replaced there. */
export const EDGE_HEADER = "x-ampm-edge";

/** What a web server says of the caller, which only AMPM's own is believed about. */
const SAID_OF_THE_CALLER = [
  "forwarded",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-port",
  "x-forwarded-proto",
  "x-real-ip",
];

const digest = (text: string): Buffer => createHash("sha256").update(text).digest();

/**
 * Believes a caller's address only from AMPM's own web server, which proves itself with a secret it shares with the API.
 * On a request from anybody else what it says of the caller is dropped, so `req.ip` is where the connection comes from:
 * the rate limits, the bot check and the audit trail read it. The secret goes no further than here.
 *
 * Without a secret every hop `TRUST_PROXY` counts is believed, as in development and behind a proxy the API can only be
 * reached through.
 *
 * @example
 * app.use(edgeProxy({ secret: env.EDGE_PROXY_SECRET, onStranger: () => logger.warn("proxy.not_ours", {}) }));
 */
export function edgeProxy({
  secret,
  onStranger,
}: {
  readonly secret: string | undefined;
  /** Told once: a caller spoke for another address without the secret, or the web server has a different one. */
  readonly onStranger: () => void;
}): RequestHandler {
  const expected = secret === undefined ? null : digest(secret);
  let isTold = false;
  return ({ headers }: Request, _res: Response, next: NextFunction) => {
    const given = headers[EDGE_HEADER];
    delete headers[EDGE_HEADER];
    if (expected === null) return next();
    if (typeof given === "string" && timingSafeEqual(digest(given), expected)) return next();
    if (!isTold && headers["x-forwarded-for"] !== undefined) {
      isTold = true;
      onStranger();
    }
    for (const name of SAID_OF_THE_CALLER) delete headers[name];
    next();
  };
}
