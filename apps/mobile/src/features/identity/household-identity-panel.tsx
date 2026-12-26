import { useState } from "react";

import { useHouseholdIdentity, useIdentityAccess } from "@ampm/api-client";
import type { Household, HouseholdIdentity, IdentityDocument } from "@ampm/core";
import { Button, SectionError, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { guestName } from "@/features/guests/guests.format";
import { useLast } from "@/features/weddings/use-last";

import { AddIdentitySheet } from "./add-identity-sheet";
import { identityName, identitySentWords } from "./identity.format";
import { OpenIdentitySheet, type PaperToOpen } from "./open-identity-sheet";

const TITLE = "Identity documents";

export interface HouseholdIdentityPanelProps {
  readonly household: Household;
}

interface PapersProps extends HouseholdIdentityPanelProps {
  readonly items: readonly IdentityDocument[];
  /** Somebody who opens them all reads whose is missing too. */
  readonly opensAll: boolean;
}

interface PaperRowsOf extends Pick<PapersProps, "items" | "opensAll"> {
  readonly guest: Household["guests"][number];
  readonly onOpen: (paper: PaperToOpen) => void;
}

/** What is here of one person, each with the way to open it; or that nothing is. */
function paperRows({ guest, items, opensAll, onOpen }: PaperRowsOf): FactRow[] {
  const name = guestName(guest);
  const theirs = items.filter(({ guestId }) => guestId === guest.id);
  if (theirs.length === 0 && opensAll) return [{ key: guest.id, label: name, value: "None yet" }];
  return theirs.map((paper) => ({
    key: paper.id,
    label: name,
    value: identityName(paper),
    detail: identitySentWords(paper),
    trailing: (
      <Button
        variant="secondary"
        size="sm"
        onPress={() => onOpen({ paper, name })}
        accessibilityLabel={`Open ${name}: ${identityName(paper)}`}
        testID={`identity-${paper.id}-open`}
      >
        Open
      </Button>
    ),
  }));
}

/** Whose is here, and whose is not. */
function Papers({ household, items, opensAll }: PapersProps) {
  const [opened, setOpened] = useState<PaperToOpen | null>(null);
  const shown = useLast(opened);
  const rows = household.guests.flatMap((guest) =>
    paperRows({ guest, items, opensAll, onOpen: setOpened }),
  );
  return (
    <>
      {rows.length === 0 ? (
        <Text testID="identity-none">
          Nothing to open today. You can open one from the day before a guest checks in to the day
          after.
        </Text>
      ) : null}
      <FactRows isStacked items={rows} />
      <OpenIdentitySheet
        household={household}
        shown={shown}
        isOpen={opened !== null}
        onClose={() => setOpened(null)}
      />
    </>
  );
}

function IdentityRead({
  household,
  identity,
}: HouseholdIdentityPanelProps & { readonly identity: HouseholdIdentity }) {
  const [isAdding, setAdding] = useState(false);
  const { opensAll } = useIdentityAccess(household.projectId);
  const { isAsked, canAdd, items } = identity;
  if (!isAsked && items.length === 0) return null;
  return (
    <Panel
      title={TITLE}
      trailing={
        canAdd ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={() => setAdding(true)}
            testID="identity-add"
          >
            Add one
          </Button>
        ) : undefined
      }
      testID="household-identity"
    >
      <Text tone="muted" className="text-md">
        Few of the team can open these, and each opening is written down.
      </Text>
      <Papers household={household} items={items} opensAll={opensAll} />
      {canAdd ? (
        <AddIdentitySheet
          household={household}
          isOpen={isAdding}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </Panel>
  );
}

/**
 * What proves who the people of a household are (TW-51, AC-10.9, D-393): whose AMPM holds, the way to open one, and to
 * add one a guest handed over. Drawn, and asked for, only for whoever may open them on this wedding; nothing where the
 * wedding asks for none.
 *
 *   {useIdentityAccess(household.projectId).canOpen ? <HouseholdIdentityPanel household={household} /> : null}
 */
export function HouseholdIdentityPanel({ household }: HouseholdIdentityPanelProps) {
  const identity = useHouseholdIdentity(household.projectId, household.id);
  if (identity.data) return <IdentityRead household={household} identity={identity.data} />;
  if (!identity.isError) return null;
  return (
    <SectionError title={TITLE} error={identity.error} onRetry={() => void identity.refetch()} />
  );
}
