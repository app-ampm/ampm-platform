import { View } from "react-native";

import type { ClientTeamMember } from "@ampm/core";
import { Avatar, Link, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { usePageLink } from "@/navigation/use-page-link";

import { aboutWeddingHref, teamWork } from "./own-wedding.format";

/** How many are named; the wedding's own page has them all. */
const NAMED = 4;

export interface TeamCardProps {
  readonly weddingId: string;
  /** Whoever runs it first. */
  readonly team: readonly ClientTeamMember[];
  /** Writing to them is the page's gold button, unless something else on it waits for the reader. */
  readonly isMain: boolean;
  readonly className?: string | undefined;
}

/**
 * Who at AMPM runs the wedding, on the family's home (APortal), with the way to write to them and to the page that names
 * them all. Nothing while nobody is on it yet.
 *
 *   <TeamCard weddingId={wedding.id} team={detail.team} isMain={step === null} />
 */
export function TeamCard({ weddingId, team, isMain, className }: TeamCardProps) {
  const link = usePageLink();
  if (team.length === 0) return null;
  return (
    <Panel
      title="Your AMPM team"
      className={className}
      trailing={
        <Link {...link(aboutWeddingHref(weddingId))} variant="standalone" testID="wedding-team-all">
          {team.length > NAMED ? `All ${team.length}` : "Who does what"}
        </Link>
      }
      testID="wedding-team"
    >
      <Stack gap={4.5} className="pb-2">
        {team.slice(0, NAMED).map((person) => (
          <Row key={person.id} gap={3.5}>
            <Avatar name={person.name} tone="line" aria-hidden />
            <View className="min-w-0 flex-1">
              <Text weight="semibold" tone="primary" className="text-md">
                {person.name}
              </Text>
              <Text tone="muted" className="text-md">
                {teamWork(person)}
              </Text>
            </View>
          </Row>
        ))}
      </Stack>
      <AskAmpmButton
        about={{ projectId: weddingId }}
        look={isMain ? "primary" : "secondary"}
        label="Message the team"
        fullWidth
      />
    </Panel>
  );
}
