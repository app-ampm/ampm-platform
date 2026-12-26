import type { KeptForATime } from "../../common/kept-for-a-time.js";
import { LeadsRetention } from "../crm/leads/leads.retention.js";
import { WeddingGuestsRetention } from "../guest-data/wedding-guests.retention.js";
import { IdentityRetention } from "../identity-documents/identity.retention.js";

export const KEPT_FOR_A_TIME = Symbol("KEPT_FOR_A_TIME");

const EVERY_KIND = [IdentityRetention, WeddingGuestsRetention, LeadsRetention] as const;

/** All that AMPM keeps for a time and no longer, each looked after by the module it belongs to. */
export const keptForATimeProvider = {
  provide: KEPT_FOR_A_TIME,
  inject: [...EVERY_KIND],
  useFactory: (...kinds: KeptForATime[]): readonly KeptForATime[] => kinds,
};
