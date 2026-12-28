import { Inject, Injectable, type LoggerService } from "@nestjs/common";
import { createLogger, type LogFields, type Logger } from "@ampm/core";

import { ENV, type Env } from "../env.js";
import { ErrorTracker } from "./error-tracking/error-tracker.js";
import { requestContext } from "./request-context.js";
import { safeWords } from "./safe-words.js";

/** The fields as they are written down: an error's own words, which may quote a query, in their safe form. */
function written(fields?: LogFields): LogFields | undefined {
  if (typeof fields?.error !== "string") return fields;
  return { ...fields, error: safeWords(fields.error) };
}

/**
 * The API's logger: core's structured JSON logger, every entry stamped with the request id and the
 * principal from the request context. Also serves as Nest's own LoggerService so framework
 * messages land in the same stream. What is logged as an error also goes to the error tracker (D-254).
 */
@Injectable()
export class AppLogger implements LoggerService {
  private readonly root: Logger;

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly tracker: ErrorTracker,
  ) {
    this.root = createLogger({ service: "ampm-api" }, { level: env.LOG_LEVEL });
  }

  /** A logger bound to the current request, or the root logger outside a request. */
  get current(): Logger {
    const context = requestContext.get();
    if (!context) return this.root;
    const principal = context.principal;
    return this.root.child({
      requestId: context.requestId,
      ...(principal && principal.type !== "system"
        ? { principalType: principal.type, principalId: principal.userId }
        : {}),
    });
  }

  debug(event: string, fields?: LogFields): void {
    this.current.debug(event, written(fields));
  }
  info(event: string, fields?: LogFields): void {
    this.current.info(event, written(fields));
  }
  warn(event: string, fields?: LogFields): void {
    this.current.warn(event, written(fields));
  }
  /**
   * Logs an error and tells the tracker. Pass what was thrown as `cause`, so the tracker has its stack.
   * Nest itself calls this with its stack as text in place of the fields.
   *
   *   this.logger.error("job.dead_lettered", { job: name, error: String(error) }, error);
   */
  error(event: string, fields?: LogFields | string, cause?: unknown): void {
    const logged = typeof fields === "string" ? { stack: fields } : fields;
    this.current.error(event, written(logged));
    this.track(event, logged, cause);
  }

  // Nest's LoggerService shape (message, context) for framework output.
  log(message: unknown, context?: string): void {
    this.current.info("nest", { message: String(message), ...(context ? { context } : {}) });
  }
  verbose(message: unknown, context?: string): void {
    this.current.debug("nest", { message: String(message), ...(context ? { context } : {}) });
  }
  fatal(message: unknown, context?: string): void {
    this.error("nest.fatal", { message: String(message), ...(context ? { context } : {}) });
  }

  private track(event: string, fields: LogFields = {}, cause?: unknown): void {
    const context = requestContext.get();
    const principal = context?.principal;
    // An Error brings its own words and stack; the fields' copies are the raw ones, for the log alone.
    const { error, stack, ...rest } = fields;
    const thrown = cause instanceof Error ? cause : undefined;
    this.tracker.capture({
      source: this.env.JOB_WORKER ? "worker" : "api",
      event,
      name: thrown?.name ?? event,
      message: thrown?.message ?? String(error ?? event),
      stack: thrown?.stack ?? (typeof stack === "string" ? stack : undefined),
      fields: context ? { ...rest, requestId: context.requestId } : rest,
      userId: principal && principal.type !== "system" ? principal.userId : undefined,
    });
  }
}
