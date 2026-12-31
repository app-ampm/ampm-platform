import { View } from "react-native";

import type { DayFunction } from "@ampm/core";
import { FactList, NumberedList, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { FamilySwitch } from "./family-switch";
import {
  IncidentActions,
  NextAction,
  QuietActions,
  type IncidentActionsProps,
} from "./incident-actions";
import { IncidentPhotos } from "./incident-photos";
import { incidentFacts, reportedWords, stepsOf } from "./incidents.format";
import { NoteField } from "./note-field";

export interface OpenIncidentProps extends IncidentActionsProps {
  readonly functions: readonly DayFunction[];
  readonly now: Date;
}

/**
 * An incident that is still to fix (AProblems): what it is, who has it and when they look again, everything done so far,
 * and what can be done about it. Whoever runs the wedding shows it to the family from here.
 *
 *   <OpenIncident {...{ projectId, incident, functions, seniors, may, now }} onAsk={open} />
 */
export function OpenIncident(props: OpenIncidentProps) {
  const { projectId, incident, functions, may, now } = props;
  const { id, title, description } = incident;
  return (
    <Panel title={title} className="gap-4.5" testID={`incident-${id}`}>
      <Text className="-mt-2 text-md">{reportedWords(incident, now)}</Text>
      {description ? <Text tone="primary">{description}</Text> : null}
      <View>
        {/* The first step's own rule closes the facts. */}
        <FactList
          items={incidentFacts(incident, functions, now, may.canRun)}
          className="border-b-0 pb-1.5"
        />
        <NumberedList items={stepsOf(incident, now)} testID="incident-so-far" />
      </View>
      {may.canReport ? <NoteField key={id} {...{ projectId, incident }} /> : null}
      <IncidentActions {...props} />
      <View>
        <IncidentPhotos key={`photos-${id}`} {...{ projectId, incident, may }} />
        <QuietActions {...props} />
      </View>
      <NextAction {...props} />
      {may.canRun ? <FamilySwitch {...{ projectId, incident }} /> : null}
    </Panel>
  );
}
