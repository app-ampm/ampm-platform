import type { DayFunction, Incident } from "@ampm/core";
import { StatusChip, type PressTarget } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";

import { agoWords, placeWords, SEVERITY_LOOKS, shortName } from "./incidents.format";

export interface IncidentRowProps {
  readonly incident: Incident;
  readonly functions: readonly DayFunction[];
  readonly press: PressTarget;
  /** Says how long it is open too, where the time matters more than the list. */
  readonly now?: Date | undefined;
  readonly isFirst: boolean;
}

function standingOf({ holder, reportedAt }: Incident, now: Date | undefined): string {
  const who = holder ? `With ${shortName(holder.name)}` : "Nobody has it yet";
  return now ? `${who}. Reported ${agoWords(reportedAt, now)}` : who;
}

/**
 * One incident that is still to fix, as a line of a list: what it is, where, who has it and how bad it is.
 *
 *   <IncidentRow incident={incident} functions={functions} press={{ onPress: open }} isFirst />
 */
export function IncidentRow({ incident, functions, press, now, isFirst }: IncidentRowProps) {
  const { id, title, severity, holder } = incident;
  const look = SEVERITY_LOOKS[severity];
  const place = placeWords(incident, functions) ?? undefined;
  const standing = standingOf(incident, now);
  return (
    <PhoneRow
      title={title}
      detail={place}
      standing={standing}
      isAlert={holder === null}
      trailing={<StatusChip label={look.label} tone={look.tone} icon={look.icon} />}
      press={press}
      label={[title, look.label, place, standing].filter(Boolean).join(", ")}
      isFirst={isFirst}
      testID={`incident-row-${id}`}
    />
  );
}
