import { Controller, HttpCode, Post } from "@nestjs/common";
import { errorReport, type ErrorReport, type ErrorReportResponse } from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody } from "../../common/zod.js";
import { AuditExempt, Public } from "../../policy/decorators.js";
import { ErrorReportsService } from "./error-reports.service.js";

/** Errors the app and the website met, on their way to the error tracker (D-254). */
@Controller("error-reports")
export class ErrorReportsController {
  constructor(private readonly reports: ErrorReportsService) {}

  @Post()
  // Public: a sign-in screen can crash too. It only writes a log line and a tracker event.
  @Public()
  @RateLimit({ name: "error_reports", limit: 20, windowMs: 60_000, failClosed: true })
  @HttpCode(202)
  @AuditExempt("an anonymous error report; it changes no record, and the log line is the trace")
  report(@ZodBody(errorReport) body: ErrorReport): ErrorReportResponse {
    this.reports.accept(body);
    return { received: true };
  }
}
