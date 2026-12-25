import {
  createParamDecorator,
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";

import { RsvpSessions, type GuestAtWork } from "./rsvp-sessions.service.js";

interface GuestRequest extends Request {
  guestAtWork?: GuestAtWork;
}

async function admit(
  sessions: RsvpSessions,
  context: ExecutionContext,
  needsYes: boolean,
): Promise<true> {
  const request = context.switchToHttp().getRequest<GuestRequest>();
  request.guestAtWork = await sessions.authenticate(request.header("authorization"), { needsYes });
  return true;
}

/** A guest whose household was found, whether or not they have said yet that it is theirs. */
@Injectable()
export class RsvpSessionGuard implements CanActivate {
  constructor(private readonly sessions: RsvpSessions) {}

  canActivate(context: ExecutionContext): Promise<boolean> {
    return admit(this.sessions, context, false);
  }
}

/**
 * A guest who said that the household is theirs: every route that reads or writes anything of it.
 *
 * @example
 * \@Get("household") \@UseGuards(ConfirmedGuestGuard)
 * household(\@CurrentGuest() guest: GuestAtWork) {}
 */
@Injectable()
export class ConfirmedGuestGuard implements CanActivate {
  constructor(private readonly sessions: RsvpSessions) {}

  canActivate(context: ExecutionContext): Promise<boolean> {
    return admit(this.sessions, context, true);
  }
}

/** The guest a session route serves. */
export const CurrentGuest = createParamDecorator(
  (_data: unknown, context: ExecutionContext): GuestAtWork => {
    const guest = context.switchToHttp().getRequest<GuestRequest>().guestAtWork;
    if (!guest) throw new Error("CurrentGuest used on a route without a guest's session guard");
    return guest;
  },
);
