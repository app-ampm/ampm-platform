import { useState } from "react";
import { View } from "react-native";

import type { Guest, GuestFunction, Household } from "@ampm/core";
import { Button, cn, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useLast } from "@/features/weddings/use-last";

import { GuestFunctionChips } from "./guest-function-chips";
import { GuestFunctionsMarks } from "./guest-functions-marks";
import { GuestSheet } from "./guest-sheet";
import { FOOD_WORDS, guestName, guestRoleWords } from "./guests.format";
import { answersWords } from "./replies.format";
import { useGuestPermissions } from "./use-guest-permissions";
import { WriteReplySheet } from "./write-reply-sheet";

export interface HouseholdPeopleProps {
  readonly household: Household;
  /** The wedding's functions; none until they are read, or for whoever may not see who is asked. */
  readonly functions: readonly GuestFunction[];
}

interface PersonProps extends HouseholdPeopleProps {
  readonly guest: Guest;
  readonly isFirst: boolean;
  /** Opens what can be changed of them; left out for a reader. */
  readonly onChange: (() => void) | undefined;
}

/** What they are asked to: to change with a press, or only to read. */
function AskedTo({ household, guest, functions }: Omit<PersonProps, "isFirst" | "onChange">) {
  const { replies } = useGuestPermissions();
  if (replies.canWrite && functions.length > 0) {
    return (
      <GuestFunctionChips projectId={household.projectId} guest={guest} functions={functions} />
    );
  }
  return guest.invitedTo ? <GuestFunctionsMarks invitedTo={guest.invitedTo} /> : null;
}

/** What they said, once they have said anything. */
function Answered({ invitedTo = [] }: Pick<Guest, "invitedTo">) {
  const hasAnswered = invitedTo.some(({ status }) => status !== "no_response");
  if (!hasAnswered) return null;
  return <Text className="text-md">{answersWords(invitedTo)}</Text>;
}

/** One person: who they are, what they eat, what they are asked to, and the way to change them. */
function Person({ household, guest, functions, isFirst, onChange }: PersonProps) {
  const name = guestName(guest);
  const role = guestRoleWords(guest);
  const food = guest.dietaryPreference ? FOOD_WORDS[guest.dietaryPreference] : "Food not asked";
  return (
    <View
      role="listitem"
      className={cn("gap-2.5 py-3.5", isFirst ? "pt-1" : "border-t border-subtle")}
      testID={`person-${guest.id}`}
    >
      <Row gap={3} justify="between" align="start">
        <View className="min-w-0 flex-1">
          <Text weight="extrabold">{name}</Text>
          <Text tone="muted" className="text-md">
            {[role, food].filter(Boolean).join(", ")}
          </Text>
          {guest.specialRequests ? (
            <Text tone="muted" className="text-md">
              {`Asked for: ${guest.specialRequests}`}
            </Text>
          ) : null}
        </View>
        {onChange ? (
          <Button
            variant="secondary"
            size="sm"
            onPress={onChange}
            accessibilityLabel={`Change ${name}`}
            testID={`person-${guest.id}-change`}
          >
            Change
          </Button>
        ) : null}
      </Row>
      <AskedTo household={household} guest={guest} functions={functions} />
      <Answered invitedTo={guest.invitedTo} />
    </View>
  );
}

function AddPersonButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button variant="secondary" size="sm" icon="plus" onPress={onPress} testID="person-add">
      Add a person
    </Button>
  );
}

/** For what a household says on a call or in a message; nothing until somebody is asked to something. */
function WriteReply({ household }: Pick<HouseholdPeopleProps, "household">) {
  const [isWriting, setWriting] = useState(false);
  const { replies } = useGuestPermissions();
  const isAsked = household.guests.some(({ invitedTo = [] }) => invitedTo.length > 0);
  if (!replies.canWrite || !isAsked) return null;
  return (
    <>
      <Button icon="edit" onPress={() => setWriting(true)} testID="reply-write">
        Write down their reply
      </Button>
      <WriteReplySheet household={household} isOpen={isWriting} onClose={() => setWriting(false)} />
    </>
  );
}

/** The person whose sheet is open; "new" for one being added. */
type Opened = Guest | "new" | null;

/**
 * Who is invited in a household, and to what (Admin-Household): the main contact first. The RSVP team, the Project
 * Manager and the Super Admin add people and ask them to functions; Hospitality corrects who is there.
 *
 *   <HouseholdPeople household={household} functions={options.functions} />
 */
export function HouseholdPeople({ household, functions }: HouseholdPeopleProps) {
  const [opened, setOpened] = useState<Opened>(null);
  // Closing, the sheet keeps the person it was about.
  const shown = useLast(opened);
  const { canCreate, canEdit, replies } = useGuestPermissions();
  return (
    <Panel
      title="Who’s invited, and to what"
      trailing={canCreate ? <AddPersonButton onPress={() => setOpened("new")} /> : undefined}
      testID="household-people"
    >
      <Stack gap={0} role="list">
        {household.guests.map((guest, index) => (
          <Person
            key={guest.id}
            household={household}
            guest={guest}
            functions={functions}
            isFirst={index === 0}
            onChange={canEdit ? () => setOpened(guest) : undefined}
          />
        ))}
      </Stack>
      <WriteReply household={household} />
      <GuestSheet
        household={household}
        guest={shown === "new" ? null : shown}
        functions={replies.canWrite ? functions : []}
        isOpen={opened !== null}
        onClose={() => setOpened(null)}
      />
    </Panel>
  );
}
