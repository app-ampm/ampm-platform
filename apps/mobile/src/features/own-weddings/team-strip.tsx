import { View } from "react-native";

import { useClientWedding } from "@ampm/api-client";
import { Avatar, Grid, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { teamWork } from "./own-wedding.format";

/**
 * AMPM's people in a line under the programme at a desk (Portal-Wedding). Nothing until they are read, or
 * while nobody is on it: the other tab says so in full.
 *
 *   <TeamStrip projectId={wedding.id} />
 */
export function TeamStrip({ projectId }: { readonly projectId: string }) {
  const team = useClientWedding(projectId).data?.team ?? [];
  if (team.length === 0) return null;
  return (
    <Panel title="Your AMPM team" testID="programme-team">
      <Grid columns={{ md: 2, lg: 4 }} gap={4.5}>
        {team.map((person) => (
          <Row key={person.id} gap={3}>
            <Avatar name={person.name} tone={person.isLead ? "brand" : "highlight"} aria-hidden />
            <View className="min-w-0 flex-1">
              <Text weight="bold">{person.name}</Text>
              <Text tone="muted" className="text-md">
                {teamWork(person)}
              </Text>
            </View>
          </Row>
        ))}
      </Grid>
    </Panel>
  );
}
