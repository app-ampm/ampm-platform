import { Injectable } from "@nestjs/common";
import type { NextFunction, Request, RequestHandler, Response } from "express";

import { AppLogger } from "../logger.service.js";
import { requestContext } from "../request-context.js";

/** What nginx calls a caller who left before the answer was there; no status of HTTP's own says it. */
const CALLER_LEFT = 499;

/** The container's health check asks twice a minute and the uptime check beside it: noise, unless it fails. */
const HEALTH_ROUTE = "/health";

/** What the API answered since it started, for the metrics. */
export interface RequestFigures {
  readonly answered: number;
  /** Those answered 500 or above. */
  readonly failed: number;
  /** How long all of them took together: over `answered`, the average. */
  readonly seconds: number;
}

/**
 * One line in the log for each request, `http.request`, with its route, its status and how many milliseconds it took
 * (D-471), from the first middleware to the last byte handed over: an upload's time is the caller's line's too.
 *
 * The route is the pattern, "/hotels/:id", which says which one is slow, and never the address, which may hold a guest's
 * link or what somebody searched for. A request that reached no route, because there is none or because it was refused
 * before, says "none".
 *
 * @example
 * // {"level":"info","event":"http.request","method":"GET","route":"/hotels/:id","status":200,"ms":41,…}
 * app.use(app.get(RequestLog).follow);
 */
@Injectable()
export class RequestLog {
  private answered = 0;
  private failed = 0;
  private ms = 0;

  constructor(private readonly logger: AppLogger) {}

  /** The middleware, right after the request context, so that a refused body has its line as well. */
  readonly follow: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    const start = performance.now();
    const context = requestContext.get();
    // "close" comes after every answer, and alone when the caller left before it.
    res.once("close", () => {
      const write = () => this.write(req, res, performance.now() - start);
      if (context) requestContext.run(context, write);
      else write();
    });
    next();
  };

  figures(): RequestFigures {
    return { answered: this.answered, failed: this.failed, seconds: this.ms / 1000 };
  }

  private write(req: Request, res: Response, took: number): void {
    const route = (req.route as { path?: string } | undefined)?.path ?? "none";
    const status = res.writableFinished ? res.statusCode : CALLER_LEFT;
    const line = { method: req.method, route, status, ms: Math.round(took) };
    if (route === HEALTH_ROUTE && status === 200) {
      this.logger.debug("http.request", line);
      return;
    }
    this.answered += 1;
    this.ms += took;
    if (status >= 500) this.failed += 1;
    this.logger.info("http.request", line);
  }
}
