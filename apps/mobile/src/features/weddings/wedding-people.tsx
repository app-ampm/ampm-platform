import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useMe, useWeddingFamily, useWeddingTeam } from "@ampm/api-client";
import type {
  WeddingFamily,
  WeddingProjectStaffView,
  WeddingRepresentative,
  WeddingTeamMember,
} from "@ampm/core";
import { Button, Columns, EmptyState, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { InviteRepresentativeSheet } from "./invite-representative-sheet";
import { PersonRow } from "./person-row";
import { RepresentativeSheet } from "./representative-sheet";
import { AddToTeamSheet, TeamMemberSheet } from "./team-sheets";
import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { openSides, representativeRole, teamRoles, waitingWords } from "./wedding-people.format";

interface WeddingProps {
  readonly wedding: WeddingProjectStaffView;
}

interface PeoplePanelProps {
  readonly title: string;
  readonly query: {
    readonly isPending: boolean;
    readonly error: Error | null;
    readonly refetch: () => unknown;
  };
  /** The way to add someone; left out for one who may not, or while there is no room. */
  readonly add?: { readonly label: string; readonly onPress: () => void } | undefined;
  readonly children: ReactNode;
  readonly testID: string;
}

/** A card of people: its rows once they are here, and the button that adds one. */
function PeoplePanel({ title, query, add, children, testID }: PeoplePanelProps) {
  if (query.error) {
    return <SectionError title={title} error={query.error} onRetry={() => void query.refetch()} />;
  }
  const addButton = add ? (
    <Button
      variant="secondary"
      size="sm"
      icon="plus"
      onPress={add.onPress}
      testID={`${testID}-add`}
    >
      {add.label}
    </Button>
  ) : undefined;
  return (
    <Panel title={title} trailing={addButton} testID={testID}>
      {query.isPending ? (
        <Stack gap={3}>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Stack>
      ) : (
        <View>{children}</View>
      )}
    </Panel>
  );
}

function Team({ wedding }: WeddingProps) {
  const { team: may } = useWeddingPeoplePermissions(wedding);
  const team = useWeddingTeam(wedding.id);
  const [isAdding, setIsAdding] = useState(false);
  const [changing, setChanging] = useState<WeddingTeamMember | null>(null);
  const canChange = (member: WeddingTeamMember): boolean =>
    !member.isLead && (may.canRemove || (may.canHandOver && member.canLead));
  return (
    <>
      <PeoplePanel
        title="Our team"
        query={team}
        add={may.canAdd ? { label: "Add someone", onPress: () => setIsAdding(true) } : undefined}
        testID="wedding-team"
      >
        {team.data?.items.map((member, index) => (
          <PersonRow
            key={member.userId}
            name={member.name}
            role={teamRoles(member)}
            chip={member.isLead ? "Runs it" : undefined}
            isFirst={index === 0}
            onChange={canChange(member) ? () => setChanging(member) : undefined}
            testID={`team-${member.userId}`}
          />
        ))}
      </PeoplePanel>
      <AddToTeamSheet wedding={wedding} open={isAdding} onClose={() => setIsAdding(false)} />
      <TeamMemberSheet wedding={wedding} member={changing} onClose={() => setChanging(null)} />
    </>
  );
}

const NOBODY: WeddingFamily = { items: [] };

interface FamilyRowsProps extends WeddingFamily {
  /** What opens to change them, or undefined for one the reader may change nothing about. */
  readonly onChange: (person: WeddingRepresentative) => (() => void) | undefined;
}

/** The two have equal rights (Q5), so what they may do is said once, over both. */
function FamilyRows({ items, onChange }: FamilyRowsProps) {
  if (items.length === 0) return <Text tone="muted">Nobody can see this wedding yet.</Text>;
  const rows = items.map((person, index) => (
    <PersonRow
      key={person.userId}
      name={person.name}
      role={representativeRole(person)}
      waiting={waitingWords(person, new Date())}
      isFirst={index === 0}
      onChange={onChange(person)}
      testID={`family-${person.userId}`}
    />
  ));
  return (
    <>
      <Text tone="muted" className="pb-1.5">
        They see everything in this wedding and can say yes to it.
      </Text>
      {rows}
    </>
  );
}

function Family({ wedding }: WeddingProps) {
  const { family: may } = useWeddingPeoplePermissions(wedding);
  const family = useWeddingFamily(wedding.id);
  const [isInviting, setIsInviting] = useState(false);
  const [changing, setChanging] = useState<WeddingRepresentative | null>(null);
  const { items } = family.data ?? NOBODY;
  const sides = openSides({ items });
  const canInvite = may.canInvite && family.isSuccess && sides.length > 0;
  const canChange = ({ status }: WeddingRepresentative): boolean =>
    may.canRemove || (may.canInviteAgain && status === "invited");
  return (
    <>
      <PeoplePanel
        title="The family"
        query={family}
        add={canInvite ? { label: "Invite", onPress: () => setIsInviting(true) } : undefined}
        testID="wedding-family"
      >
        <FamilyRows
          items={items}
          onChange={(person) => (canChange(person) ? () => setChanging(person) : undefined)}
        />
      </PeoplePanel>
      <InviteRepresentativeSheet
        projectId={wedding.id}
        sides={sides}
        open={isInviting}
        onClose={() => setIsInviting(false)}
      />
      <RepresentativeSheet wedding={wedding} person={changing} onClose={() => setChanging(null)} />
    </>
  );
}

/**
 * Who is on a wedding (TW-33, Admin-Members): AMPM's team, and the two who sign in for the family. Each card
 * shows to those whose role has it: Sales sees the family alone, the creative team AMPM's own.
 *
 *   <WeddingPeople wedding={wedding} />
 */
export function WeddingPeople({ wedding }: WeddingProps) {
  const { canOpen, team, family } = useWeddingPeoplePermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!canOpen) {
    return isKnown ? (
      <EmptyState icon="lock" title="Who is on this wedding isn’t part of your role" />
    ) : (
      <Skeleton className="h-72 w-full rounded-3xl" />
    );
  }
  return (
    <Columns ratios={[1, 1]} gap={4.5} align="start">
      {team.canRead ? <Team wedding={wedding} /> : null}
      {family.canRead ? <Family wedding={wedding} /> : null}
    </Columns>
  );
}
