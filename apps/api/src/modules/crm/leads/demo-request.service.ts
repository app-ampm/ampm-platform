import { Inject, Injectable } from "@nestjs/common";
import {
  type CodeChannel,
  DEMO_REQUEST_ERRORS,
  errors,
  type DemoCodeSent,
  type DemoOpened,
  type DemoRequest,
} from "@ampm/core";

import {
  BOT_CHECK_ADAPTER,
  type BotCheckAdapter,
} from "../../../common/bot-check/bot-check.adapter.js";
import { AppLogger } from "../../../common/logger.service.js";
import { newId } from "../../../db/new-id.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import { AuthTokenService } from "../../../identity/auth-token.service.js";
import {
  generateOneTimeCode,
  hashOneTimeCode,
  ONE_TIME_CODE_TTL_MS,
  oneTimeCodeMatches,
} from "../../../identity/one-time-code.js";
import { DEMO_SETTLED } from "../../../identity/self-opened-demos.service.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { SessionService } from "../../../policy/session.service.js";
import { OneTimeCodeMessages } from "../../admin/notification/one-time-code-messages.js";
import type { DemoAddresses } from "../accounts/demo-accounts.repository.js";
import { assertWeddingAhead } from "../wedding-dates.js";
import { DemoEmails } from "./demo-emails.js";
import { DemoOpening, type Opening } from "./demo-opening.service.js";
import { DEMO_CODE_LIMITS, DemoRequestLimits } from "./demo-request-limits.js";
import { DemoRequestsRepository, type OpenDemoRequest } from "./demo-requests.repository.js";
import { buildEnquiryLead } from "./enquiry-lead.js";
import { EnquirySources } from "./enquiry-sources.js";
import { isTerminalLead } from "./lead-status.js";
import { LeadsRepository } from "./leads.repository.js";
import { SalesNotices } from "./sales-notices.js";

/** Codes one request may have; after that they fill in the form again, with its bot check. */
const CODES_PER_REQUEST = 3;
/** How long a visitor may still correct the lead their own form made. */
const CORRECTABLE_MS = 24 * 60 * 60 * 1000;

/** Where one code goes: the addresses it proves one of, and the ways the visitor is told of. */
interface CodeRoute {
  readonly to: DemoAddresses;
  readonly by: CodeChannel[];
}

/**
 * The demo, asked for on the public website and opened without anybody at AMPM (Flow 1, D-442). Three steps:
 * - `request` checks for bots and limits, saves the lead at once, so that no one who asks is ever lost, and sends one code
 *   to the mobile and the email they gave;
 * - `sendAgain` sends a new code in place of the last;
 * - `verify` takes the code and opens the demo (`DemoOpening`), answering a one-time entry the portal exchanges for a
 *   session.
 * Until the right code is typed no answer says whether an address is known. Sales hears of a demo that opened at once, and
 * of one that didn't from the sweep (`DemoRequestSweep`).
 */
@Injectable()
export class DemoRequestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leads: LeadsRepository,
    private readonly sources: EnquirySources,
    private readonly requests: DemoRequestsRepository,
    private readonly limits: DemoRequestLimits,
    private readonly messages: OneTimeCodeMessages,
    private readonly opening: DemoOpening,
    private readonly tokens: AuthTokenService,
    private readonly sessions: SessionService,
    private readonly sales: SalesNotices,
    private readonly emails: DemoEmails,
    private readonly logger: AppLogger,
    @Inject(BOT_CHECK_ADAPTER) private readonly botCheck: BotCheckAdapter,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async request(
    request: DemoRequest,
    remoteIp: string | undefined,
    now: Date = new Date(),
  ): Promise<DemoCodeSent> {
    if (!(await this.botCheck.verify(request.botToken, { remoteIp }))) {
      throw errors.validation([
        { path: "botToken", message: "Complete the bot check to continue" },
      ]);
    }
    assertWeddingAhead(request);
    const given = { phone: request.phone ?? null, email: request.email ?? null };
    const emailNeeded = errors.validation([
      { path: "email", message: DEMO_REQUEST_ERRORS.emailNeeded },
    ]);
    // Before anything is counted or saved: the form stays on the page to be completed, and is sent again at once.
    if (!given.email && (await this.messages.waysTo(given)).length === 0) throw emailNeeded;
    await this.limits.allow([given.phone, given.email]);
    const route = await this.routeTo(given);
    if (route.by.length === 0) throw emailNeeded;
    const id = newId(now.getTime());
    const code = generateOneTimeCode();
    await this.save({ id, code, sentTo: route.to }, request, now);
    return this.send(id, code, route);
  }

  async sendAgain(id: string, now: Date = new Date()): Promise<DemoCodeSent> {
    const open = await this.requests.findOpen(id);
    if (!open || open.codesSent >= CODES_PER_REQUEST) {
      throw errors.conflict(DEMO_REQUEST_ERRORS.startAgain);
    }
    await this.limits.allow([open.phone, open.email]);
    const route = await this.routeTo(open, id);
    // Before the code is renewed: the one they have goes on working.
    if (route.by.length === 0) throw errors.unavailable(DEMO_REQUEST_ERRORS.unavailable);
    const code = generateOneTimeCode();
    if (!(await this.requests.renewCode(open, this.hash(id, code), now))) {
      throw errors.conflict(DEMO_REQUEST_ERRORS.startAgain);
    }
    return this.send(id, code, route);
  }

  /** Every refusal of a code reads the same: wrong, replaced, expired, out of tries, or for no request at all. */
  async verify(id: string, code: string, now: Date = new Date()): Promise<DemoOpened> {
    const refused = errors.unauthenticated(DEMO_REQUEST_ERRORS.invalidCode);
    const open = await this.requests.findOpen(id);
    if (!open || !(await this.requests.takeTry(id, now))) throw refused;
    if (!oneTimeCodeMatches(id, code, open.codeHmac, this.keys.demoRequestCode)) throw refused;
    const opened = await this.open(open, now);
    if (!opened) throw refused;
    if (opened.isSettled) await this.sessions.revokeAllForUser(opened.userId, DEMO_SETTLED);
    await this.tell(opened);
    if (opened.outcome !== "open") return { outcome: opened.outcome };
    const entry = await this.tokens.issueSignInToken(opened.userId, "demo_entry");
    return { outcome: "open", entry };
  }

  /**
   * Where a code goes now, of the addresses given: the mobile while something reaches it and the day's number isn't used
   * up, and the email. What comes back right proves an address of `to` alone. An email AMPM stopped writing to is answered
   * as any other, which would else tell that AMPM knows it; Sales hears of whoever doesn't get in.
   */
  private async routeTo({ phone, email }: DemoAddresses, id?: string): Promise<CodeRoute> {
    const about = id ? { entityType: "demo_request" as const, id } : undefined;
    const ways = await this.messages.waysTo({ phone, email }, about);
    const byMobile = ways.find((way) => way !== "email");
    const mobile = phone && byMobile && (await this.limits.allowMobile()) ? phone : null;
    const isEmailReached = ways.includes("email") || mobile === null;
    return {
      to: { phone: mobile, email: isEmailReached ? email : null },
      by: [...(mobile && byMobile ? [byMobile] : []), ...(email ? (["email"] as const) : [])],
    };
  }

  /** The lead and its request, together; a corrected form changes the lead it made the first time. */
  private async save(
    { id, code, sentTo }: { id: string; code: string; sentTo: DemoAddresses },
    request: DemoRequest,
    now: Date,
  ): Promise<void> {
    const { replaces } = request;
    const since = new Date(now.getTime() - CORRECTABLE_MS);
    const earlier = replaces ? await this.requests.findCorrectable(replaces, since) : null;
    const email = request.email ?? null;
    const phone = request.phone ?? null;
    const duplicateOf = await this.leads.findDuplicateId({ email, phone }, earlier?.leadId);
    const source = await this.sources.resolve(request.source);
    const lead = buildEnquiryLead({ ...request, requestedDemo: true }, source, duplicateOf);
    await this.prisma.$transaction(async (tx) => {
      const isCorrection =
        replaces !== undefined &&
        earlier !== null &&
        (await this.requests.replace(replaces, now, tx)) &&
        (await this.leads.rewrite(earlier.leadId, lead, tx));
      const leadId = isCorrection ? earlier.leadId : await this.leads.create(lead, tx);
      const salesToldAt = isCorrection ? earlier.salesToldAt : null;
      const codeHmac = this.hash(id, code);
      await this.requests.create({ id, leadId, ...sentTo, codeHmac, salesToldAt }, now, tx);
    });
  }

  private async send(id: string, code: string, { to, by }: CodeRoute): Promise<DemoCodeSent> {
    await this.messages.send(code, to, { entityType: "demo_request", id }).catch(() => {
      throw errors.unavailable(DEMO_REQUEST_ERRORS.unavailable);
    });
    return {
      requestId: id,
      expiresInSeconds: ONE_TIME_CODE_TTL_MS / 1000,
      resendAfterSeconds: DEMO_CODE_LIMITS.pauseMs / 1000,
      by,
      // For development and the tests alone. Shown in production it would open the demo without proving anything.
      ...(this.env.CLIENT_OTP_SCREEN_ECHO && this.env.NODE_ENV !== "production"
        ? { screenCode: code }
        : {}),
    };
  }

  /** Null when the code was spent, or the lead closed, while this one was on its way. */
  private async open(request: OpenDemoRequest, now: Date): Promise<Opening | null> {
    const { phone, email, leadId } = request;
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.requests.confirm(request, now, tx))) return null;
      const lead = await this.leads.findById(leadId, tx);
      if (!lead || isTerminalLead(lead.status)) return null;
      const opened = await this.opening.open(lead, { phone, email }, now, tx);
      await this.opening.absorb(await this.requests.endSame(request, now, tx), opened, tx);
      return opened;
    });
  }

  /** After the demo is open: nothing here can close it again. */
  private async tell(opened: Opening): Promise<void> {
    const lead = await this.leads.findById(opened.leadId);
    if (!lead) return;
    const notice = opened.outcome === "open" ? "crm.demo_opened" : "crm.demo_requested";
    await this.sales.tell(lead.id, notice, lead.ownerUserId);
    await this.emails.welcome({ id: lead.id, name: lead.name, email: opened.welcomeTo });
    this.logger.info("crm.demo_request.confirmed", { leadId: lead.id, outcome: opened.outcome });
  }

  private hash(id: string, code: string): string {
    return hashOneTimeCode(id, code, this.keys.demoRequestCode);
  }
}
