import { View } from "react-native";

import { isIncidentSerious, type DayFunction, type Incident } from "@ampm/core";
import { Card, cn, FactList, Icon, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { IncidentActions, type IncidentActionsProps } from "./incident-actions";
import { IncidentPhotos } from "./incident-photos";
import { bandWords, incidentFacts, lineFacts, SEVERITY_LOOKS } from "./incidents.format";

export interface OpenIncidentProps extends IncidentActionsProps {
  readonly functions: readonly DayFunction[];
}

/** How bad it is, since when and from whom, over the card: gold for one that can't wait. */
function Band({ incident }: { readonly incident: Incident }) {
  const isSerious = isIncidentSerious(incident.severity);
  return (
    <View
      className={cn(
        "scope-ready flex-row items-center gap-3 px-4.5 py-3.5 md:px-7",
        isSerious ? "on-gold bg-surface" : "bg-surface-inset",
      )}
      testID="incident-band"
    >
      <Icon name={SEVERITY_LOOKS[incident.severity].icon} size="md" />
      <Text weight="bold" className="min-w-0 flex-1">
        {bandWords(incident, new Date())}
      </Text>
    </View>
  );
}

/**
 * An incident that is still to fix (Admin-Incidents): what it is, who has it and when they look again, what can be done
 * about it, and beside it everything done so far.
 *
 *   <OpenIncident {...{ projectId, incident, functions, seniors, may }} onAsk={open} />
 */
export function OpenIncident(props: OpenIncidentProps) {
  const { projectId, incident, functions, may } = props;
  const now = new Date();
  return (
    <View className="gap-4.5 lg:flex-row lg:items-start" testID={`incident-${incident.id}`}>
      <Card tone="paper" padding="none" className="lg:flex-1">
        <Band incident={incident} />
        <Stack gap={3.5} className="p-4.5 md:px-7 md:pb-6">
          <Text variant="heading" accessibilityRole="header" className="text-2xl md:text-3xl">
            {incident.title}
          </Text>
          {incident.description ? <Text>{incident.description}</Text> : null}
          <FactList items={incidentFacts(incident, functions, now)} />
          <IncidentPhotos key={incident.id} {...{ projectId, incident, may }} />
          <IncidentActions {...props} />
        </Stack>
      </Card>
      <Panel title="So far" tone="night" className="lg:w-2/5" testID="incident-so-far">
        <FactList items={lineFacts(incident, now)} />
      </Panel>
    </View>
  );
}
