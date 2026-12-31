import { Module } from "@nestjs/common";

import { LiveWeddingsModule } from "../projects/live-weddings.module.js";
import { MetricsRepository } from "./metrics.repository.js";
import { MetricsServer } from "./metrics.server.js";
import { MetricsService } from "./metrics.service.js";
import { ProcessFigures } from "./process-figures.js";

/** Prometheus metrics on their own internal port (W8 slice 8d-1, D-247). */
@Module({
  imports: [LiveWeddingsModule],
  providers: [MetricsRepository, ProcessFigures, MetricsService, MetricsServer],
})
export class MetricsModule {}
