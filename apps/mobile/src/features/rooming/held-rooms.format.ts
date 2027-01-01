import {
  formatAmount,
  formatNearDay,
  fullestNight,
  internalAmount,
  type Money,
  type RoomBlock,
} from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";
import { roomsWords } from "@/features/wedding-rooms/rooms.format";

/* What the locked panel beside the rooms says (ARooming): what the hotels hold, for whoever may read it. Pure. */

/** What is held on the fullest night, as over the wedding's own page of them (`heldStanding`). */
function heldRow(blocks: readonly RoomBlock[]): FactRow {
  const kept = fullestNight(blocks.filter(({ status }) => status !== "requested")).rooms;
  const asked = fullestNight(blocks.filter(({ status }) => status === "requested")).rooms;
  return {
    key: "held",
    label: "Held",
    value: kept === 0 ? "None yet" : roomsWords(kept),
    detail: asked > 0 ? `${asked} more asked for` : undefined,
  };
}

/** The first day by which some go back, and that it has gone by. */
function giveBackRow(blocks: readonly RoomBlock[], now: Date): FactRow[] {
  const [first] = blocks
    .flatMap(({ release }) => (release ? [release] : []))
    .sort((one, other) => one.by.localeCompare(other.by));
  if (!first) return [];
  return [
    {
      key: "give-back",
      label: "Give back by",
      value: formatNearDay(first.by, now, { day: "written" }),
      detail: first.standing === "past" ? "That day has passed" : undefined,
    },
  ];
}

/**
 * The rows of the panel. `rates` is what AMPM pays, by the rooms' id; null for whoever may not read it, whom nothing
 * here tells that there is such a thing.
 *
 * @example
 * heldRows(blocks, null, now); // Held: 47 rooms. Give back by: 12 January.
 */
export function heldRows(
  blocks: readonly RoomBlock[],
  rates: ReadonlyMap<string, Money> | null,
  now: Date,
): readonly FactRow[] {
  const paid = blocks.flatMap(({ id, category }): FactRow[] => {
    const rate = rates?.get(id);
    if (!rate) return [];
    const value = `${formatAmount(internalAmount(rate.minor, rate.currency))} a night`;
    return [{ key: `rate-${id}`, label: "We pay", value, detail: category.name }];
  });
  return [heldRow(blocks), ...giveBackRow(blocks, now), ...paid];
}
