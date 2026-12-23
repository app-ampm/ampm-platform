import { Module } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { describe, expect, it, vi } from "vitest";

import { ENV, loadEnv } from "../../env.js";
import { PolicyModule } from "../../policy/policy.module.js";
import {
  BOT_CHECK_ADAPTER,
  SiteverifyBotCheckAdapter,
  StubBotCheckAdapter,
  type BotCheckAdapter,
} from "./bot-check.adapter.js";
import { botCheckAdapterFor, BotCheckModule } from "./bot-check.module.js";
import { AppLogger } from "../logger.service.js";
import { MemoryRateLimitStore, RateLimitStore } from "../rate-limit/rate-limit.store.js";
import { BotCheckWithFallback, OwnCheck } from "./own-check.js";
import { solve } from "./testing/solve.js";

/* The bot check is one provider for every module that imports BotCheckModule (D-189 §7). */

const development = {
  DATABASE_URL: "postgres://localhost:5432/ampm",
  IDENTITY_PROVIDER: "local",
  // Built at run time, so no secret-looking literal sits in the repository.
  IDENTITY_LOCAL_SECRET: "l".repeat(40),
};
const logger = { info: vi.fn(), warn: vi.fn() };

/** Only what the bot check takes from PolicyModule: the counter. */
@Module({
  providers: [{ provide: RateLimitStore, useClass: MemoryRateLimitStore }],
  exports: [RateLimitStore],
})
class CounterModule {}

describe("botCheckAdapterFor", () => {
  it("is the stub until a siteverify provider is configured with its URL and secret", () => {
    expect(botCheckAdapterFor(loadEnv(development), logger)).toBeInstanceOf(StubBotCheckAdapter);
    const siteverify = loadEnv({
      ...development,
      BOT_CHECK_PROVIDER: "siteverify",
      BOT_CHECK_URL: "https://verify.example/siteverify",
      BOT_CHECK_SECRET: "b".repeat(24),
    });
    expect(botCheckAdapterFor(siteverify, logger)).toBeInstanceOf(SiteverifyBotCheckAdapter);
  });
});

describe("BotCheckModule", () => {
  it("exports the provider's check, with AMPM's own behind it, to the module that imports it", async () => {
    const moduleRef = await Test.createTestingModule({ imports: [BotCheckModule] })
      .overrideModule(PolicyModule)
      .useModule(CounterModule)
      .useMocker((token) => {
        if (token === ENV) return loadEnv(development);
        if (token === AppLogger) return logger;
        return undefined;
      })
      .compile();
    const check = moduleRef.get<BotCheckAdapter>(BOT_CHECK_ADAPTER);
    expect(check).toBeInstanceOf(BotCheckWithFallback);
    expect(check).toHaveProperty("provider", expect.any(StubBotCheckAdapter));
    const token = solve(moduleRef.get(OwnCheck).issue({}));
    expect(await check.verify(token, { remoteIp: undefined })).toBe(true);
  });
});
