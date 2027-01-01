import type { DayFunction, Incident } from "@ampm/core";
import { Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { FixedRow, IncidentRow } from "./incident-row";

export interface IncidentListProps {
  readonly incidents: readonly Incident[];
  readonly functions: readonly DayFunction[];
  readonly now: Date;
  readonly onOpen: (incident: Incident) => void;
}

/**
 * What is still to fix, the worst first (AProblems); a press puts one on the page beside it.
 *
 *   <OpenIncidents incidents={open} functions={functions} now={now} onOpen={choose} />
 */
export function OpenIncidents({ incidents, functions, now, onOpen }: IncidentListProps) {
  return (
    <Section title="Open" testID="incidents-open">
      {incidents.length === 0 ? (
        <Text className="text-md">Nothing is open.</Text>
      ) : (
        <RowList>
          {incidents.map((incident) => (
            <IncidentRow
              key={incident.id}
              {...{ incident, functions, now }}
              press={{ onPress: () => onOpen(incident) }}
            />
          ))}
        </RowList>
      )}
    </Section>
  );
}

/**
 * What was put right, the last first (AProblems); a press shows how.
 *
 *   <FixedIncidents incidents={fixed} functions={functions} now={now} onOpen={open} />
 */
export function FixedIncidents({ incidents, functions, now, onOpen }: IncidentListProps) {
  if (incidents.length === 0) return null;
  return (
    <Section title="Fixed" testID="incidents-fixed">
      <RowList>
        {incidents.map((incident) => (
          <FixedRow
            key={incident.id}
            {...{ incident, functions, now }}
            press={{ onPress: () => onOpen(incident) }}
          />
        ))}
      </RowList>
    </Section>
  );
}
