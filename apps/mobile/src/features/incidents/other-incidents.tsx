import type { DayFunction, Incident } from "@ampm/core";
import { StatusChip } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";

import { placeWords, SEVERITY_LOOKS, shortName } from "./incidents.format";

export interface OtherIncidentsProps {
  readonly incidents: readonly Incident[];
  readonly functions: readonly DayFunction[];
  readonly onOpen: (incidentId: string) => void;
}

const standingOf = ({ holder }: Incident): string =>
  holder ? `With ${shortName(holder.name)}` : "Nobody has it yet";

/**
 * The others that are still to fix, beneath the one on the page; a press puts one in its place.
 *
 *   <OtherIncidents incidents={others} functions={functions} onOpen={setChosen} />
 */
export function OtherIncidents({ incidents, functions, onOpen }: OtherIncidentsProps) {
  if (incidents.length === 0) return null;
  return (
    <Panel title="Also open" testID="incidents-others">
      <RowList>
        {incidents.map((incident, index) => {
          const { id, title, severity, holder } = incident;
          const look = SEVERITY_LOOKS[severity];
          const place = placeWords(incident, functions) ?? undefined;
          const standing = standingOf(incident);
          return (
            <PhoneRow
              key={id}
              title={title}
              detail={place}
              standing={standing}
              isAlert={holder === null}
              trailing={<StatusChip label={look.label} tone={look.tone} icon={look.icon} />}
              press={{ onPress: () => onOpen(id) }}
              label={[title, look.label, place, standing].filter(Boolean).join(", ")}
              isFirst={index === 0}
              testID={`incident-row-${id}`}
            />
          );
        })}
      </RowList>
    </Panel>
  );
}
