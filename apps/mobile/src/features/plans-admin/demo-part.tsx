import { useHotelDemoSet } from "@ampm/api-client";
import type { HotelDemoSetView } from "@ampm/core";
import { Button, Row, Section, SectionError, Skeleton, Stack } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { usePageLink } from "@/navigation/use-page-link";

import { demoLimitsText } from "./plan-admin.format";

const TITLE = "The demo";

/** Each place with the hotel that stands for it, and how many there may be. */
function demoFacts({ hotels, limits }: HotelDemoSetView): readonly FactRow[] {
  const shown: readonly FactRow[] =
    hotels.length === 0
      ? [{ key: "shows", label: "Shows", value: "Nothing yet. No hotel is in it." }]
      : hotels.map(({ hotelId, name, destinationName }) => ({
          key: hotelId,
          label: destinationName,
          value: name,
        }));
  return [...shown, { key: "limits", label: "Room for", value: demoLimitsText(limits) }];
}

/**
 * What someone sees in a demo before they pay (APlansAdm): the hotels chosen for it and how many it may hold. They are
 * changed on the Hotels page; the numbers are in Rules.
 *
 *   <DemoPart />
 */
export function DemoPart() {
  const link = usePageLink();
  const demo = useHotelDemoSet();
  if (demo.isError) {
    return <SectionError title={TITLE} error={demo.error} onRetry={() => void demo.refetch()} />;
  }
  return (
    <Section title={TITLE} testID="plans-demo">
      {demo.data ? (
        <Stack gap={4}>
          <FactRows items={demoFacts(demo.data)} />
          <Row>
            <Button variant="link" size="sm" {...link("/hotels-admin")} testID="plans-demo-change">
              Change the demo
            </Button>
          </Row>
        </Stack>
      ) : (
        <Skeleton className="h-36 w-full rounded-md" testID="plans-demo-loading" />
      )}
    </Section>
  );
}
