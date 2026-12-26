import { View } from "react-native";

import type { DayFunction, Incident } from "@ampm/core";
import { DataTable, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { fixedWords, placeWords, SEVERITY_LOOKS } from "./incidents.format";

export interface FixedIncidentsProps {
  readonly incidents: readonly Incident[];
  readonly functions: readonly DayFunction[];
  readonly onOpen: (incident: Incident) => void;
}

const whereWords = (incident: Incident, functions: readonly DayFunction[]): string =>
  placeWords(incident, functions) ?? "At no function";

/** Spoken, a row says what it shows. */
const spokenRow = (incident: Incident, functions: readonly DayFunction[]): string => {
  const { who, how } = fixedWords(incident);
  const { label } = SEVERITY_LOOKS[incident.severity];
  return [incident.title, whereWords(incident, functions), label, who, how].join(", ");
};

const columnsOf = (functions: readonly DayFunction[]): DataTableColumn<Incident>[] => [
  {
    key: "what",
    header: "What happened",
    grow: true,
    render: ({ title }) => <Text weight="extrabold">{title}</Text>,
  },
  {
    key: "where",
    header: "Where",
    render: (incident) => <Text>{whereWords(incident, functions)}</Text>,
  },
  {
    key: "bad",
    header: "How bad",
    width: 140,
    render: ({ severity }) => {
      const { label, tone, icon } = SEVERITY_LOOKS[severity];
      return <StatusChip {...{ label, tone, icon }} />;
    },
  },
  {
    key: "who",
    header: "Who fixed it",
    render: (incident) => {
      const { who, how } = fixedWords(incident);
      return (
        <View>
          <Text weight="bold">{who}</Text>
          <Text tone="muted" className="text-md">
            {how}
          </Text>
        </View>
      );
    },
  },
];

/**
 * What was put right, the last first (Admin-Incidents); a press shows how.
 *
 *   <FixedIncidents incidents={fixed} functions={functions} onOpen={open} />
 */
export function FixedIncidents({ incidents, functions, onOpen }: FixedIncidentsProps) {
  if (incidents.length === 0) return null;
  return (
    <Panel title="Fixed" testID="incidents-fixed">
      <DataTable
        columns={columnsOf(functions)}
        rows={incidents}
        keyExtractor={({ id }) => id}
        onRowPress={onOpen}
        rowAccessibilityLabel={(incident) => spokenRow(incident, functions)}
        testID="incidents-fixed-table"
      />
    </Panel>
  );
}
