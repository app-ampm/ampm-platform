import type { CheckInHome, FunctionCheckIns } from "@ampm/core";
import { Section } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { guestName } from "@/features/guests/guests.format";

import { justCame, replyNote, type CameIn } from "./check-ins.format";
import { DoorRow } from "./door-row";
import { useHomeDoor } from "./use-home-door";

/** As many as somebody at the door may still want to take back. */
const SHOWN = 3;

export interface JustCameInProps {
  readonly projectId: string;
  readonly homes: readonly CheckInHome[];
  readonly entry: FunctionCheckIns;
  readonly canMark: boolean;
}

interface CameRowProps extends Omit<JustCameInProps, "homes"> {
  readonly came: CameIn;
}

function CameRow({ came: { guest, home }, projectId, entry, canMark }: CameRowProps) {
  const door = useHomeDoor({ projectId, entry, guests: home.guests, canMark });
  return (
    <>
      <DoorRow
        title={guestName(guest)}
        detail={home.name}
        standing={replyNote(guest, entry.function.id) ?? undefined}
        trailing={door.buttonOf(guest, { testPrefix: "came-" })}
        testID={`came-${guest.id}`}
      />
      {door.sheet}
    </>
  );
}

/**
 * Whoever was let in last, under those still to come (ADoorCheck): the wrong press is seen, and taken back, where it was
 * made. Nothing while nobody is in.
 *
 *   <JustCameIn {...{ projectId, homes, entry, canMark }} />
 */
export function JustCameIn({ homes, ...rest }: JustCameInProps) {
  const last = justCame(homes, rest.entry, SHOWN);
  if (last.length === 0) return null;
  return (
    <Section title="Just came in" testID="just-came-in">
      <RowList>
        {last.map((came) => (
          <CameRow key={came.guest.id} came={came} {...rest} />
        ))}
      </RowList>
    </Section>
  );
}
