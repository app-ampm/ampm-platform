import type { Journey } from "@ampm/core";
import { Row } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { newsOf } from "./travel.format";

export interface JourneyNewsProps {
  /** Those on one flight, or one household's own. */
  readonly journeys: readonly Journey[];
  readonly className?: string | undefined;
}

/**
 * Beside a flight or a household on the day (D-390): how late it is, and that they are here. Nothing while all is as it was
 * planned.
 *
 *   <JourneyNews journeys={trip.journeys} />
 */
export function JourneyNews({ journeys, className }: JourneyNewsProps) {
  const news = newsOf(journeys);
  if (news.length === 0) return null;
  return (
    <Row gap={3} align="center" wrap className={className}>
      {news.map(({ key, label, tone }) => (
        <StatusMark key={key} label={label} tone={tone} />
      ))}
    </Row>
  );
}
