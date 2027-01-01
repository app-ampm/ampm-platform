import { View } from "react-native";

import type { ClientFamilyMember, ClientWeddingDetail } from "@ampm/core";
import { cn, Section, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { WaitingWords } from "@/components/waiting-words";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";

import { familyRole, teamWork } from "./own-wedding.format";

/** One person: who they are, what they do, how to reach them, and a word at the end where one says more. */
interface PersonProps {
  readonly name: string;
  readonly role: string;
  readonly reach?: string | undefined;
  readonly end?: "You" | "Signs in" | "Invited" | undefined;
  readonly testID: string;
}

function Person({ name, role, reach, end, testID }: PersonProps) {
  return (
    <View
      role="listitem"
      className="min-h-17 flex-row items-center gap-4 border-t border-subtle py-3"
      testID={testID}
    >
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {name}
        </Text>
        <Text className="text-sm">{role}</Text>
        {reach ? (
          <Text tone="muted" className="text-sm">
            {reach}
          </Text>
        ) : null}
      </View>
      {end === "Invited" ? <WaitingWords>{end}</WaitingWords> : null}
      {end && end !== "Invited" ? <Text className="text-sm">{end}</Text> : null}
    </View>
  );
}

const endOf = ({ isYou, represents }: ClientFamilyMember): PersonProps["end"] => {
  if (isYou) return "You";
  if (!represents) return undefined;
  return represents.status === "invited" ? "Invited" : "Signs in";
};

/** The family as AMPM has them (CP-21): the two who sign in for each side, then the others on record. */
export function FamilyList({ family }: { readonly family: readonly ClientFamilyMember[] }) {
  return (
    <Section title="Your family" testID="own-wedding-family">
      <View role="list" className="border-b border-subtle">
        {family.map((person) => (
          <Person
            key={person.id}
            name={person.name}
            role={familyRole(person)}
            reach={[person.phone, person.email].filter(Boolean).join(", ") || undefined}
            end={endOf(person)}
            testID={`own-wedding-family-${person.id}`}
          />
        ))}
      </View>
      <Text className="text-sm">
        {family.filter(({ represents }) => represents).length > 1
          ? "Two of you sign in here, one for each side. You both see the same."
          : "One more of you can sign in here. Ask AMPM to invite them."}
      </Text>
    </Section>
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
      <View role="list" className={cn(team.length > 0 && "border-b border-subtle")}>
        {team.map((person) => (
          <Person
            key={person.id}
            name={person.name}
            role={teamWork(person)}
            testID={`own-wedding-team-${person.id}`}
          />
        ))}
      </View>
      <AskAmpmButton
        about={{ projectId: id }}
        label="Write to your team"
        fullWidth
        className="mt-1.5"
      />
    </Panel>
  );
}
