import type { INestApplication } from "@nestjs/common";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { Redis } from "ioredis";
import { Server, type ServerOptions } from "socket.io";

import { ENV, type Env } from "./env.js";
import { corsOptions } from "./http.setup.js";

/**
 * Socket.IO for the chat gateway (D-221): the same allowed origins as the REST API, and, when
 * `REDIS_URL` is set (production), the Redis adapter, so a room reaches the sockets of every API
 * instance. Without it (development, the e2e suite) rooms stay in this process.
 */
export class ChatIoAdapter extends IoAdapter {
  private readonly clients: Redis[] = [];

  constructor(
    app: INestApplication,
    private readonly env: Pick<Env, "CORS_ORIGINS" | "NODE_ENV" | "REDIS_URL">,
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: Partial<ServerOptions>): Server {
    const { origin, methods, allowedHeaders } = corsOptions(this.env);
    const settings: Partial<ServerOptions> = {
      ...options,
      cors: { origin, methods, allowedHeaders },
      // Live chat needs no more than a message's worth per frame (4000 characters and its envelope).
      maxHttpBufferSize: 64 * 1024,
    };
    // As IoAdapter does: share the API's HTTP server (port 0, the gateway's default), else its own port.
    const server =
      this.httpServer && port === 0
        ? new Server(this.httpServer, settings)
        : new Server(port, settings);
    if (this.env.REDIS_URL) {
      const pub = new Redis(this.env.REDIS_URL, { maxRetriesPerRequest: 1 });
      const sub = pub.duplicate();
      this.clients.push(pub, sub);
      server.adapter(createAdapter(pub, sub));
    }
    return server;
  }

  /** Closes the Redis clients with the server, so they do not hold the process open at shutdown. */
  override async close(server: Server): Promise<void> {
    await super.close(server);
    await Promise.all(this.clients.map((client) => client.quit().catch(() => client.disconnect())));
  }
}

/**
 * Puts the chat's Socket.IO settings on an app before it listens; main.ts and the e2e suite both call it.
 *
 * @example
 * configureSockets(app);
 * await app.listen(env.PORT);
 */
export function configureSockets(app: INestApplication): void {
  app.useWebSocketAdapter(new ChatIoAdapter(app, app.get<Env>(ENV)));
}
