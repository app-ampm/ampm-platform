import { View } from "react-native";

import type { ClientFamilyMember, ClientTeamMember, ClientWeddingDetail } from "@ampm/core";
import { Avatar, cn, Row, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";

import { familyRole, teamWork } from "./own-wedding.format";

/** One person: who they are, what they do, how to reach them, and a word at the end where one says more. */
interface PersonProps {
  readonly name: string;
  readonly role: string;
  readonly reach?: string | undefined;
  readonly chip?: "You" | "Invited" | undefined;
  readonly isGold: boolean;
  readonly isFirst: boolean;
  readonly testID: string;
}

function Person({ name, role, reach, chip, isGold, isFirst, testID }: PersonProps) {
  return (
    <Row
      gap={3.5}
      align="start"
      className={cn("py-3", isFirst ? "pt-0.5" : "border-t border-subtle")}
      testID={testID}
    >
      <Avatar name={name} tone={isGold ? "brand" : "highlight"} aria-hidden />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" className="text-lg">
          {name}
        </Text>
        <Text tone="muted" className="text-md">
          {role}
        </Text>
        {reach ? (
          <Text tone="muted" className="text-md">
            {reach}
          </Text>
        ) : null}
      </View>
      {chip ? <StatusChip label={chip} tone={chip === "You" ? "info" : "warning"} /> : null}
    </Row>
  );
}

const chipOf = ({ isYou, represents }: ClientFamilyMember): PersonProps["chip"] => {
  if (isYou) return "You";
  return represents?.status === "invited" ? "Invited" : undefined;
};

/**
 * The family as AMPM has them (CP-21): the two who sign in for each side in gold, then the others on
 * record.
 */
export function FamilyList({ family }: { readonly family: readonly ClientFamilyMember[] }) {
  return (
    <Panel title="Your family" testID="own-wedding-family">
      <Text tone="muted" className="text-md">
        {family.filter(({ represents }) => represents).length > 1
          ? "Two of you sign in here, one for each side."
          : "One more of you can sign in here. Ask AMPM to invite them."}
      </Text>
      <View>
        {family.map((person, index) => (
          <Person
            key={person.id}
            name={person.name}
            role={familyRole(person)}
            reach={[person.phone, person.email].filter(Boolean).join(", ") || undefined}
            chip={chipOf(person)}
            isGold={person.represents !== null}
            isFirst={index === 0}
            testID={`own-wedding-family-${person.id}`}
          />
        ))}
      </View>
    </Panel>
  );
}

/** AMPM's people on it, whoever runs it first, and one way to write to them all. */
export function TeamList({ wedding }: { readonly wedding: ClientWeddingDetail }) {
  const { id, team } = wedding;
  return (
    <Panel title="Your AMPM team" testID="own-wedding-team">
      {team.length === 0 ? (
        <Text tone="muted">Whoever runs your wedding shows here as soon as they’re on it.</Text>
      ) : null}
      <View>
        {team.map((person: ClientTeamMember, index) => (
          <Person
            key={person.id}
            name={person.name}
            role={teamWork(person)}
            isGold={person.isLead}
            isFirst={index === 0}
            testID={`own-wedding-team-${person.id}`}
          />
        ))}
      </View>
      <AskAmpmButton about={{ projectId: id }} label="Write to your team" className="self-start" />
    </Panel>
  );
}
