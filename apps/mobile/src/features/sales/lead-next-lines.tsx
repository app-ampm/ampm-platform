import type { LeadView } from "@ampm/core";
import { cn, Text } from "@ampm/ui";

import { leadSignals, type LeadSignal } from "./lead-signals";

export interface LeadNextLinesProps {
  readonly lead: LeadView;
  readonly now: number;
  /** The size of the lines, where the card has them smaller than a row's. */
  readonly className?: string | undefined;
  /** Leaves out the day the lead came in, where the card says how long ago it was. */
  readonly hasAge?: boolean | undefined;
  /** Only what comes after the next step, where that stands larger over these lines. */
  readonly isRest?: boolean | undefined;
}

function Line({
  signal: { text, isAlert },
  isNext,
  className,
}: {
  readonly signal: LeadSignal;
  readonly isNext: boolean;
  readonly className: string;
}) {
  return (
    <Text
      weight={isNext || isAlert ? "semibold" : "normal"}
      tone={isNext && !isAlert ? "primary" : "body"}
      className={cn(className, isAlert && "text-alert")}
    >
      {text}
    </Text>
  );
}

/**
 * What a lead needs next, on its card or in its row: the next step in bold, gold where it is late or missing, then
 * what else Sales should know.
 *
 *   <LeadNextLines lead={lead} now={now} />
 */
export function LeadNextLines({
  lead,
  now,
  className = "text-sm",
  hasAge = false,
  isRest = false,
}: LeadNextLinesProps) {
  const [next, ...others] = leadSignals(lead, now);
  const rest = others.filter(({ key }) => !(hasAge && key === "came"));
  return (
    <>
      {next && !isRest ? <Line signal={next} isNext className={className} /> : null}
      {rest.map((signal) => (
        <Line key={signal.key} signal={signal} isNext={false} className={className} />
      ))}
    </>
  );
}
