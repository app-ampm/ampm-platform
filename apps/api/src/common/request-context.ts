import { AsyncLocalStorage } from "node:async_hooks";

import type { Scope, Subject } from "@ampm/policy";
import { z } from "zod";

import type { Principal } from "../policy/principal.types.js";

/** What PermissionGuard allowed (step 4): the key and the scope its grant reaches, for step 5. */
export interface Access {
  readonly key: string;
  readonly scope: Scope;
  /** Set when the grant reaches only records about this subject: the service must narrow to them. */
  readonly subject?: Subject;
}

/**
 * A hotel-form contributor acting through the form (D-189 §5 and §6), on a request no AMPM user signed:
 * their request and, once they entered a correct code, their person (`hotel_info_request_people`); before
 * that, the code challenge they claimed with (`hotel_info_request_challenges`). Ids only.
 */
export type HotelFormActor =
  | { readonly requestId: string; readonly personId: string }
  | { readonly requestId: string; readonly challengeId: string };

/**
 * A guest acting from a wedding's link (D-364), whom no AMPM user stands for: the link they opened and, once their
 * household was found, their session. Ids only.
 */
export interface GuestLinkActor {
  readonly linkId: string;
  readonly sessionId?: string | undefined;
}

/** What every log line, audit event and error response can reach without being passed around. */
export interface RequestContext {
  readonly requestId: string;
  readonly ip: string | null;
  principal: Principal | null;
  access: Access | null;
  /** The app's device id from `x-ampm-device`, when well formed (D-232); never an identity on its own. */
  readonly deviceId?: string;
  /** Set for an app that says its contract (D-462): it leaves out a field it doesn't know, where one from before fails. */
  readonly takesNewFields?: boolean;
  /** The User-Agent, cut to 512 characters: the new-device notice names the device from it. */
  readonly userAgent?: string;
  /** A device id a sign-in made because the request carried none; the sign-in answer hands it back. */
  issuedDeviceId?: string;
  /** The mark of the browser this request comes from, once it sent its key back (D-473): a sign-in is tied to it. */
  readonly browserMark?: string;
  /** The `jti` of the access token AuthGuard verified: the session that sign-out ends (D-142). */
  tokenId?: string;
  /**
   * Who acts on a hotel form request: set by the form's session guard and code routes through
   * `requestContext.setHotelFormActor`, never by a header. AuditService then records guest_token.
   */
  hotelFormActor?: HotelFormActor;
  /** The guest acting on `/rsvp`, set by its services and session guard alone (`requestContext.setGuestActor`). */
  guestActor?: GuestLinkActor;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const recordId = z.string().regex(UUID);

/** The shapes a hotel-form actor may take, checked at run time: no key but these, every value an id. */
const hotelFormActorShape = z.union([
  z.strictObject({ requestId: recordId, personId: recordId }),
  z.strictObject({ requestId: recordId, challengeId: recordId }),
]);

/**
 * A copy of the actor once it is checked to be a request id and exactly one of a person id and a challenge
 * id, so what someone typed can never become an actor_ref, whatever the caller's types claimed.
 */
function checkedActor(actor: HotelFormActor): HotelFormActor {
  const checked = hotelFormActorShape.safeParse(actor);
  if (!checked.success) {
    throw new Error(
      "A hotel-form actor is a request id and exactly one of a person id and a challenge id",
    );
  }
  return checked.data;
}

/**
 * The audit's `actor_ref` of a hotel-form actor (D-189 §1): `hir:<requestId>/person:<personId>`, or
 * `hir:<requestId>/challenge:<challengeId>` before a person exists.
 *
 * @example
 * hotelFormActorRef({ requestId, personId }); // "hir:0196…/person:0196…"
 */
export function hotelFormActorRef(actor: HotelFormActor): string {
  return "personId" in actor
    ? `hir:${actor.requestId}/person:${actor.personId}`
    : `hir:${actor.requestId}/challenge:${actor.challengeId}`;
}

const guestActorShape = z.strictObject({ linkId: recordId, sessionId: recordId.optional() });

/**
 * The audit's `actor_ref` of a guest (D-364): `rsvp:<linkId>/session:<sessionId>`, or `rsvp:<linkId>` before their
 * household is found.
 *
 * @example
 * guestActorRef({ linkId, sessionId }); // "rsvp:0196…/session:0196…"
 */
export function guestActorRef({ linkId, sessionId }: GuestLinkActor): string {
  return sessionId === undefined ? `rsvp:${linkId}` : `rsvp:${linkId}/session:${sessionId}`;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run<T>(context: RequestContext, fn: () => T): T {
    return storage.run(context, fn);
  },
  get(): RequestContext | undefined {
    return storage.getStore();
  },
  requestId(): string | undefined {
    return storage.getStore()?.requestId;
  },
  principal(): Principal | null {
    return storage.getStore()?.principal ?? null;
  },
  access(): Access | null {
    return storage.getStore()?.access ?? null;
  },
  /** The hotel-form actor of this request, or null when no one acts through the form. */
  hotelFormActor(): HotelFormActor | null {
    return storage.getStore()?.hotelFormActor ?? null;
  },
  /**
   * Makes a hotel-form contributor this request's actor (D-189 §6): from then on its audits record
   * `guest_token`, no user and the actor's `actor_ref`. Throws outside a request, where no audit could
   * carry it, and for anything but a request id with exactly one of a person id and a challenge id.
   *
   * @example
   * requestContext.setHotelFormActor({ requestId: request.id, challengeId: challenge.id });
   */
  setHotelFormActor(actor: HotelFormActor): void {
    const store = storage.getStore();
    if (!store) throw new Error("A hotel-form actor can be set only inside a request");
    store.hotelFormActor = checkedActor(actor);
  },
  /** The guest acting in this request, or null when none does. */
  guestActor(): GuestLinkActor | null {
    return storage.getStore()?.guestActor ?? null;
  },
  /**
   * Makes a guest this request's actor (D-364): from then on its audits record `guest_token` and the link and session
   * they came by. Throws outside a request, and for anything but ids.
   *
   * @example
   * requestContext.setGuestActor({ linkId: link.id });
   */
  setGuestActor(actor: GuestLinkActor): void {
    const store = storage.getStore();
    if (!store) throw new Error("A guest can be the actor only inside a request");
    store.guestActor = guestActorShape.parse(actor);
  },
};
