import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";

import { AppLogger } from "../../common/logger.service.js";
import { ENV, type Env } from "../../env.js";
import { EXPOSITION_CONTENT_TYPE } from "./metrics.format.js";
import { MetricsService } from "./metrics.service.js";

/**
 * The metrics listener (D-247): `GET /metrics` on METRICS_PORT, apart from the API's own port, so the
 * public proxy (which forwards PORT only) never exposes it and only Prometheus, on the Compose network,
 * reads it. No session, no rate limit, nothing else answered. Opened by the API process only: the
 * worker sets JOB_WORKER and opens none.
 */
@Injectable()
export class MetricsServer implements OnApplicationBootstrap, OnApplicationShutdown {
  private server: Server | null = null;

  constructor(
    private readonly metrics: MetricsService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const port = this.env.METRICS_PORT;
    if (port === undefined || this.env.JOB_WORKER) return;
    const server = createServer((request, response) => void this.answer(request, response));
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, () => resolve());
    });
    this.server = server;
    this.logger.info("metrics.started", { port });
  }

  async onApplicationShutdown(): Promise<void> {
    const server = this.server;
    this.server = null;
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  /** The port the listener took, for tests that ask for any free one. */
  address(): number | null {
    const address = this.server?.address();
    return address && typeof address === "object" ? address.port : null;
  }

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.method !== "GET" || request.url?.split("?")[0] !== "/metrics") {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = await this.metrics.render();
      response.writeHead(200, { "content-type": EXPOSITION_CONTENT_TYPE }).end(body);
    } catch (error) {
      // The database did not answer: Prometheus marks the scrape failed and the edge probe says why.
      this.logger.warn("metrics.render_failed", { error: String(error) });
      response.writeHead(503).end();
    }
  }
}
