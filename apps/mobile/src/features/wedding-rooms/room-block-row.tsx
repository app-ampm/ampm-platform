import { View } from "react-native";

import { roomsKept, type Money, type RoomBlock } from "@ampm/core";
import { Button, Columns, InternalPanel, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { StatusMark } from "@/components/status-mark";

import {
  familyRateWords,
  keptLine,
  ourRateWords,
  releaseFact,
  sleepsLine,
  statusLook,
  stayLine,
} from "./rooms.format";

export interface RoomBlockRowProps {
  readonly block: RoomBlock;
  /** What AMPM pays for one; left out for whoever may not read it. */
  readonly ourRate?: Money | null | undefined;
  readonly now: Date;
  /** Each is left out where the reader may not do it. */
  readonly onChange?: (() => void) | undefined;
  readonly onGiveBack?: (() => void) | undefined;
  readonly onSetOurRate?: (() => void) | undefined;
}

/** Where the word about a day stands: at the row's end, or on a phone, where that leaves no room, under it. */
type MarkPlace = "trailing" | "below";

/** By when the rest goes back, with a word once that is near or gone by. */
function releaseRows({ release }: RoomBlock, now: Date, place: MarkPlace): readonly FactRow[] {
  if (!release) return [];
  const { day, look } = releaseFact(release, now);
  const mark = look ? { [place]: <StatusMark {...look} /> } : {};
  return [{ key: "release", label: "Give back by", value: day, ...mark }];
}

/** What is known of them: how many and for whom, for which nights, by when the rest goes back and at what price. */
const factsOf = (block: RoomBlock, now: Date, place: MarkPlace): readonly FactRow[] => [
  {
    key: "rooms",
    label: "Held",
    value: keptLine(block),
    detail: sleepsLine(block) ?? undefined,
  },
  { key: "nights", label: "Nights", value: stayLine(block) },
  ...releaseRows(block, now, place),
  ...(block.familyRate
    ? [{ key: "family", label: "The family pays", value: familyRateWords(block.familyRate) }]
    : []),
];

interface RowButtonProps {
  readonly label: string;
  /** With whose rooms it is about, for a screen reader. */
  readonly spoken: string;
  /** Left out where the reader may not do it, which leaves the button out too. */
  readonly onPress: (() => void) | undefined;
  readonly isQuiet?: boolean | undefined;
  readonly testID: string;
}

function RowButton({ label, spoken, onPress, isQuiet = false, testID }: RowButtonProps) {
  if (!onPress) return null;
  return (
    <Button
      variant={isQuiet ? "link" : "secondary"}
      size="sm"
      className="self-start"
      onPress={onPress}
      accessibilityLabel={spoken}
      testID={testID}
    >
      {label}
    </Button>
  );
}

/** What the team alone reads: AMPM's own rate, for those who may, and its notes. */
function TeamFacts({ block, ourRate, onSetOurRate }: RoomBlockRowProps) {
  if (!ourRate && !block.notes && !onSetOurRate) return null;
  const rateWords = ourRate ? "Change AMPM’s rate" : "Add AMPM’s rate";
  return (
    <InternalPanel className="md:px-7 md:py-5" testID={`rooms-${block.id}-team`}>
      {ourRate ? (
        <FactRows
          isNarrow
          items={[{ key: "our-rate", label: "We pay", value: ourRateWords(ourRate) }]}
        />
      ) : null}
      {block.notes ? <Text className="text-md">{block.notes}</Text> : null}
      <RowButton
        label={rateWords}
        spoken={`${rateWords} for ${block.category.name}`}
        onPress={onSetOurRate}
        isQuiet
        testID={`rooms-${block.id}-our-rate`}
      />
    </InternalPanel>
  );
}

function Actions({ block, onChange, onGiveBack }: RoomBlockRowProps) {
  const { name } = block.category;
  if (!onChange) return null;
  return (
    <Row gap={2} wrap>
      <RowButton
        label="Change"
        spoken={`Change ${name}`}
        onPress={onChange}
        testID={`rooms-${block.id}-change`}
      />
      <RowButton
        label="Give back"
        spoken={`Give back rooms of ${name}`}
        onPress={roomsKept(block) > 0 ? onGiveBack : undefined}
        testID={`rooms-${block.id}-give-back`}
      />
    </Row>
  );
}

/**
 * Rooms of one kind held at a hotel (TW-55): how far the hotel has gone, how many are left and for which nights, when
 * the rest go back, and what can be done about them; beside it, locked, what only the team reads.
 *
 *   <RoomBlockRow block={block} now={now} onChange={() => setChanging(block)} />
 */
export function RoomBlockRow(props: RoomBlockRowProps) {
  const { block, now } = props;
  const { id, category } = block;
  const markPlace = useLayoutAt("md") ? "trailing" : "below";
  return (
    <View testID={`rooms-${id}`}>
      <Columns ratios={[1.8, 1]} gap={12} stackedGap={4.5} align="start">
        <Stack gap={3.5}>
          <Row gap={4} align="center" justify="between" wrap>
            <Text variant="heading" aria-level={3} className="min-w-36 flex-1 text-xl md:text-2xl">
              {category.name}
            </Text>
            <StatusMark {...statusLook(block)} />
          </Row>
          <FactRows items={factsOf(block, now, markPlace)} />
          <Actions {...props} />
        </Stack>
        <TeamFacts {...props} />
      </Columns>
    </View>
  );
}
