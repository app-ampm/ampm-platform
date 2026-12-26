import { View } from "react-native";

import { roomsKept, type Money, type RoomBlock } from "@ampm/core";
import { Button, cn, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { InternalHint } from "@/features/hotels-admin/internal-hint";

import {
  familyRateLine,
  keptLine,
  ourRateLine,
  releaseLook,
  sleepsLine,
  statusLook,
  stayLine,
} from "./rooms.format";

export interface RoomBlockRowProps {
  readonly block: RoomBlock;
  /** What AMPM pays for one; left out for whoever may not read it. */
  readonly ourRate?: Money | null | undefined;
  readonly now: Date;
  readonly isFirst: boolean;
  /** Each is left out where the reader may not do it. */
  readonly onChange?: (() => void) | undefined;
  readonly onGiveBack?: (() => void) | undefined;
  readonly onSetOurRate?: (() => void) | undefined;
}

/** What is known of them, a line each: how many, for which nights, for whom and at what price. */
function Facts({ block }: Pick<RoomBlockRowProps, "block">) {
  const sleeps = sleepsLine(block);
  return (
    <View>
      <Text weight="bold">{keptLine(block)}</Text>
      <Text>{stayLine(block)}</Text>
      {sleeps ? <Text tone="muted">{sleeps}</Text> : null}
      {block.familyRate ? <Text tone="muted">{familyRateLine(block.familyRate)}</Text> : null}
    </View>
  );
}

/** What the team alone reads: AMPM's own rate, for those who may, and its notes. */
function TeamFacts({ block, ourRate }: Pick<RoomBlockRowProps, "block" | "ourRate">) {
  if (!ourRate && !block.notes) return null;
  return (
    <Stack gap={1} testID={`rooms-${block.id}-team`}>
      <InternalHint text="Only the team sees this" />
      {ourRate ? <Text>{ourRateLine(ourRate)}</Text> : null}
      {block.notes ? <Text>{block.notes}</Text> : null}
    </Stack>
  );
}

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
      onPress={onPress}
      accessibilityLabel={spoken}
      testID={testID}
    >
      {label}
    </Button>
  );
}

function Actions({ block, ourRate, onChange, onGiveBack, onSetOurRate }: RoomBlockRowProps) {
  const { name } = block.category;
  if (!onChange && !onSetOurRate) return null;
  const rateWords = ourRate ? "Change AMPM’s rate" : "Add AMPM’s rate";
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
      <RowButton
        label={rateWords}
        spoken={`${rateWords} for ${name}`}
        onPress={onSetOurRate}
        isQuiet
        testID={`rooms-${block.id}-our-rate`}
      />
    </Row>
  );
}

/**
 * Rooms of one kind held at a hotel (TW-55): how far the hotel has gone, how many are left and for which nights, when
 * the rest go back, and what can be done about them.
 *
 *   <RoomBlockRow block={block} now={now} isFirst onChange={() => setChanging(block)} />
 */
export function RoomBlockRow(props: RoomBlockRowProps) {
  const { block, ourRate, now, isFirst } = props;
  const status = statusLook(block);
  const release = block.release && releaseLook(block.release, now);
  return (
    <Stack
      gap={3}
      className={cn("py-3.5", isFirst ? "pt-0.5" : "border-t border-subtle")}
      testID={`rooms-${block.id}`}
    >
      <Stack gap={1.5}>
        <Text weight="extrabold" className="text-lg">
          {block.category.name}
        </Text>
        <Row gap={2} wrap>
          <StatusChip label={status.label} tone={status.tone} />
          {release ? (
            <StatusChip label={release.label} tone={release.tone} icon="calendar" wraps />
          ) : null}
        </Row>
      </Stack>
      <Facts block={block} />
      <TeamFacts block={block} ourRate={ourRate} />
      <Actions {...props} />
    </Stack>
  );
}
