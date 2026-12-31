import type { DayFunction, Incident } from "@ampm/core";
import type { PressTarget } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { StatusMark } from "@/components/status-mark";
import { WaitingWords } from "@/components/waiting-words";
import { RowEnd } from "@/features/wedding-day/row-end";

import {
  badWords,
  fixedWords,
  momentOn,
  openForWords,
  placeWords,
  SEVERITY_LABELS,
  shortName,
} from "./incidents.format";

export interface IncidentRowProps {
  readonly incident: Incident;
  readonly functions: readonly DayFunction[];
  readonly press: PressTarget;
  readonly now: Date;
}

/**
 * One incident that is still to fix, as a line of a list: what it is, how bad and where, for how long, and who has it.
 *
 *   <IncidentRow incident={incident} functions={functions} press={{ onPress: open }} now={now} />
 */
export function IncidentRow({ incident, functions, press, now }: IncidentRowProps) {
  const { id, title, holder } = incident;
  const detail = [badWords(incident), placeWords(incident, functions)].filter(Boolean).join(". ");
  const since = openForWords(incident, now);
  const who = holder ? shortName(holder.name) : "Nobody has it yet";
  return (
    <PhoneRow
      title={title}
      detail={detail}
      trailing={<RowEnd mark={<WaitingWords>{since}</WaitingWords>} below={who} />}
      press={press}
      label={[title, detail, `Open: ${since}`, holder ? `With ${who}` : who].join(", ")}
      testID={`incident-row-${id}`}
    />
  );
}

/**
 * One that was put right: how long it took, when, and by whom.
 *
 *   <FixedRow incident={incident} functions={functions} press={{ onPress: open }} now={now} />
 */
export function FixedRow({ incident, functions, press, now }: IncidentRowProps) {
  const { id, title, severity, fixedAt } = incident;
  const { who, how } = fixedWords(incident);
  const at = functions.find((fn) => fn.id === incident.functionId)?.name;
  const detail = [SEVERITY_LABELS[severity], at, how].filter(Boolean).join(". ");
  const when = fixedAt ? momentOn(fixedAt, now) : "Fixed";
  return (
    <PhoneRow
      title={title}
      detail={detail}
      trailing={<RowEnd mark={<StatusMark tone="success" label={when} />} below={shortName(who)} />}
      press={press}
      label={[title, detail, when, who].join(", ")}
      testID={`fixed-row-${id}`}
    />
  );
}
