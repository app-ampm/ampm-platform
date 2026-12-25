import { Injectable } from "@nestjs/common";

/** The time by which guests are written to or left alone (`message-hours.ts` in core); a test sets another. */
@Injectable()
export class GuestMessageClock {
  now(): Date {
    return new Date();
  }
}
