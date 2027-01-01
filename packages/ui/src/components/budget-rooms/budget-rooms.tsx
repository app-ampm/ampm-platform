import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Svg, { Path } from "react-native-svg";

import { colors } from "@ampm/tokens";

import { cn } from "../../lib/cn";
import { Text } from "../text";
import { hatching, planRooms, type BudgetRoom, type DrawnRoom } from "./budget-rooms.layout";
import {
  budgetPlanStyles,
  budgetRoomStyles,
  roomKeyStyles,
  roomWordsStyles,
} from "./budget-rooms.styles";

/** Between two lines of the hatching, across: in a room, and in the key's small square. */
const APART = { room: 10, key: 5 } as const;
const KEY = 12;

function Hatching({
  width,
  height,
  apart,
}: {
  readonly width: number;
  readonly height: number;
  readonly apart: number;
}) {
  return (
    <Svg width={width} height={height}>
      <Path d={hatching(width, height, apart)} stroke={colors.strong.dark} strokeWidth={1.5} />
    </Svg>
  );
}

const asPercent = (part: number) => `${Math.round(part * 100)}%` as const;

interface RoomProps {
  readonly drawn: DrawnRoom<BudgetRoom>;
  readonly formatAmount: (amount: number) => string;
}

function RoomWords({ drawn, formatAmount }: RoomProps) {
  const { room, words, paidShare } = drawn;
  if (words === "none") return null;
  const className = words === "small" ? "text-xs" : "text-sm";
  const hasPaid = words === "full" && room.paid !== undefined && paidShare > 0;
  return (
    <View className={roomWordsStyles({ words })}>
      <Text
        tone="primary"
        weight="semibold"
        className={cn(className, words === "line" && "min-w-0 shrink")}
        numberOfLines={words === "full" ? 2 : 1}
      >
        {room.name}
      </Text>
      <Text tone="primary" className={cn(className, "shrink-0")} numberOfLines={1}>
        {formatAmount(room.planned)}
      </Text>
      {hasPaid ? (
        <Text tone="accent" className={className} numberOfLines={1}>
          {`${asPercent(paidShare)} paid`}
        </Text>
      ) : null}
    </View>
  );
}

/** One part of the budget: its words, and under them how much of it is approved and paid, from the floor up. */
function Room({ drawn, formatAmount }: RoomProps) {
  const { left, top, width, height, approvedShare, paidShare } = drawn;
  return (
    <View className={budgetRoomStyles} style={{ left, top, width, height }}>
      <RoomWords drawn={drawn} formatAmount={formatAmount} />
      <View className="min-h-0 flex-1 overflow-hidden">
        <View
          className="absolute inset-x-0 bottom-0 overflow-hidden bg-surface-inset"
          style={{ height: asPercent(approvedShare) }}
          testID={`budget-room-${drawn.room.id}-approved`}
        >
          {approvedShare > 0 ? <Hatching width={width} height={height} apart={APART.room} /> : null}
        </View>
        <View
          className="absolute inset-x-0 bottom-0 bg-brand"
          style={{ height: asPercent(paidShare) }}
          testID={`budget-room-${drawn.room.id}-paid`}
        />
      </View>
    </View>
  );
}

export interface BudgetRoomsProps {
  /** The parts of the budget, in any order: the largest is drawn first. One with nothing planned has no room. */
  readonly rooms: readonly BudgetRoom[];
  /** Writes an amount in the money the rooms are counted in: `(paise) => formatAmount(clientAmount(paise))`. */
  readonly formatAmount: (amount: number) => string;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * A budget as the plan of a house (ABudget, AFinance): each part is a room, its area what is planned, hatched from the
 * floor as far as it is approved and gold as far as it is paid. The drawing says nothing to a screen reader, and a
 * small room drops its words: a table or list with the same figures ALWAYS stands under it.
 *
 *   <BudgetRooms
 *     rooms={[{ id: "venue", name: "Venue and rooms", planned: 5630000, approved: 5630000, paid: 4000000 }]}
 *     formatAmount={(rupees) => formatAmount(clientAmount(rupees * 100))}
 *   />
 */
export function BudgetRooms({ rooms, formatAmount, className, testID }: BudgetRoomsProps) {
  // Inside its walls: the drawing waits for the first measure, as no guess at it would stay.
  const [inside, setInside] = useState({ width: 0, height: 0 });
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setInside({ width: Math.floor(layout.width), height: Math.floor(layout.height) });
  if (!rooms.some(({ planned }) => planned > 0)) return null;
  return (
    <View
      className={cn(budgetPlanStyles, className)}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      <View className="absolute inset-0" onLayout={onLayout} testID={testID && `${testID}-inside`}>
        {planRooms(rooms, inside).map((drawn) => (
          <Room key={drawn.room.id} drawn={drawn} formatAmount={formatAmount} />
        ))}
      </View>
    </View>
  );
}

export interface BudgetRoomsKeyProps {
  /** Whether what is paid of each room is known: without it there is no gold to explain. */
  readonly hasPaid: boolean;
  readonly className?: string | undefined;
}

/** What gold, lines and an empty floor mean, beside the plan's title or under it. */
export function BudgetRoomsKey({ hasPaid, className }: BudgetRoomsKeyProps) {
  const kinds = [
    ...(hasPaid ? [{ kind: "paid", label: "Paid" } as const] : []),
    { kind: "approved", label: hasPaid ? "Approved, not paid" : "Approved" } as const,
    { kind: "open", label: "Not approved yet" } as const,
  ];
  return (
    <View
      className={cn("flex-row flex-wrap items-center gap-x-6 gap-y-2", className)}
      testID="budget-rooms-key"
    >
      {kinds.map(({ kind, label }) => (
        <View key={kind} className="flex-row items-center gap-2.5">
          <View className={roomKeyStyles({ kind })} aria-hidden>
            {kind === "approved" ? <Hatching width={KEY} height={KEY} apart={APART.key} /> : null}
          </View>
          <Text variant="bodySmall" className="lg:text-sm">
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}
