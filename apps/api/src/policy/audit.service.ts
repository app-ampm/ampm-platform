import { Injectable } from "@nestjs/common";
import { redact } from "@ampm/core";

import {
  guestActorRef,
  hotelFormActorRef,
  requestContext,
  type RequestContext,
} from "../common/request-context.js";
import { PrismaService } from "../db/prisma.service.js";
import { Prisma, type AuditAction, type ActorType } from "../generated/prisma/client.js";
import type { Principal } from "./principal.types.js";
import { hotelFormAuditImage } from "./hotel-form-audit-image.js";

// The audit actions are the AuditAction enum of schema.prisma (via the generated client), so the TS
// type cannot drift from the database (§9). Re-exported for the services and interceptor that build
// an AuditInput.
export type { AuditAction };

export interface AuditInput {
  readonly action: AuditAction;
  readonly entityType: string;
  readonly entityId: string;
  readonly projectId?: string | undefined;
  readonly before?: unknown;
  readonly after?: unknown;
  /**
   * Mask PII-named keys in the before/after images (default true). Turn it off only for records
   * whose images are schema-validated non-sensitive values — e.g. configuration, whose fields can be
   * legitimately named `email` or `token` — so the masker does not corrupt the audited value.
   */
  readonly maskImages?: boolean;
}

const EVENTS_AT_ONCE = 500;

/** Who an audit event names as its actor. */
interface AuditActor {
  readonly actorUserId: string | null;
  readonly actorType: ActorType;
  /** Set for a hotel-form contributor (D-189 §6) or a guest (D-364) only; left out, so null, for all others. */
  readonly actorRef?: string;
}

/** A user, or the System; a write with no principal at all is stored as `user` with no id. */
function principalActor(principal: Principal | null): AuditActor {
  return {
    actorUserId: principal && principal.type !== "system" ? principal.userId : null,
    actorType: principal?.type === "system" ? "system" : "user",
  };
}

/**
 * The outsider acting in this context, or null when a principal or no one does: a hotel-form contributor (D-180), by
 * their request and person or challenge, or a guest (D-364), by their link and session. Two actors at once is a
 * fault, never a choice: an event names one, so neither silently replaces the other.
 */
function outsiderOf(context: RequestContext | undefined): AuditActor | null {
  const refs = [
    context?.hotelFormActor && hotelFormActorRef(context.hotelFormActor),
    context?.guestActor && guestActorRef(context.guestActor),
  ].filter((ref) => ref !== undefined);
  const [actorRef] = refs;
  if (actorRef === undefined) return null;
  if (refs.length > 1 || (context?.principal ?? null) !== null) {
    throw new Error(
      "An audit event has one actor: a principal, a hotel-form contributor or a guest, never two",
    );
  }
  return { actorUserId: null, actorType: "guest_token", actorRef };
}

/**
 * Step 8: an append-only record of the actions the matrix says must be audited (§9), with actor,
 * request id, address and masked before/after images. Never written to the application log. When an
 * outsider acts (the request context's hotel-form actor, D-189 §6, or its guest, D-364), the event is theirs:
 * `guest_token`, with its `actor_ref`, and its images are allow-listed (hotelFormAuditImage), whatever
 * `maskImages` says. A context holding two actors records nothing and throws.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** `client` lets a caller record inside its own transaction, so a mutation and its audit commit together. */
  async record(input: AuditInput, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.auditEvent.create({ data: this.rowsOfNow()(input) });
  }

  /** Many events of one change, a few hundred to a statement: two thousand guests are not two thousand round trips. */
  async recordAll(inputs: readonly AuditInput[], client: Prisma.TransactionClient): Promise<void> {
    const row = this.rowsOfNow();
    for (let at = 0; at < inputs.length; at += EVENTS_AT_ONCE) {
      const data = inputs.slice(at, at + EVENTS_AT_ONCE).map(row);
      await client.auditEvent.createMany({ data });
    }
  }

  /** How an event is written by whoever acts in this context. */
  private rowsOfNow() {
    const context = requestContext.get();
    const outsider = outsiderOf(context);
    const actor = outsider ?? principalActor(context?.principal ?? null);
    const imageOf = (value: unknown, { maskImages = true }: AuditInput) =>
      outsider ? jsonImage(hotelFormAuditImage(value), false) : jsonImage(value, maskImages);
    return (input: AuditInput): Prisma.AuditEventCreateManyInput => ({
      ...actor,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      projectId: input.projectId ?? null,
      beforeJson: imageOf(input.before, input),
      afterJson: imageOf(input.after, input),
      ipAddress: context?.ip ?? null,
      requestId: context?.requestId ?? null,
    });
  }
}

/** A before/after image for a Json? column: omitted when absent, JSON null when explicitly null. */
function jsonImage(
  value: unknown,
  mask: boolean,
): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return JSON.parse(JSON.stringify(mask ? redact(value) : value)) as Prisma.InputJsonValue;
}
