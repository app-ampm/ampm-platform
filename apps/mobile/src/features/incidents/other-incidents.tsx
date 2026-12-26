import type { DayFunction, Incident } from "@ampm/core";
import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";

import { IncidentRow } from "./incident-row";

export interface OtherIncidentsProps {
  readonly incidents: readonly Incident[];
  readonly functions: readonly DayFunction[];
  readonly onOpen: (incidentId: string) => void;
}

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
        {incidents.map((incident, index) => (
          <IncidentRow
            key={incident.id}
            {...{ incident, functions }}
            press={{ onPress: () => onOpen(incident.id) }}
            isFirst={index === 0}
          />
        ))}
      </RowList>
    </Panel>
  );
}
