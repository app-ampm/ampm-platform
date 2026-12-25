import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  RSVP_ERRORS,
  RSVP_FIND_ACTION,
  RSVP_NEW_LINK_ACTION,
  rsvpSessionError,
  type GuestLinkSide,
  type RsvpFindAnswer,
  type RsvpFindRequest,
  type RsvpFound,
  type RsvpLinkState,
  type RsvpNotUsRequest,
  type RsvpOpenAnswer,
} from "@ampm/core";

import {
  BOT_CHECK_ADAPTER,
  type BotCheckAdapter,
} from "../../../common/bot-check/bot-check.adapter.js";
import { requestContext } from "../../../common/request-context.js";
import { ENV, type Env } from "../../../env.js";
import { GuestHelpClaims, type NewClaim } from "../help/guest-help-claims.service.js";
import { RsvpLimits } from "./rsvp-limits.js";
import { rsvpContactOf, rsvpLinkState, rsvpWeddingOf, type OpenedLink } from "./rsvp-link-state.js";
import { comparable, isNamed } from "./rsvp-names.js";
import { RsvpSessions, type GuestAtWork } from "./rsvp-sessions.service.js";
import { RsvpRepository } from "./rsvp.repository.js";

/** Who somebody says they are. */
interface Claim {
  readonly name: string;
  readonly phone: string;
}

const HELD = { result: "held" } as const;

/** A link that does not open says nothing of whose it was. */
const SHUT = { scope: null, side: null, language: null, wedding: null } as const;

/** The side a link is kept to; null for the whole wedding's. */
const sideOf = ({ side }: OpenedLink): GuestLinkSide | null =>
  side === "bride" || side === "groom" ? side : null;

/**
 * A guest's way from a link to their household (GR-01, GR-02, GR-08; AC-10.5, AC-10.11, AC-10.12, D-364). A
 * household's own link leads there by itself. On a side's, or the whole wedding's, they say who they are: the name and
 * the number of one household open it, and whatever else they say gets one and the same answer, that the invitation
 * will be confirmed, so nobody learns from this page who is invited.
 */
@Injectable()
export class Rsvp {
  constructor(
    private readonly rsvp: RsvpRepository,
    private readonly sessions: RsvpSessions,
    private readonly claims: GuestHelpClaims,
    private readonly limits: RsvpLimits,
    @Inject(BOT_CHECK_ADAPTER) private readonly botCheck: BotCheckAdapter,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** What a link opens to. One that does not open says whom to ring, and not whose wedding it was. */
  async open(token: string): Promise<RsvpOpenAnswer> {
    const link = await this.rsvp.byToken(token);
    const state = rsvpLinkState(link, new Date());
    if (link === null || state === "unknown") return { ...SHUT, state: "unknown", contact: null };
    const contact = rsvpContactOf(link);
    if (state !== "open") return { ...SHUT, state, contact };
    await this.rsvp.opened(link.id);
    return {
      state,
      scope: link.linkScope,
      side: sideOf(link),
      language: link.household?.language ?? null,
      wedding: rsvpWeddingOf(link),
      contact,
    };
  }

  /** A household's own link: the session waits for them to say that it is theirs. */
  async start(token: string): Promise<RsvpFound> {
    const link = await this.linkIn(token, ["open"]);
    if (link.familyGroupId === null) throw errors.conflict(RSVP_ERRORS.otherKind);
    return this.sessions.open(link, link.familyGroupId);
  }

  /** Who somebody is, on a link that many hold. */
  async find({ token, botToken, ...claim }: RsvpFindRequest): Promise<RsvpFindAnswer> {
    const link = await this.linkIn(token, ["open"]);
    if (link.linkScope === "household") throw errors.conflict(RSVP_ERRORS.otherKind);
    await this.admit(link, claim, botToken, RSVP_FIND_ACTION);
    const householdId = await this.householdOf(link, claim);
    if (householdId !== null) return this.sessions.open(link, householdId);
    return this.hold(link, "match", claim);
  }

  /** Somebody whose link no longer opens asks the team for another (GR-08). */
  async newLink({ token, botToken, ...claim }: RsvpFindRequest): Promise<RsvpFindAnswer> {
    const link = await this.linkIn(token, ["expired", "stopped"]);
    await this.admit(link, claim, botToken, RSVP_NEW_LINK_ACTION);
    return this.hold(link, "new_link", claim);
  }

  /** "That's not us": the session ends, and the team finds out who they are. One session asks once. */
  async notUs(
    guest: GuestAtWork,
    { botToken, ...claim }: RsvpNotUsRequest,
  ): Promise<RsvpFindAnswer> {
    await this.admit(guest.link, claim, botToken, RSVP_FIND_ACTION);
    if (!(await this.sessions.end(guest))) throw rsvpSessionError("session_ended");
    return this.claimed(guest.link, "match", claim);
  }

  /** The link, when it stands as it must; otherwise the page opens it again and shows where it stands. */
  private async linkIn(token: string, states: readonly RsvpLinkState[]): Promise<OpenedLink> {
    const link = await this.rsvp.byToken(token);
    if (link === null || !states.includes(rsvpLinkState(link, new Date()))) {
      throw errors.conflict(RSVP_ERRORS.otherKind);
    }
    return link;
  }

  /** Lets a person through, and not a program that tries one name after another. */
  private async admit(
    link: OpenedLink,
    { phone }: Claim,
    botToken: string | undefined,
    expectedAction: string,
  ): Promise<void> {
    const ip = callerIp();
    const isPerson = await this.botCheck.verify(botToken, {
      remoteIp: ip ?? undefined,
      expectedHostnames: [new URL(this.env.PUBLIC_SITE_URL).hostname],
      expectedAction,
    });
    if (!isPerson) {
      const message = RSVP_ERRORS.botCheck;
      throw errors.validation([{ path: "botToken", message }], message);
    }
    await this.limits.allowFind({ ip, linkId: link.id, phone });
  }

  /**
   * Whose name and number these are: by the team's own word first, the latest it gave, and else by the list, where
   * exactly one household may have both. Null for anybody else.
   */
  private async householdOf(link: OpenedLink, { name, phone }: Claim): Promise<string | null> {
    const side = sideOf(link);
    const told = await this.rsvp.confirmed(link, side, phone);
    const same = told.find(({ claimedName }) => comparable(claimedName) === comparable(name));
    if (same) return same.householdId;
    const listed = await this.rsvp.withPhone(link.projectId, side, phone);
    const [named, ...others] = listed.filter((household) => isNamed(household, name));
    return named && others.length === 0 ? named.id : null;
  }

  private hold(link: OpenedLink, kind: NewClaim["kind"], claim: Claim): Promise<RsvpFindAnswer> {
    requestContext.setGuestActor({ linkId: link.id });
    return this.claimed(link, kind, claim);
  }

  private async claimed(
    { id: linkId, projectId }: OpenedLink,
    kind: NewClaim["kind"],
    claim: Claim,
  ): Promise<RsvpFindAnswer> {
    await this.claims.keep({ projectId, linkId, kind, ...claim });
    return HELD;
  }
}

/** The caller's address as the request context took it: counted here, and kept by the history alone. */
const callerIp = (): string | null => requestContext.get()?.ip ?? null;
