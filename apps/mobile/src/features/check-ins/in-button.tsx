import { Pressable } from "react-native";

import type { FunctionCheckIns } from "@ampm/core";
import { Button, cn, focusRingStyles, pressableRowStyles, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { guestName } from "@/features/guests/guests.format";

import { inSince, insideOf, type DoorGuest } from "./check-ins.format";
import type { CheckInPress } from "./use-check-in";

export interface InButtonProps {
  readonly guest: DoorGuest;
  readonly entry: FunctionCheckIns;
  /** Null for whoever only reads it, and before the function's own day. */
  readonly press: CheckInPress | null;
  /** Asks before somebody who is in is taken out again. */
  readonly onTakeBack: (guest: DoorGuest) => void;
  /** Letting this one in is what the page is for just now, so theirs is the gold button. */
  readonly isMain?: boolean | undefined;
  /** What the test IDs begin with, where somebody stands on the page twice. */
  readonly testPrefix?: string | undefined;
}

interface TakeBackProps {
  readonly since: string;
  readonly name: string;
  readonly isPending: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}

/** Since when they are in, and the way back under it, as one press of 56 (ADoorCheck). */
function TakeBack({ since, name, isPending, onPress, testID }: TakeBackProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${since}. Take it back`}
      aria-busy={isPending}
      disabled={isPending}
      onPress={onPress}
      className={cn(
        "min-h-14 shrink-0 items-end justify-center gap-0.5 rounded px-1",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={testID}
    >
      <StatusMark tone="success" label={since} />
      <Text tone="muted" className="text-sm">
        Take it back
      </Text>
    </Pressable>
  );
}

/**
 * At the end of a guest's row: let them in, or since when they are.
 *
 *   <InButton {...{ guest, entry, press }} onTakeBack={setAsked} />
 */
export function InButton(props: InButtonProps) {
  const { guest, entry, press, onTakeBack, isMain = false, testPrefix = "" } = props;
  const inside = insideOf(entry, guest.id);
  if (!press) return inside ? <StatusMark tone="success" label={inSince(inside)} /> : null;
  const isPending = press.pending.includes(guest.id);
  const name = guestName(guest);
  if (inside) {
    return (
      <TakeBack
        {...{ name, isPending }}
        since={inSince(inside)}
        onPress={() => onTakeBack(guest)}
        testID={`${testPrefix}in-${guest.id}`}
      />
    );
  }
  return (
    <Button
      size="lg"
      variant={isMain ? "primary" : "link"}
      loading={isPending}
      onPress={() => press.letIn([guest])}
      accessibilityLabel={`Check in ${name}`}
      className="self-center"
      testID={`${testPrefix}check-in-${guest.id}`}
    >
      Check in
    </Button>
  );
}
