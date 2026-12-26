import { z } from "zod";

import type { GuestHousehold } from "./guests-api";
import { staffCall } from "./local-api";

const settings = z.object({ data: z.record(z.string(), z.unknown()) });

/**
 * Has a household's wedding ask its guests how they travel, whether they need a room (GR-05, D-387) and for an ID for
 * the hotel (AC-10.9, D-393), or for none of it, and gives back how to put its settings as they were: they are the whole
 * wedding's.
 */
export async function askForStay(
  { wedding }: GuestHousehold,
  isAsked: boolean,
): Promise<() => Promise<void>> {
  const path = `/projects-admin/weddings/${wedding.id}/guest-settings`;
  const write = async (body: Record<string, unknown>) => {
    await staffCall(path, settings, { method: "PUT", body });
  };
  // Whether AMPM can keep identity documents is read with the rest, and never written (D-392).
  const { canAskIdentity: _readOnly, ...before } = (await staffCall(path, settings)).data;
  await write({
    ...before,
    asksTravel: isAsked,
    asksRooms: isAsked,
    asksIdentity: isAsked,
  });
  return () => write(before);
}
