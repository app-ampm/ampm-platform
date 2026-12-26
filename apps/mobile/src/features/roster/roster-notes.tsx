import { useChangeShift } from "@ampm/api-client";
import type { WeddingRoster } from "@ampm/core";
import { Button } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { Panel } from "@/components/panel";
import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { firstNameOf } from "@/features/wedding-requests/queue.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { ShiftTarget } from "./roster-form";
import { placeOf } from "./roster.format";
import { rosterWarnings, type Relief, type RosterWarning } from "./roster-warnings";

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
    <Button variant="ink" loading={update.isPending} onPress={give} testID="roster-give">
      {`Give ${place} to ${firstNameOf(person.name)}`}
    </Button>
  );
}

function BandAction(props: RosterNotesProps & { readonly warning: RosterWarning }) {
  const { warning, onOpen } = props;
  const shift = warning.shifts.at(-1);
  if (!onOpen || !shift) return null;
  if (warning.relief) return <GiveButton {...props} relief={warning.relief} />;
  return (
    <Button variant="ink" onPress={() => onOpen({ shift })} testID="roster-look">
      Look at it
    </Button>
  );
}

/**
 * What is wrong with the roster (Admin-Roster): the worst in the gold band with what answers it, the others in a list
 * under it. Nothing is stopped by any of it.
 *
 *   <RosterNotes projectId={projectId} roster={roster} onOpen={open} />
 */
export function RosterNotes(props: RosterNotesProps) {
  const { roster, onOpen } = props;
  const [first, ...others] = rosterWarnings(roster);
  if (!first) return null;
  return (
    <>
      <ActionBanner
        icon={first.relief ? "moon" : "alert-triangle"}
        title={first.title}
        action={<BandAction {...props} warning={first} />}
        testID="roster-warning"
      >
        {first.text}
      </ActionBanner>
      {others.length > 0 ? (
        <Panel title="Look at these too" testID="roster-warnings">
          <RowList>
            {others.map(({ key, title, text, shifts }, index) => {
              const shift = shifts.at(-1);
              return (
                <PhoneRow
                  key={key}
                  title={title}
                  detail={text}
                  label={`${title}. ${text}`}
                  press={onOpen && shift ? { onPress: () => onOpen({ shift }) } : undefined}
                  isFirst={index === 0}
                  testID={key}
                />
              );
            })}
          </RowList>
        </Panel>
      ) : null}
    </>
  );
}
