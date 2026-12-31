import { useGuests } from "@ampm/api-client";
import { Input, ListItem, Row, Stack, Text } from "@ampm/ui";

import { guestName, householdLine } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { DayButton } from "@/features/wedding-day/day-button";

import type { ChosenGuest, OwnerDraft } from "./lost-item-form";

/** Fewer letters than this are in half the names. */
const SEARCH_FROM = 2;
/** As many as fit under the field; more letters find the rest. */
const SHOWN = 5;
const NAME_MAX = 120;

interface MatchesProps {
  readonly projectId: string;
  readonly search: string;
  readonly onChoose: (guest: ChosenGuest) => void;
}

/** The guests of the wedding whose name has these letters. */
function Matches({ projectId, search, onChoose }: MatchesProps) {
  const { items } = useGuests({ projectId, search, limit: SHOWN }, { keepPreviousData: true });
  if (items.length === 0) return null;
  return (
    <Stack gap={2} testID="owner-matches">
      <Text tone="muted">From the guest list</Text>
      {items.map((guest) => (
        <ListItem
          key={guest.id}
          title={guestName(guest)}
          subtitle={householdLine(guest.household)}
          onPress={() =>
            onChoose({ id: guest.id, name: guestName(guest), household: guest.household.name })
          }
          testID={`owner-guest-${guest.id}`}
        />
      ))}
    </Stack>
  );
}

interface ChosenProps {
  readonly label: string;
  readonly guest: ChosenGuest;
  readonly onOther: () => void;
}

/** The guest that was pressed, and the way back to somebody else. */
const Chosen = ({ label, guest: { name, household }, onOther }: ChosenProps) => (
  <Stack gap={2}>
    <Text weight="semibold">{label}</Text>
    <Row gap={3} align="center" justify="between">
      <Text weight="semibold" tone="primary" className="shrink" testID="owner-chosen">
        {[name, household].filter(Boolean).join(", ")}
      </Text>
      <DayButton variant="link" atDesk="sm" onPress={onOther} testID="owner-other">
        Somebody else
      </DayButton>
    </Row>
  </Stack>
);

export interface OwnerFieldProps {
  readonly projectId: string;
  readonly label: string;
  readonly draft: OwnerDraft;
  readonly onChange: (draft: OwnerDraft) => void;
  readonly errorText?: string | undefined;
}

/**
 * Whose something is, or who took it: typing finds the wedding's guests, one press takes one of them, and anybody else is
 * the name that stands there.
 *
 *   <OwnerField projectId={projectId} label="Whose is it?" draft={draft} onChange={patch} />
 */
export function OwnerField({ projectId, label, draft, onChange, errorText }: OwnerFieldProps) {
  const readsGuests = useGuestPermissions().canOpen;
  const { guest, name } = draft;
  if (guest) {
    return <Chosen {...{ label, guest }} onOther={() => onChange({ guest: null, name: "" })} />;
  }
  const search = name.trim();
  return (
    <Stack gap={3}>
      <Input
        label={label}
        required
        placeholder="e.g. Meera Kapoor"
        helpText={readsGuests ? "A guest, or anybody else by name" : undefined}
        value={name}
        onChangeText={(typed) => onChange({ guest: null, name: typed })}
        errorText={errorText}
        maxLength={NAME_MAX}
        testID="owner-name"
      />
      {readsGuests && search.length >= SEARCH_FROM ? (
        <Matches
          {...{ projectId, search }}
          onChoose={(chosen) => onChange({ guest: chosen, name: "" })}
        />
      ) : null}
    </Stack>
  );
}
