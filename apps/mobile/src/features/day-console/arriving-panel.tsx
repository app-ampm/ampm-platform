import { useWeddingTravel } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Section, Skeleton, Text } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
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
import { MoreLink } from "./more-link";

/** How many it names; the arrivals page has them all. */
const SHOWN = 5;
const TITLE = "Arriving in the next hour";

export interface ConsolePartProps {
  readonly wedding: WeddingProjectStaffView;
  readonly now: Date;
  /** How often it is read again while a function goes on. */
  readonly refetchInterval: number | undefined;
}

function ArrivingRow({ arriving }: { readonly arriving: Arriving }) {
  const [news] = newsOf([arriving.journey]);
  return (
    <PhoneRow
      leading={
        <Text weight="semibold" tone="primary" className="w-12 text-md tabular-nums">
          {timeWords(arriving.at)}
        </Text>
      }
      title={homeWords(arriving)}
      detail={lineOf(arriving)}
      trailing={news ? <StatusMark label={news.label} tone={news.tone} /> : null}
      label={arrivingSummary(arriving)}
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
    if (!error) return <Skeleton className="h-40 w-full rounded-md" />;
    return <PartError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  const { soon, isAnyLeft } = dueArrivals(data.journeys, now);
  if (soon.length === 0 && !isAnyLeft) return null;
  const more = moreDue(soon.length - SHOWN);
  return (
    <Section
      title={TITLE}
      trailing={
        <MoreLink
          label="All arrivals"
          href={arrivalsHref(wedding.id)}
          testID="console-all-arrivals"
        />
      }
      testID="console-arriving"
    >
      {soon.length === 0 ? (
        <Text>Nobody is due in the next hour.</Text>
      ) : (
        <RowList>
          {soon.slice(0, SHOWN).map((arriving) => (
            <ArrivingRow key={arriving.journey.id} arriving={arriving} />
          ))}
        </RowList>
      )}
      {more ? <Text className="text-sm">{more}</Text> : null}
    </Section>
  );
}
