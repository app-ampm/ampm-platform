import type { MeResponse } from "@ampm/core";
import { Icon, ListItem, uiCopy } from "@ampm/ui";

import { ADMIN_CONSOLE } from "@/navigation/staff-area-list";
import { hasAdminConsole } from "@/navigation/staff-areas";
import type { StaffPlace } from "@/navigation/staff-place-list";
import { phonePlacesFor, placeHref } from "@/navigation/staff-places";
import { useAreaNavigation } from "@/navigation/use-area-navigation";

import { RowWaiting } from "./more-links";

/** How many of its pages a row names. */
const NAMED = 2;

/** What is in a place, by its first pages: "Leads, Client accounts and more". Nothing for a place that is one page. */
export function insideOf({ pages }: Pick<StaffPlace, "pages">): string | undefined {
  // The person's own pages are the Menu's other rows, and one that gathers the others says nothing of them.
  const names = pages
    .filter(({ group, gathersOthers }) => group !== "You" && gathersOthers !== true)
    .map(({ label }) => label);
  if (names.length < 2) return undefined;
  if (names.length <= NAMED) return names.join(" and ");
  return `${names.slice(0, NAMED).join(", ")} and more`;
}

/** The places a phone's tabs have no room for; Settings for whoever runs the platform, whose pages it lists. */
export const placesInMenu = (me: MeResponse): readonly StaffPlace[] =>
  phonePlacesFor(me).inMenu.filter(({ key }) => key !== "settings" || hasAdminConsole(me));

export interface PlaceRowProps {
  readonly place: StaffPlace;
  /** How much of it waits for the person. */
  readonly waiting: number;
}

/**
 * One place of the team's menu at the top of a phone's Menu (AmMore): its name, its first pages and what waits there.
 *
 *   <PlaceRow place={place} waiting={2} />
 */
export function PlaceRow({ place, waiting }: PlaceRowProps) {
  const { link } = useAreaNavigation();
  const { key, label, icon } = place;
  const inside = insideOf(place);
  const waits = waiting > 0 ? uiCopy.navRail.badge(waiting) : undefined;
  return (
    <ListItem
      tone="plain"
      title={label}
      subtitle={inside}
      leading={<Icon name={icon} tone="accent" />}
      trailing={waits ? <RowWaiting>{waits}</RowWaiting> : undefined}
      showChevron
      {...link(key === "settings" ? ADMIN_CONSOLE : placeHref(place))}
      accessibilityLabel={[label, inside, waits].filter(Boolean).join(", ")}
      testID={`menu-${key}`}
    />
  );
}
