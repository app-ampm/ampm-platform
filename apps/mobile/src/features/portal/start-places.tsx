import { Pressable } from "react-native";

import { useDestinations, usePortalPlan } from "@ampm/api-client";
import {
  Grid,
  Link,
  Row,
  Stack,
  Text,
  cn,
  focusRingStyles,
  useLayoutAt,
  pagePress,
} from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { PlaceCard } from "../hotels/place-card";
import { daysLeftLabel, untilLabel } from "./plan-status.format";

/** One row at a desk, two on a phone; the places page has the rest. */
const SHOWN = { desk: 5, phone: 4 } as const;

/** "29 days left, until 5 Dec", opening the plan page: a phone says it over its bar instead. */
function PlanLeft() {
  const link = usePageLink();
  const term = usePortalPlan().data?.current;
  const now = new Date();
  const left = term ? daysLeftLabel(term, now) : null;
  return (
    <Pressable
      accessibilityHint="Opens your plan and payments"
      {...pagePress(link("/portal/plan"))}
      className={cn(
        "min-h-touch justify-center rounded active:opacity-70 web:hover:opacity-80",
        focusRingStyles,
      )}
      testID="manage-plan-link"
    >
      <Text weight="semibold" tone="muted" className="web:hover:underline">
        {term && left ? `${left}, ${untilLabel(term, now)}` : "Your plan"}
      </Text>
    </Pressable>
  );
}

/** "Or start with a place": the places AMPM has hotels in, each opening its own page (CP-02). */
export function StartPlaces() {
  const link = usePageLink();
  const isDesk = useLayoutAt("md");
  const places = useDestinations().data?.items ?? [];
  if (places.length === 0) return isDesk ? <PlanLeft /> : null;
  return (
    <Stack gap={4} testID="start-places">
      <Row justify="between" align="center" gap={3}>
        <Text variant="heading" className="shrink md:text-3xl">
          Or start with a place
        </Text>
        {isDesk ? <PlanLeft /> : null}
      </Row>
      <Grid columns={{ base: 2, md: 3, lg: 5 }} gap={4}>
        {places.slice(0, isDesk ? SHOWN.desk : SHOWN.phone).map((item) => (
          <PlaceCard
            key={item.id}
            item={item}
            {...link({
              pathname: "/hotels/destinations/[id]",
              params: { id: item.id, name: item.name },
            })}
          />
        ))}
      </Grid>
      {isDesk ? null : (
        <Link href="/hotels/destinations" variant="standalone" testID="all-places-link">
          See every place
        </Link>
      )}
    </Stack>
  );
}
