import { randomUUID } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import { errors, RSVP_ERRORS, type RsvpCodeSent } from "@ampm/core";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { generateOneTimeCode, ONE_TIME_CODE_TTL_MS } from "../../../identity/one-time-code.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { OneTimeCodeMessages } from "../../admin/notification/one-time-code-messages.js";
import { isTypedCode, openTicket, sealTicket, type RsvpTicket } from "./rsvp-code-ticket.js";
import { RsvpLimits } from "./rsvp-limits.js";
import type { OpenedLink } from "./rsvp-link-state.js";
import { RsvpRepository } from "./rsvp.repository.js";

/** How long the page waits before it offers another code. How many there may be is `RsvpLimits`'. */
const RESEND_PAUSE_SECONDS = 30;

/** Who somebody says they are, and the household that is, or null. */
export interface CodeAsker {
  readonly name: string;
  readonly phone: string;
  readonly householdId: string | null;
}

/** What the page is told, and the sending that is still to do; false when nothing took the code. */
export interface IssuedCode {
  readonly answer: RsvpCodeSent;
  readonly deliver: () => Promise<boolean>;
}

/**
 * The code that opens a household on a link many hold (GR-02, AC-17.7). It goes to the number they gave, which is on the
 * list or was rung by the team, and to the email of whoever has that number. A page is answered the same whether or not
 * there is such a household and whether or not anything could reach it. What a code is for travels with the page as a
 * sealed ticket, so nothing about whoever asked is kept.
 */
@Injectable()
export class RsvpCodes {
  constructor(
    private readonly rsvp: RsvpRepository,
    private readonly messages: OneTimeCodeMessages,
    private readonly limits: RsvpLimits,
    private readonly logger: AppLogger,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Off the production server a code may be in the answer, for development and the tests: never in production. */
  get isShown(): boolean {
    return this.env.CLIENT_OTP_SCREEN_ECHO && this.env.NODE_ENV !== "production";
  }

  async issue({ id: linkId }: Pick<OpenedLink, "id">, asker: CodeAsker): Promise<IssuedCode> {
    const { householdId, name, phone } = asker;
    const code = generateOneTimeCode();
    const endsAt = Date.now() + ONE_TIME_CODE_TTL_MS;
    const ticket = { codeId: randomUUID(), code, linkId, householdId, name, phone, endsAt };
    // Asked without the household: what became of its last code would say that there is one.
    const byMobile = await this.messages.waysTo({ phone, email: null });
    return {
      deliver: () => (householdId ? this.reach(code, phone, householdId) : Promise.resolve(false)),
      answer: {
        ticket: sealTicket(this.keys.guestCodes, ticket),
        expiresInSeconds: ONE_TIME_CODE_TTL_MS / 1000,
        resendAfterSeconds: RESEND_PAUSE_SECONDS,
        by: [...byMobile, "email"],
        ...(this.isShown && householdId ? { screenCode: code } : {}),
      },
    };
  }

  /** The household a right code opens. Every refusal reads the same, and none says whether there was one. */
  async take(link: Pick<OpenedLink, "id">, sealed: string, typed: string): Promise<string> {
    const message = RSVP_ERRORS.wrongCode;
    const refused = errors.validation([{ path: "code", message }], message);
    const ticket = this.ticketOf(link, sealed);
    if (ticket === null || Date.now() >= ticket.endsAt) throw refused;
    if (!(await this.limits.allowCodeTry(ticket.codeId, ONE_TIME_CODE_TTL_MS))) throw refused;
    if (ticket.householdId === null || !isTypedCode(ticket, typed)) throw refused;
    if (!(await this.limits.spendCode(ticket.codeId, ONE_TIME_CODE_TTL_MS))) throw refused;
    return ticket.householdId;
  }

  /** Who asked for a code, for the team to look at when none came; null for a ticket of another link, or of none. */
  askerOf(link: Pick<OpenedLink, "id">, sealed: string): Pick<CodeAsker, "name" | "phone"> | null {
    return this.ticketOf(link, sealed);
  }

  private ticketOf({ id }: Pick<OpenedLink, "id">, sealed: string): RsvpTicket | null {
    const ticket = openTicket(this.keys.guestCodes, sealed);
    return ticket?.linkId === id ? ticket : null;
  }

  /** Sends the code wherever this household can be reached; false when it cannot be, or nothing took it. */
  private async reach(code: string, phone: string, id: string): Promise<boolean> {
    const to = { phone, email: await this.rsvp.emailOf(id, phone) };
    try {
      const ways = await this.messages.send(code, to, { entityType: "family_group", id });
      this.logger.info("rsvp.code_sent", { householdId: id, ways: ways.join(",") });
      return ways.length > 0;
    } catch {
      this.logger.warn("rsvp.code_not_sent", { householdId: id });
      return false;
    }
  }
}
