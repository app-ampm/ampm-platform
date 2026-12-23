import { Controller, HttpCode, Post } from "@nestjs/common";
import {
  botCheckChallengeRequest,
  type BotCheckChallenge,
  type BotCheckChallengeRequest,
} from "@ampm/core";

import { AuditExempt, Public } from "../../policy/decorators.js";
import { RateLimit } from "../rate-limit/rate-limit.decorator.js";
import { ZodBody } from "../zod.js";
import { OwnCheck } from "./own-check.js";

const TEN_MINUTES = 10 * 60_000;

/** AMPM's own check, for the public forms when Turnstile fails a visitor (D-334). */
@Controller("bot-check")
export class BotCheckController {
  constructor(private readonly ownCheck: OwnCheck) {}

  @Post("challenge")
  // Public: the forms it guards have no session either. It only signs a puzzle.
  @Public()
  // Fails closed, as the forms do (D-149). Twenty leaves room for the many people behind one mobile
  // network's address; each form takes one, and one more for every send.
  @RateLimit({ name: "bot_check.challenge", limit: 20, windowMs: TEN_MINUTES, failClosed: true })
  @HttpCode(200)
  @AuditExempt("a signed puzzle for an anonymous visitor; it reads and changes no record")
  challenge(@ZodBody(botCheckChallengeRequest) body: BotCheckChallengeRequest): BotCheckChallenge {
    return this.ownCheck.issue(body);
  }
}
