import { Global, Module } from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";

import { ENV, loadEnv } from "../env.js";
import { AppErrorFilter } from "./app-error.filter.js";
import { EnvelopeInterceptor } from "./envelope.interceptor.js";
import { ERROR_TRACKER_PROVIDER } from "./error-tracking/error-tracker.provider.js";
import { ErrorTracker } from "./error-tracking/error-tracker.js";
import { AppLogger } from "./logger.service.js";
import { RequestLog } from "./request-log/request-log.js";
import { SharedCaches } from "./shared-cache/shared-caches.js";
import { UploadSlots, WebhookSlots } from "./upload-slot/upload-slots.js";

/**
 * Environment, logging, error tracking and the two envelopes, available everywhere, and the process's one count of
 * upload slots, which every upload route's interceptor shares (D-187), and its caches, which hear what another process
 * changed (D-457). The request context and each request's line in the log are not
 * Nest middleware: configureHttp (http.setup.ts) adds them ahead of the body parser.
 *
 * @example
 * \@Module({ imports: [PlatformModule, DbModule, PolicyModule] })
 */
@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    ERROR_TRACKER_PROVIDER,
    AppLogger,
    RequestLog,
    { provide: UploadSlots, useFactory: () => new UploadSlots() },
    WebhookSlots,
    SharedCaches,
    { provide: APP_FILTER, useClass: AppErrorFilter },
    { provide: APP_INTERCEPTOR, useClass: EnvelopeInterceptor },
  ],
  exports: [ENV, AppLogger, RequestLog, ErrorTracker, UploadSlots, WebhookSlots, SharedCaches],
})
export class PlatformModule {}
