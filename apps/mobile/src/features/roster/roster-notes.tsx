import { useChangeShift } from "@ampm/api-client";
import type { WeddingRoster } from "@ampm/core";
import { Button, ListItem, Text } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { firstNameOf } from "@/features/wedding-requests/queue.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { ShiftTarget } from "./roster-form";
import { rosterWarnings, type Relief, type RosterWarning } from "./roster-warnings";
import { placeOf, rosterNote } from "./roster.format";

export interface RosterNotesProps {
  readonly projectId: string;
  readonly roster: WeddingRoster;
  /** Opens a shift; left out where the roster changes no more. */
  readonly onOpen: ((target: ShiftTarget) => void) | undefined;
}

/** One press gives the shift to somebody who is free; both hear of it when everyone is sent their times. */
function GiveButton({ projectId, roster, relief }: RosterNotesProps & { readonly relief: Relief }) {
  const update = useChangeShift(projectId);
  const change = useSheetChange(() => undefined);
  const { shift, person } = relief;
  const place = placeOf(shift, roster.functions);
  const give = (): void => {
    if (update.isPending) return;
    const given = { shiftId: shift.id, change: { userId: person.id } };
    change(update, given, () => ({ title: `${person.name} has ${place} now`, tone: "success" }));
  };
  return (
    <Button
      variant="ink"
      size="lg"
      fullWidth
      loading={update.isPending}
      onPress={give}
      testID="roster-give"
    >
      {`Give ${place} to ${firstNameOf(person.name)}`}
    </Button>
  );
}

function WarningAction(props: RosterNotesProps & { readonly warning: RosterWarning }) {
  const { warning, onOpen } = props;
  const shift = warning.shifts.at(-1);
  if (!onOpen || !shift) return null;
  if (warning.relief) return <GiveButton {...props} relief={warning.relief} />;
  return (
    <Button
      variant="ink"
      size="lg"
      fullWidth
      onPress={() => onOpen({ shift })}
      testID="roster-look"
    >
      Look at it
    </Button>
  );
}

function Others({
  warnings,
  onOpen,
}: Pick<RosterNotesProps, "onOpen"> & { readonly warnings: readonly RosterWarning[] }) {
  if (warnings.length === 0) return null;
  return (
    <Panel title="Look at these too" testID="roster-warnings">
      <RowList>
        {warnings.map(({ key, title, text, shifts }) => {
          const shift = shifts.at(-1);
          return (
            <ListItem
              key={key}
              tone="plain"
              title={title}
              titleLines={2}
              subtitle={text}
              subtitleLines={4}
              accessible
              accessibilityLabel={`${title}. ${text}`}
              onPress={onOpen && shift ? () => onOpen({ shift }) : undefined}
              testID={key}
            />
          );
        })}
      </RowList>
    </Panel>
  );
}

/**
 * What is wrong with the roster (ARoster): the worst on the ivory card with what answers it, the others in a list under
 * it. Nothing is stopped by any of it.
 *
 *   <RosterNotes projectId={projectId} roster={roster} onOpen={open} />
 */
export function RosterNotes(props: RosterNotesProps) {
  const { roster, onOpen } = props;
  const [first, ...others] = rosterWarnings(roster);
  if (!first) return null;
  return (
    <>
      <Panel tone="ivory" title={first.title} testID="roster-warning">
        <Text>{first.text}</Text>
        <WarningAction {...props} warning={first} />
      </Panel>
      <Others warnings={others} onOpen={onOpen} />
    </>
  );
}

/** How many shifts and people there are, and how they hear of it (ARoster). */
export function RosterNote({ roster }: Pick<RosterNotesProps, "roster">) {
  return <NotePanel icon="users" {...rosterNote(roster)} testID="roster-note" />;
}
