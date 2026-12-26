import type { Journey } from "@ampm/core";
import { Row, StatusChip } from "@ampm/ui";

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
    <Row gap={2} align="center" wrap className={className}>
      {news.map(({ key, label, tone }) => (
        <StatusChip
          key={key}
          label={label}
          tone={tone}
          size="sm"
          icon={key === "here" ? "check" : "clock"}
          className="self-center"
        />
      ))}
    </Row>
  );
}
