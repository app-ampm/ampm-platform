import { useWeddingTravel } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Skeleton, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PanelMore } from "@/components/panel-more";
import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import {
  arrivalsHref,
  arrivingSummary,
  homeWords,
  lineOf,
} from "@/features/arrivals/arrivals.format";
import type { Arriving } from "@/features/arrivals/arriving";
import { PartError } from "@/features/day-phone/part-error";
import { newsOf, timeWords } from "@/features/travel/travel.format";

import { dueArrivals, moreDue } from "./console.format";

/** How many it names; the arrivals page has them all. */
const SHOWN = 5;
const TITLE = "Arriving in the next hour";

export interface ConsolePartProps {
  readonly wedding: WeddingProjectStaffView;
  readonly now: Date;
  /** How often it is read again while a function goes on. */
  readonly refetchInterval: number | undefined;
}

interface ArrivingRowProps {
  readonly arriving: Arriving;
  readonly isFirst: boolean;
}

function ArrivingRow({ arriving, isFirst }: ArrivingRowProps) {
  const [news] = newsOf([arriving.journey]);
  return (
    <PhoneRow
      title={homeWords(arriving)}
      detail={lineOf(arriving)}
      trailing={
        <>
          {news ? <StatusChip label={news.label} tone={news.tone} /> : null}
          <Text weight="extrabold" className="tabular-nums">
            {timeWords(arriving.at)}
          </Text>
        </>
      }
      label={arrivingSummary(arriving)}
      isFirst={isFirst}
      testID={`due-${arriving.journey.id}`}
    />
  );
}

/**
 * Who comes within the hour, and who should have come (TW-76, D-421). Nothing once nobody is left to come today.
 *
 *   <ArrivingPanel wedding={wedding} now={now} refetchInterval={20_000} />
 */
export function ArrivingPanel({ wedding, now, refetchInterval }: ConsolePartProps) {
  const { data, error, refetch } = useWeddingTravel(wedding.id, { refetchInterval });
  if (!data) {
    if (!error) return <Skeleton className="h-40 w-full rounded-3xl" />;
    return <PartError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  const { soon, isAnyLeft } = dueArrivals(data.journeys, now);
  if (soon.length === 0 && !isAnyLeft) return null;
  const more = moreDue(soon.length - SHOWN);
  return (
    <Panel
      title={TITLE}
      trailing={
        <PanelMore
          label="All arrivals"
          href={arrivalsHref(wedding.id)}
          testID="console-all-arrivals"
        />
      }
      testID="console-arriving"
    >
      {soon.length === 0 ? <Text tone="muted">Nobody is due in the next hour.</Text> : null}
      <RowList>
        {soon.slice(0, SHOWN).map((arriving, index) => (
          <ArrivingRow key={arriving.journey.id} arriving={arriving} isFirst={index === 0} />
        ))}
      </RowList>
      {more ? <Text tone="muted">{more}</Text> : null}
    </Panel>
  );
}
