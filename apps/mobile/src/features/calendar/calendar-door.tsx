import { Icon, ListItem } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { CALENDAR_HREF } from "./calendar.format";
import { useCalendarPermissions } from "./use-calendar-permissions";

/**
 * The way from the team's home to its calendar on a phone, which has no menu of an area's pages; nothing where the
 * menu has it.
 *
 *   <CalendarDoor />
 */
export function CalendarDoor() {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  const { canOpen } = useCalendarPermissions();
  if (isWide || !canOpen) return null;
  return (
    <ListItem
      tone="night"
      title="Calendar"
      subtitle="Functions, hotel visits and what is due, day by day"
      leading={<Icon name="calendar-days" />}
      showChevron
      {...link(CALENDAR_HREF)}
      testID="home-calendar"
    />
  );
}
