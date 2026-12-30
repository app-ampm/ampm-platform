import type { GuestRecord } from "../../common/guest-record.js";
import { SentMessagesRecord } from "../admin/notification/sent-messages.record.js";
import { PhoneChangesRecord } from "../day-phone/phone-changes.record.js";
import { GuestCallsRecord } from "../guests/calls/guest-calls.record.js";
import { GuestListRecord } from "../guests/guest-list.record.js";
import { GuestLinksRecord } from "../guests/links/guest-links.record.js";
import { GuestMessagesRecord } from "../guests/messages/guest-messages.record.js";
import { IdentityRecord } from "../identity-documents/identity.record.js";
import { IncidentsRecord } from "../incidents/incidents.record.js";
import { LostPropertyRecord } from "../lost-property/lost-property.record.js";
import { RoomingRecord } from "../rooms/board/rooming.record.js";
import { TravelRecord } from "../travel/travel.record.js";

export const GUEST_RECORDS = Symbol("GUEST_RECORDS");

/**
 * Every place AMPM holds something of a guest, in the order a file tells it and an erasure goes through it. The identity
 * documents are the last: their files go from the disk, which no cancelled transaction brings back.
 */
export const EVERY_RECORD = [
  GuestListRecord,
  GuestLinksRecord,
  GuestMessagesRecord,
  SentMessagesRecord,
  GuestCallsRecord,
  RoomingRecord,
  TravelRecord,
  LostPropertyRecord,
  IncidentsRecord,
  PhoneChangesRecord,
  IdentityRecord,
] as const;

export const guestRecordsProvider = {
  provide: GUEST_RECORDS,
  inject: [...EVERY_RECORD],
  useFactory: (...records: GuestRecord[]): readonly GuestRecord[] => records,
};
