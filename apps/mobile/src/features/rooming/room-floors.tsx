import type { RoomOnBoard, WeddingRooming } from "@ampm/core";
import { Button, FilterChip, Grid, Row, ScrollRow, Section, Stack, Text } from "@ampm/ui";

import { RoomCard } from "./room-card";
import {
  floorsOf,
  fullWords,
  kindsOf,
  kindWords,
  wingsOf,
  type RoomKindGroup,
  type RoomWing,
} from "./room-groups";
import { isGivenOut, roomFault } from "./rooming.format";

export interface RoomFloorsProps {
  readonly board: WeddingRooming;
  /** Which wing is shown, by its key; the first while nobody chose one. */
  readonly wingKey: string | null;
  readonly onWing: (key: string) => void;
  readonly onOpen: (room: RoomOnBoard) => void;
  /** Left out for whoever may not put people in rooms. */
  readonly onDropHome?: ((room: RoomOnBoard) => void) | undefined;
  /** Says yes to these rooms; left out for whoever may not. */
  readonly onConfirm?: ((rooms: readonly RoomOnBoard[]) => void) | undefined;
  readonly isConfirming: boolean;
}

interface WingsProps {
  readonly wings: readonly RoomWing[];
  readonly chosen: RoomWing;
  readonly onChoose: (key: string) => void;
}

/** A tab for each wing, and nothing where there is only one. */
function Wings({ wings, chosen, onChoose }: WingsProps) {
  if (wings.length < 2) return null;
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Which wing"
      testID="rooming-wings"
    >
      {wings.map(({ key, label }) => (
        <FilterChip
          key={key}
          label={label}
          selected={key === chosen.key}
          onPress={() => onChoose(key)}
          testID={`rooming-wing-${label}`}
        />
      ))}
    </ScrollRow>
  );
}

/** The rooms of a wing the hospitality team can say yes to: somebody has them, and nothing is wrong with them. */
const toConfirm = (rooms: readonly RoomOnBoard[]): readonly RoomOnBoard[] =>
  rooms.filter(
    (room) => room.status === "proposed" && isGivenOut(room) && roomFault(room) === null,
  );

/** How many of a wing's rooms are given out, and one press to say yes to them all. */
function WingStanding({
  wing,
  onConfirm,
  isConfirming,
}: { readonly wing: RoomWing } & Pick<RoomFloorsProps, "onConfirm" | "isConfirming">) {
  const waiting = toConfirm(wing.rooms);
  return (
    <Row gap={3} align="center" justify="between" wrap className="min-h-touch">
      <Text weight="semibold" tone="primary" className="text-md">
        {fullWords(wing.rooms)}
      </Text>
      {onConfirm && waiting.length > 0 ? (
        <Button
          variant="secondary"
          size="sm"
          loading={isConfirming}
          onPress={() => onConfirm(waiting)}
          testID="rooming-confirm-all"
        >
          {waiting.length === 1 ? "Confirm 1 room" : `Confirm ${waiting.length} rooms`}
        </Button>
      ) : null}
    </Row>
  );
}

interface KindProps extends Pick<RoomFloorsProps, "onOpen" | "onDropHome"> {
  readonly kind: RoomKindGroup;
}

/** The rooms of one kind, floor by floor. */
function KindOfRoom({ kind, onOpen, onDropHome }: KindProps) {
  return (
    <Section
      title={kind.label}
      titleClassName="text-2xl lg:text-3xl"
      trailing={
        <Text tone="muted" className="text-sm">
          {kindWords(kind)}
        </Text>
      }
    >
      <Stack gap={4.5}>
        {floorsOf(kind.rooms).map(({ key: floor, label, rooms }) => (
          <Stack key={floor} gap={2}>
            {label ? (
              <Text accessibilityRole="header" aria-level={3} tone="muted" className="text-sm">
                {label}
              </Text>
            ) : null}
            <Grid columns={{ base: 2, md: 4, lg: 4, xl: 5 }} gap={2} narrowest={104}>
              {rooms.map((room) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  onPress={() => onOpen(room)}
                  onDropHome={onDropHome && (() => onDropHome(room))}
                />
              ))}
            </Grid>
          </Stack>
        ))}
      </Stack>
    </Section>
  );
}

/**
 * The rooms of a wing by their kind (ARooming), and inside it by floor, each opening on a press.
 *
 *   <RoomFloors board={board} wingKey={wing} onWing={setWing} onOpen={open} onConfirm={confirm} isConfirming={false} />
 */
export function RoomFloors(props: RoomFloorsProps) {
  const { board, wingKey, onWing, onOpen, onDropHome, onConfirm, isConfirming } = props;
  const wings = wingsOf(board);
  const wing = wings.find(({ key }) => key === wingKey) ?? wings[0];
  if (!wing) return null;
  return (
    <>
      <Stack gap={2.5}>
        <Wings wings={wings} chosen={wing} onChoose={onWing} />
        <WingStanding wing={wing} onConfirm={onConfirm} isConfirming={isConfirming} />
      </Stack>
      {kindsOf(wing.rooms).map((kind) => (
        <KindOfRoom key={kind.key} {...{ kind, onOpen, onDropHome }} />
      ))}
    </>
  );
}
