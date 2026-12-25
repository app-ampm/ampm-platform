import type { HouseholdStay } from "@ampm/core";

/** A household nobody has asked yet. */
export const SAID_NOTHING: HouseholdStay = { needsRoom: "unknown", wishes: null };

/** What a household asked for may say how somebody is, so the log keeps only that there is something. */
export const stayAsRecorded = ({ needsRoom, wishes }: HouseholdStay) => ({
  needsRoom,
  hasWishes: wishes !== null,
});
