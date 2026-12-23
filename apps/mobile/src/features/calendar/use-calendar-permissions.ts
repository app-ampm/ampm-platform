import { isFeatureOn, staffAccessFor, useMe } from "@ampm/api-client";
import { WEDDINGS_FEATURE } from "@ampm/core";

export interface CalendarPermissions {
  /** Known to be switched off with the weddings, so nobody has one; false until `/me` answers. */
  readonly isOff: boolean;
  /** Whether the person opens weddings, and so their calendar; undefined until `/me` answers. */
  readonly canOpen: boolean | undefined;
}

/**
 * Whether the person has the team's calendar (TW-02): whoever opens a wedding does. Hiding it is a convenience; the
 * server decides.
 *
 *   const { canOpen } = useCalendarPermissions();
 */
export function useCalendarPermissions(): CalendarPermissions {
  const me = useMe().data;
  if (!me) return { isOff: false, canOpen: undefined };
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE);
  const reads = staffAccessFor(me).holds("projects.wedding_projects.read");
  return { isOff: !isOn, canOpen: isOn && reads };
}
