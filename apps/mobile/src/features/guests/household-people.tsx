import { useState } from "react";
import { View } from "react-native";

import type { Guest, GuestFunction, Household } from "@ampm/core";
import { Button, Row, Section } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { useLast } from "@/features/weddings/use-last";

import { GuestFunctionChips } from "./guest-function-chips";
import { GuestSheet } from "./guest-sheet";
import { HouseholdTable, PersonCell } from "./household-table";
import { useGuestPermissions } from "./use-guest-permissions";
import { WriteReplySheet } from "./write-reply-sheet";

export interface HouseholdPeopleProps {
  readonly household: Household;
  /** The wedding's functions; none until they are read, or for whoever may not see who is asked. */
  readonly functions: readonly GuestFunction[];
}

/** Everyone of them beside the functions, to ask them to one or take them off it. */
function AskThem({ household, functions }: HouseholdPeopleProps) {
  return (
    <RowList>
      {household.guests.map((guest) => (
        <View key={guest.id} role="listitem" className="gap-3 py-4">
          <PersonCell guest={guest} />
          <GuestFunctionChips projectId={household.projectId} guest={guest} functions={functions} />
        </View>
      ))}
    </RowList>
  );
}

/** For what a household says on a call or in a message; nothing until somebody is asked to something. */
function WriteReply({ household }: Pick<HouseholdPeopleProps, "household">) {
  const [isWriting, setWriting] = useState(false);
  const { replies } = useGuestPermissions();
  const asked = household.guests.flatMap(({ invitedTo = [] }) => invitedTo);
  if (!replies.canWrite || asked.length === 0) return null;
  const hasAnswered = asked.some(({ status }) => status !== "no_response");
  return (
    <>
      <Button variant="link" size="sm" onPress={() => setWriting(true)} testID="reply-write">
        {hasAnswered ? "Change an answer" : "Write down their reply"}
      </Button>
      <WriteReplySheet household={household} isOpen={isWriting} onClose={() => setWriting(false)} />
    </>
  );
}

/** The person whose sheet is open; "new" for one being added. */
type Opened = Guest | "new" | null;

interface FootProps {
  /** Left out where there is no function to ask them to, or nobody to ask it. */
  readonly onAsk: (() => void) | undefined;
  readonly isAsking: boolean;
  readonly onAdd: (() => void) | undefined;
}

/** Under the table: who is asked to what, and one more person. */
function Foot({ onAsk, isAsking, onAdd }: FootProps) {
  if (!onAsk && !onAdd) return null;
  return (
    <Row gap={6} wrap>
      {onAsk ? (
        <Button variant="link" size="sm" onPress={onAsk} testID="people-asking">
          {isAsking ? "Show their answers" : "Change who’s asked to what"}
        </Button>
      ) : null}
      {onAdd ? (
        <Button variant="link" size="sm" onPress={onAdd} testID="person-add">
          Add a person
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * Who of a household comes to what (AHouseTeam): the main contact first. The RSVP team, the Project Manager and the Super
 * Admin write down answers, add people and ask them to functions; Hospitality corrects who is there.
 *
 *   <HouseholdPeople household={household} functions={options.functions} />
 */
export function HouseholdPeople({ household, functions }: HouseholdPeopleProps) {
  const [opened, setOpened] = useState<Opened>(null);
  const [isAsking, setAsking] = useState(false);
  // Closing, the sheet keeps the person it was about.
  const shown = useLast(opened);
  const { canCreate, canEdit, replies } = useGuestPermissions();
  const canAsk = replies.canWrite && functions.length > 0;
  return (
    <Section
      title="Who’s coming to what"
      trailing={<WriteReply household={household} />}
      testID="household-people"
    >
      {canAsk && isAsking ? (
        <AskThem household={household} functions={functions} />
      ) : (
        <HouseholdTable
          household={household}
          functions={functions}
          onChange={canEdit ? setOpened : undefined}
        />
      )}
      <Foot
        onAsk={canAsk ? () => setAsking((before) => !before) : undefined}
        isAsking={isAsking}
        onAdd={canCreate ? () => setOpened("new") : undefined}
      />
      <GuestSheet
        household={household}
        guest={shown === "new" ? null : shown}
        functions={replies.canWrite ? functions : []}
        isOpen={opened !== null}
        onClose={() => setOpened(null)}
      />
    </Section>
  );
}
