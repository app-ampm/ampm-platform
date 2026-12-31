import { Inject, Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { Redis } from "ioredis";
import { z } from "zod";

import { ENV, type Env } from "../../env.js";
import { AppLogger } from "../logger.service.js";
import { SharedCache } from "./shared-cache.js";

/** Every process of AMPM listens here for what the others changed. */
const CHANNEL = "ampm:forget";

const change = z.object({ cache: z.string(), key: z.string() });

function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * The caches of this process, and the word between processes when something in one of them changed (D-457). A plan is
 * often activated by the worker and asked for in the API; without this the API went on for up to five minutes as if
 * nobody had paid. The word goes over Redis, as the jobs do. A process that lost Redis may miss one, so it empties its
 * caches and keeps nothing until it hears again. Without `REDIS_URL` (development, the tests) there is one process.
 *
 * @example
 * constructor(caches: SharedCaches) { this.entitlements = caches.open<Entitlements>("entitlements"); }
 */
@Injectable()
export class SharedCaches implements OnApplicationShutdown {
  private readonly caches = new Map<string, SharedCache<unknown>>();
  private readonly speaker: Redis | null;
  private readonly listener: Redis | null;
  private isListening: boolean;

  constructor(
    @Inject(ENV) { REDIS_URL }: Pick<Env, "REDIS_URL">,
    private readonly logger: AppLogger,
  ) {
    this.isListening = !REDIS_URL;
    this.speaker = REDIS_URL ? new Redis(REDIS_URL, { maxRetriesPerRequest: 1 }) : null;
    this.listener = REDIS_URL
      ? new Redis(REDIS_URL, { autoResubscribe: false, connectionName: "ampm-caches" })
      : null;
    // Without a listener for "error" ioredis prints to the console; the health check is what tells of Redis.
    this.speaker?.on("error", () => undefined);
    this.listener?.on("error", () => undefined);
    this.listener?.on("ready", () => void this.listen());
    this.listener?.on("close", () => this.stopKeeping());
    this.listener?.on("message", (_channel, message) => this.hear(message));
  }

  /** The cache of one kind of value; `name` is the same in every process. Once for each. */
  open<T>(name: string): SharedCache<T> {
    if (this.caches.has(name)) throw new Error(`the cache "${name}" is open already`);
    const cache = new SharedCache<T>(
      (key) => this.tell(name, key),
      () => this.isListening,
    );
    this.caches.set(name, cache);
    return cache;
  }

  async onApplicationShutdown(): Promise<void> {
    // A socket left open would hold the process past its stop (see RedisRateLimitStore), and a client that is looking for
    // Redis would wait with its QUIT until it finds it.
    await Promise.all(
      [this.speaker, this.listener].map(async (client) => {
        if (client?.status !== "ready") return client?.disconnect();
        await client.quit().catch(() => client.disconnect());
      }),
    );
  }

  private tell(cache: string, key: string): void {
    this.speaker?.publish(CHANNEL, JSON.stringify({ cache, key })).catch((error: unknown) => {
      this.logger.warn("shared_cache.not_told", { cache, error: String(error) });
    });
  }

  private async listen(): Promise<void> {
    try {
      await this.listener?.subscribe(CHANNEL);
      this.isListening = true;
    } catch (error) {
      // The connection went while asking; the next one asks again.
      this.logger.warn("shared_cache.not_listening", { error: String(error) });
    }
  }

  private stopKeeping(): void {
    this.isListening = false;
    for (const cache of this.caches.values()) cache.drop();
  }

  /** A word it can't read, which only another version of AMPM would send, may be about anything: so it keeps nothing. */
  private hear(message: string): void {
    const heard = change.safeParse(jsonOf(message));
    if (heard.success) {
      this.caches.get(heard.data.cache)?.drop(heard.data.key);
      return;
    }
    this.logger.warn("shared_cache.not_understood");
    for (const cache of this.caches.values()) cache.drop();
  }
}
