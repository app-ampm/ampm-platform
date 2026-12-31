import { useState } from "react";

import { useHouseholdNeeds, useWriteGuestNeeds } from "@ampm/api-client";
import { GUEST_NEEDS_MAX, type Guest, type GuestNeeds, type Household } from "@ampm/core";
import { Button, Input, InternalPanel, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { PartGate } from "@/components/part-gate";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { guestName, needsWords } from "./guests.format";

/** One person, with what they have told AMPM; nothing for whoever told it nothing. */
interface PersonsNeeds {
  readonly guest: Guest;
  readonly needs: GuestNeeds | undefined;
}

const draftFrom = (person: PersonsNeeds | null) => ({
  allergiesText: person?.needs?.allergiesText ?? "",
  accessibilityNeeds: person?.needs?.accessibilityNeeds ?? "",
});

interface NeedsSheetProps {
  readonly projectId: string;
  readonly person: PersonsNeeds | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

function useNeedsForm({ projectId, person, isOpen, onClose }: NeedsSheetProps) {
  const write = useWriteGuestNeeds(projectId);
  const send = useSheetChange(onClose);
  const { draft, patch } = useSheetDraft(isOpen, person, draftFrom);
  const submit = (): void => {
    if (!person || write.isPending) return;
    const body = {
      allergiesText: textOrNull(withoutNul(draft.allergiesText)),
      accessibilityNeeds: textOrNull(withoutNul(draft.accessibilityNeeds)),
      was: {
        allergiesText: person.needs?.allergiesText ?? null,
        accessibilityNeeds: person.needs?.accessibilityNeeds ?? null,
      },
    };
    send(write, { guestId: person.guest.id, body }, () => ({ title: "Saved", tone: "success" }));
  };
  return { draft, patch, submit, isPending: write.isPending };
}

function NeedsSheet(props: NeedsSheetProps) {
  const { person, isOpen, onClose } = props;
  const { draft, patch, submit, isPending } = useNeedsForm(props);
  const field = { maxLength: GUEST_NEEDS_MAX, multiline: true } as const;
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={person ? `What ${guestName(person.guest)} needs` : "What they need"}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="needs-save">
          Save
        </Button>
      }
      testID="needs-sheet"
    >
      <Stack gap={4}>
        <Input
          {...field}
          label="Allergic to"
          value={draft.allergiesText}
          onChangeText={(allergiesText) => patch({ allergiesText })}
          placeholder="e.g. Peanuts, seriously"
          testID="needs-allergies"
        />
        <Input
          {...field}
          label="To get about"
          value={draft.accessibilityNeeds}
          onChangeText={(accessibilityNeeds) => patch({ accessibilityNeeds })}
          placeholder="e.g. A wheelchair, and no stairs"
          testID="needs-access"
        />
      </Stack>
    </Sheet>
  );
}

interface ChangeNeedsProps {
  readonly person: PersonsNeeds;
  readonly onPress: () => void;
}

function ChangeNeeds({ person: { guest, needs }, onPress }: ChangeNeedsProps) {
  return (
    <Button
      variant="link"
      size="sm"
      onPress={onPress}
      accessibilityLabel={`What ${guestName(guest)} needs`}
      testID={`needs-${guest.id}`}
    >
      {needsWords(needs) === null ? "Write it down" : "Change"}
    </Button>
  );
}

interface NeedsListProps extends HouseholdNeedsPanelProps {
  readonly told: readonly GuestNeeds[];
}

function NeedsList({ household, canWrite, told }: NeedsListProps) {
  const [opened, setOpened] = useState<PersonsNeeds | null>(null);
  const shown = useLast(opened);
  const everyone = household.guests.map((guest) => ({
    guest,
    needs: told.find(({ guestId }) => guestId === guest.id),
  }));
  // Somebody with nothing is only there to have it written down.
  const people = canWrite ? everyone : everyone.filter(({ needs }) => needsWords(needs) !== null);
  return (
    <InternalPanel
      label="Allergies and access. Few of the team read this. Clients never do."
      testID="household-needs"
    >
      {people.length === 0 ? <Text tone="muted">Nobody told us of any.</Text> : null}
      <FactRows
        isStacked
        items={people.map((person) => ({
          key: person.guest.id,
          label: guestName(person.guest),
          value: needsWords(person.needs),
          trailing: canWrite ? (
            <ChangeNeeds person={person} onPress={() => setOpened(person)} />
          ) : undefined,
        }))}
      />
      <NeedsSheet
        projectId={household.projectId}
        person={shown}
        isOpen={opened !== null}
        onClose={() => setOpened(null)}
      />
    </InternalPanel>
  );
}

export interface HouseholdNeedsPanelProps {
  readonly household: Household;
  readonly canWrite: boolean;
}

/**
 * What the people of a household are allergic to, and what helps them get about (SENSITIVE-GUEST, AC-10.7): drawn, and
 * asked for, only for whoever may read it.
 *
 *   {needs.canRead ? <HouseholdNeedsPanel household={household} canWrite={needs.canWrite} /> : null}
 */
export function HouseholdNeedsPanel({ household, canWrite }: HouseholdNeedsPanelProps) {
  const needs = useHouseholdNeeds(household.projectId, household.id);
  return (
    <PartGate title="Allergies and access" query={needs} testID="household-needs">
      {({ guests }) => <NeedsList household={household} canWrite={canWrite} told={guests} />}
    </PartGate>
  );
}
