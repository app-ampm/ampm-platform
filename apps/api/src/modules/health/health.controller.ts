import { Controller, Get, HttpCode, Res } from "@nestjs/common";
import { healthResponse, type HealthResponse } from "@ampm/core";
import type { Response } from "express";

import { RateLimitExempt } from "../../common/rate-limit/rate-limit.decorator.js";
import { Public } from "../../policy/decorators.js";
import { HealthService, isUsable } from "./health.service.js";

@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /**
   * 200 while the API has what it needs, 503 otherwise, for the container's health check and the deploy gate (D-454). The
   * uptime check asks for `"status":"ok"` as well, so it also tells of a worker that is silent.
   */
  @Public()
  @RateLimitExempt(
    "the deploy gate and the uptime check poll it; it asks each part for one word and refusing it would read as an outage",
  )
  @Get()
  @HttpCode(200)
  async get(@Res({ passthrough: true }) response: Response): Promise<HealthResponse> {
    const result = healthResponse.parse(await this.health.check());
    if (!isUsable(result)) response.status(503);
    return result;
  }
}
