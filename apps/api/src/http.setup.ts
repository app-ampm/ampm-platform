import type { IncomingMessage } from "node:http";

import type { NestApplicationOptions } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import {
  CONTRACT_HEADER,
  DEVICE_ID_HEADER,
  errors,
  isContractServed,
  WHATSAPP_WEBHOOK_PATH,
} from "@ampm/core";
import type { NextFunction, Request, RequestHandler, Response } from "express";

import { answerParserRefusal } from "./common/app-error.filter.js";
import { edgeProxy } from "./common/edge-proxy.js";
import { AppLogger } from "./common/logger.service.js";
import { requestContextMiddleware } from "./common/request-context.middleware.js";
import { RequestLog } from "./common/request-log/request-log.js";
import { ENV, type Env } from "./env.js";

/**
 * The largest JSON body the API reads. JSON requests carry records, never files, so a bigger body is
 * refused by the parser before any guard runs, and AppErrorFilter answers it as payload_too_large. A
 * file goes up as raw bytes to an upload route, which reads it after the guards, in its handler, with
 * its own cap (common/bounded-body.ts; D-187).
 */
export const JSON_BODY_LIMIT = "100kb";

/**
 * Whether the parser takes a request's body: every JSON one but Meta's reports on WhatsApp messages, which come a thousand
 * at a time. That route reads its own, after the guards and with a cap of its own, as an upload does (D-187, D-439).
 */
export function isParsedAsJson({ headers, url = "" }: Pick<IncomingMessage, "headers" | "url">) {
  const path = url.replace(/\?.*$/, "").replace(/\/+$/, "").toLowerCase();
  if (path === WHATSAPP_WEBHOOK_PATH) return false;
  return /^\s*application\/json\s*(?:;|$)/i.test(headers["content-type"] ?? "");
}

/**
 * How main.ts and the e2e suite create the application. `rawBody` keeps the exact request bytes on
 * `req.rawBody`, so the payment webhook can verify the provider's HMAC signature over them (feature 8.3,
 * AC-02.6). `bodyParser: false` stops Nest adding its own parsers: configureHttp adds the JSON parser and
 * nothing else, so no other body is read before the guards (D-187).
 *
 * @example
 * const app = await NestFactory.create<NestExpressApplication>(AppModule, HTTP_APP_OPTIONS);
 */
export const HTTP_APP_OPTIONS = {
  rawBody: true,
  bodyParser: false,
} as const satisfies NestApplicationOptions;

/** The headers a web portal may read from an API response: the request id, and a busy answer's wait. */
const EXPOSED_HEADERS = ["x-request-id", "retry-after", DEVICE_ID_HEADER];

/** CORS as app.enableCors takes it, with the fields the API sets. */
export interface ApiCorsOptions {
  origin: string[];
  methods: string[];
  allowedHeaders: string[];
  exposedHeaders: string[];
  maxAge: number;
}

/**
 * CORS for the web build of the client portals (the native apps need none): the configured origins,
 * or in development the local Metro and Next origins when none are configured.
 *
 * @example
 * app.enableCors(corsOptions(app.get<Env>(ENV)));
 */
export function corsOptions(env: Pick<Env, "CORS_ORIGINS" | "NODE_ENV">): ApiCorsOptions {
  const origins =
    env.CORS_ORIGINS.length > 0
      ? env.CORS_ORIGINS
      : env.NODE_ENV === "development"
        ? ["http://localhost:8082", "http://localhost:3417"]
        : [];
  return {
    origin: origins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: [
      "authorization",
      "content-type",
      "x-request-id",
      DEVICE_ID_HEADER,
      CONTRACT_HEADER,
    ],
    exposedHeaders: [...EXPOSED_HEADERS],
    maxAge: 600,
  };
}

/** Tells an app from before the oldest contract the API serves that it has to be updated (D-462). */
export function refuseOldApps(oldest?: number): RequestHandler {
  return (req, res, next) => {
    if (isContractServed(req.header(CONTRACT_HEADER), oldest)) return next();
    const refusal = errors.appOutdated();
    res.status(refusal.status).json(refusal.toEnvelope());
  };
}

/**
 * HTTP settings shared by the server and the e2e suite, so the tests exercise what runs. Express
 * runs middleware in the order it is added: whose word is taken for the caller's address, then the request context (step 0) and the request's line in the log, so the JSON
 * parser and its refusals run inside it, and the parser's refusals are answered right after it,
 * in fixed wording, before Nest rewrites them. The JSON parser is the only one (D-187): a body of any
 * other type is left unread for the route, and only an upload route reads one, after the guards.
 *
 * @example
 * const app = await NestFactory.create<NestExpressApplication>(AppModule, HTTP_APP_OPTIONS);
 * configureHttp(app);
 */
export function configureHttp(app: NestExpressApplication): void {
  const onStranger = () =>
    app.get(AppLogger).warn("proxy.not_ours", {
      reason: "a forwarded address came without the web server's secret; see EDGE_PROXY_SECRET",
    });
  app.use(edgeProxy({ secret: app.get<Env>(ENV).EDGE_PROXY_SECRET, onStranger }));
  app.use(requestContextMiddleware);
  app.use(app.get(RequestLog).follow);
  // Baseline response hardening on the JSON API (Caddy adds HSTS and the edge headers): never let a
  // browser sniff the content type, leak a referrer cross-origin, or frame an API response. Set before
  // the body parser so even its refusals (malformed, oversized or unsupported body) carry the headers.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "DENY");
    // A phone's or a browser's own cache is a plain file: no answer is kept there unless its route says so (D-418).
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(refuseOldApps());
  app.useBodyParser("json", { limit: JSON_BODY_LIMIT, type: isParsedAsJson });
  app.use(answerParserRefusal);
  // Says nothing a caller needs and names the framework to anyone probing for it.
  app.disable("x-powered-by");
}
