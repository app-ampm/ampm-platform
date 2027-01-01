import { useState } from "react";

import { useWeddingFamily } from "@ampm/api-client";
import type { WeddingFamily, WeddingProjectStaffView, WeddingRepresentative } from "@ampm/core";
import { Text } from "@ampm/ui";

import { InviteRepresentativeSheet } from "./invite-representative-sheet";
import { ListSection } from "./list-section";
import { PeopleTable, type PersonLine } from "./people-table";
import { RepresentativeSheet } from "./representative-sheet";
import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { openSides, representativeRole, waitingWords } from "./wedding-people.format";

const NOBODY: WeddingFamily = { items: [] };

/** The two have equal rights (Q5), so what they may do is said once, under both. */
function FamilyRows({ people }: { readonly people: readonly PersonLine[] }) {
  if (people.length === 0) return <Text tone="muted">Nobody can see this wedding yet.</Text>;
  return (
    <>
      <PeopleTable
        people={people}
        headings={["Who they are", "On this wedding"]}
        testIDPrefix="family"
      />
      <Text tone="muted" className="text-sm">
        They see everything in this wedding and can say yes to it.
      </Text>
    </>
  );
}

/**
 * The two who sign in for the family: who each is and whether they have come in, with the way to invite the second and
 * to change what may be changed.
 *
 *   <FamilyPart wedding={wedding} />
 */
export function FamilyPart({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const { family: may } = useWeddingPeoplePermissions(wedding);
  const family = useWeddingFamily(wedding.id);
  const [isInviting, setIsInviting] = useState(false);
  const [changing, setChanging] = useState<WeddingRepresentative | null>(null);
  const { items } = family.data ?? NOBODY;
  const sides = openSides({ items });
  const canInvite = may.canInvite && family.isSuccess && sides.length > 0;
  const canChange = ({ status }: WeddingRepresentative): boolean =>
    may.canRemove || (may.canInviteAgain && status === "invited");
  const lineOf = (person: WeddingRepresentative): PersonLine => {
    const waiting = waitingWords(person, new Date());
    return {
      id: person.userId,
      name: person.name,
      role: representativeRole(person),
      standing: waiting ?? "Signs in",
      isWaiting: waiting !== undefined,
      onChange: canChange(person) ? () => setChanging(person) : undefined,
    };
  };
  return (
    <>
      <ListSection
        title="The family"
        query={family}
        add={canInvite ? { label: "Invite", onPress: () => setIsInviting(true) } : undefined}
        testID="wedding-family"
      >
        <FamilyRows people={items.map(lineOf)} />
      </ListSection>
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
