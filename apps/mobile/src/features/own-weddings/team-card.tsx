import { View } from "react-native";

import type { ClientTeamMember } from "@ampm/core";
import { Avatar, Button, Card, cn, Row, Stack, Text } from "@ampm/ui";

import { useIsChatClient } from "@/navigation/client-chat";
import { usePageLink } from "@/navigation/use-page-link";

import { aboutWeddingHref, teamNames, teamWork } from "./own-wedding.format";

/** How many are named at a desk; the wedding's own page has them all. */
const NAMED = 4;
/** Side by side where both fit in full, one under the other in a narrow card. */
const ACTION = "grow basis-36";

export interface TeamCardProps {
  readonly weddingId: string;
  /** Whoever runs it first. */
  readonly team: readonly ClientTeamMember[];
  /** At a desk each has a line of their own; a phone names two and counts the rest. */
  readonly isList: boolean;
  readonly className?: string | undefined;
}

function TeamLine({ team }: Pick<TeamCardProps, "team">) {
  const isOne = team.length === 1;
  return (
    <Row gap={3.5}>
      <Row aria-hidden>
        {team.slice(0, 2).map(({ id, name }, index) => (
          <Avatar
            key={id}
            name={name}
            size="lg"
            tone={index === 0 ? "brand" : "highlight"}
            className={cn(index > 0 && "-ml-3")}
          />
        ))}
      </Row>
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" className="text-lg">
          {teamNames(team)}
        </Text>
        <Text>{isOne ? "Runs your wedding" : "Running your wedding"}</Text>
      </View>
    </Row>
  );
}

function TeamList({ team }: Pick<TeamCardProps, "team">) {
  return (
    <Stack gap={3.5}>
      <Text variant="heading">Your AMPM team</Text>
      {team.slice(0, NAMED).map((person) => (
        <Row key={person.id} gap={3}>
          <Avatar name={person.name} tone={person.isLead ? "brand" : "highlight"} aria-hidden />
          <View className="min-w-0 flex-1">
            <Text weight="bold">{person.name}</Text>
            <Text className="text-md">{teamWork(person)}</Text>
          </View>
        </Row>
      ))}
    </Stack>
  );
}

/**
 * Who at AMPM runs the wedding, on the family's home (Portal-Home), with the way to write to them and to
 * the page that names them all. Nothing while nobody is on it yet.
 *
 *   <TeamCard weddingId={wedding.id} team={detail.team} isList={isWide} />
 */
export function TeamCard({ weddingId, team, isList, className }: TeamCardProps) {
  const link = usePageLink();
  const canChat = useIsChatClient();
  if (team.length === 0) return null;
  return (
    <Card tone="peacock" className={cn("justify-between gap-4", className)} testID="wedding-team">
      {isList ? <TeamList team={team} /> : <TeamLine team={team} />}
      <Row gap={2.5} wrap>
        {canChat ? (
          <Button
            variant="paper"
            icon="message"
            {...link("/portal/chat")}
            className={ACTION}
            testID="wedding-team-chat"
          >
            Chat
          </Button>
        ) : null}
        <Button
          variant="secondary"
          {...link(aboutWeddingHref(weddingId))}
          className={ACTION}
          testID="wedding-team-all"
        >
          {team.length === 1 ? "Your wedding" : "Meet them all"}
        </Button>
      </Row>
    </Card>
  );
}
