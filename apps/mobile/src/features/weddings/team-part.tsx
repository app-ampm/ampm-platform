import { useState } from "react";

import { useWeddingTeam } from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingTeamMember } from "@ampm/core";

import { ListSection } from "./list-section";
import { PeopleTable, type PersonLine } from "./people-table";
import { AddToTeamSheet, TeamMemberSheet } from "./team-sheets";
import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { teamRoles, teamStanding } from "./wedding-people.format";

/**
 * AMPM's own people on a wedding: what each does, who runs it and who opens identity documents, with the way to add
 * one and to change what may be changed.
 *
 *   <TeamPart wedding={wedding} />
 */
export function TeamPart({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const { team: may } = useWeddingPeoplePermissions(wedding);
  const team = useWeddingTeam(wedding.id);
  const [isAdding, setIsAdding] = useState(false);
  const [changing, setChanging] = useState<WeddingTeamMember | null>(null);
  const canChange = (member: WeddingTeamMember): boolean =>
    (may.canLetIdentity && member.mayBeGivenIdentity) ||
    (!member.isLead && (may.canRemove || (may.canHandOver && member.canLead)));
  const lineOf = (member: WeddingTeamMember): PersonLine => ({
    id: member.userId,
    name: member.name,
    role: teamRoles(member),
    standing: teamStanding(member),
    isWaiting: false,
    onChange: canChange(member) ? () => setChanging(member) : undefined,
  });
  return (
    <>
      <ListSection
        title="Our team"
        query={team}
        add={may.canAdd ? { label: "Add someone", onPress: () => setIsAdding(true) } : undefined}
        testID="wedding-team"
      >
        <PeopleTable
          people={(team.data?.items ?? []).map(lineOf)}
          headings={["Role", "On this wedding"]}
          testIDPrefix="team"
        />
      </ListSection>
      <AddToTeamSheet wedding={wedding} open={isAdding} onClose={() => setIsAdding(false)} />
      <TeamMemberSheet wedding={wedding} member={changing} onClose={() => setChanging(null)} />
    </>
  );
}
