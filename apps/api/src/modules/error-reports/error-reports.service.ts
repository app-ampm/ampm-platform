import { Injectable } from "@nestjs/common";
import { scrubText, type ErrorReport } from "@ampm/core";

import { ErrorTracker } from "../../common/error-tracking/error-tracker.js";
import { AppLogger } from "../../common/logger.service.js";

/**
 * Passes a report from the app or the website to the log and the tracker. Logged as a warning, not an
 * error: anyone can send one, so it must not read as the API failing. Its words are scrubbed again here,
 * since a report need not come from AMPM's own code.
 */
@Injectable()
export class ErrorReportsService {
  constructor(
    private readonly logger: AppLogger,
    private readonly tracker: ErrorTracker,
  ) {}

  accept({ source, name, message, stack, scope, ...rest }: ErrorReport): void {
    const event = `${source}.${scope}_error`;
    const words = { name: scrubText(name), message: scrubText(message) };
    const fields = { scope, ...rest, path: rest.path && scrubText(rest.path) };
    this.logger.warn("client.error", { source, ...words, ...fields });
    this.tracker.capture({ source, event, ...words, stack, fields });
  }
}
