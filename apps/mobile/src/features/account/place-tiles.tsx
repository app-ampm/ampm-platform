import type { MeResponse } from "@ampm/core";
import { Badge, Card, Grid, Icon, Row, Stack, Text, uiCopy } from "@ampm/ui";

import { ADMIN_CONSOLE } from "@/navigation/staff-area-list";
import { hasAdminConsole } from "@/navigation/staff-areas";
import type { StaffPlace } from "@/navigation/staff-place-list";
import { phonePlacesFor, placeHref } from "@/navigation/staff-places";
import { useAreaNavigation } from "@/navigation/use-area-navigation";
import { useTeamWaiting } from "@/navigation/use-team-waiting";

/** How many of its pages a tile names. */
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

interface PlaceTileProps {
  readonly place: StaffPlace;
  readonly waiting: number;
}

function PlaceTile({ place, waiting }: PlaceTileProps) {
  const { link } = useAreaNavigation();
  const { key, label, icon } = place;
  const inside = insideOf(place);
  const spoken = [label, inside, waiting > 0 ? uiCopy.navRail.badge(waiting) : undefined];
  return (
    <Card
      padding="none"
      className="min-h-32 flex-1 gap-3 rounded-xl p-4"
      {...link(key === "settings" ? ADMIN_CONSOLE : placeHref(place))}
      accessibilityLabel={spoken.filter(Boolean).join(", ")}
      testID={`menu-${key}`}
    >
      <Row justify="between" align="start">
        <Icon name={icon} size="lg" />
        <Badge count={waiting} size="md" />
      </Row>
      <Stack gap={1}>
        <Text weight="extrabold" className="text-lg">
          {label}
        </Text>
        {inside ? (
          <Text variant="bodySmall" tone="muted">
            {inside}
          </Text>
        ) : null}
      </Stack>
    </Card>
  );
}

/**
 * The places a phone's tabs have no room for, at the top of the team's Menu, each with what waits there; Settings
 * for whoever runs the platform, whose pages it lists.
 *
 *   <PlaceTiles me={me} />
 */
export function PlaceTiles({ me }: { readonly me: MeResponse }) {
  const waiting = useTeamWaiting(me);
  const places = phonePlacesFor(me).inMenu.filter(
    ({ key }) => key !== "settings" || hasAdminConsole(me),
  );
  if (places.length === 0) return null;
  return (
    <Grid columns={{ base: 2 }} gap={2.5} testID="menu-places">
      {places.map((place) => (
        <PlaceTile
          key={place.key}
          place={place}
          waiting={place.key === "settings" ? 0 : (waiting.in(place).badge ?? 0)}
        />
      ))}
    </Grid>
  );
}
