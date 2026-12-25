import { useState } from "react";
import { View } from "react-native";

import {
  GUESTS_PICKED_MAX,
  type GuestCounts,
  type GuestFunction,
  type GuestInvitesInput,
  type GuestListItem,
} from "@ampm/core";
import { Button, Card, Row, Text } from "@ampm/ui";

import { AskGuestsSheet, type AskWay } from "./ask-guests-sheet";
import { guestsMatchingOf } from "./guest-filters";
import { countOfSide } from "./guests.format";
import type { GuestsState, PickedGuests } from "./use-guests-state";

export interface GuestBulkBarProps {
  readonly state: GuestsState;
  readonly projectId: string;
  readonly functions: readonly GuestFunction[];
  readonly counts: GuestCounts | undefined;
  /** The guests on screen, for "Pick the 50 shown". */
  readonly shown: readonly GuestListItem[];
}

interface PickedProps {
  readonly picked: PickedGuests;
  readonly everyone: number;
  readonly shown: readonly GuestListItem[];
  readonly onPick: (picked: PickedGuests) => void;
}

/** How many are picked, and the ways to pick those on screen, or everyone the list is narrowed to. */
function Picked({ picked, everyone, shown, onPick }: PickedProps) {
  const all = shown.slice(0, GUESTS_PICKED_MAX).map(({ id }) => id);
  const hasMore = everyone > all.length;
  const isEveryone = picked === "everyone";
  const count = isEveryone ? everyone : picked.length;
  return (
    <View className="min-w-40 flex-1">
      <Text weight="bold" testID="guests-bulk-count">
        {count === 0 ? "Pick the guests" : `${count} picked`}
      </Text>
      <Row gap={2} wrap>
        {count === 0 ? (
          <Button variant="ghost" size="sm" onPress={() => onPick(all)} testID="guests-bulk-shown">
            {`Pick the ${all.length} shown`}
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onPress={() => onPick([])} testID="guests-bulk-none">
            Pick none
          </Button>
        )}
        {hasMore && !isEveryone ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => onPick("everyone")}
            testID="guests-bulk-everyone"
          >
            {`Pick all ${everyone}`}
          </Button>
        ) : null}
      </Row>
    </View>
  );
}

/** Whom a change is about: those picked one by one, or everyone the list is narrowed to. */
function whoIsPicked({ picked, filters, search, side }: GuestsState) {
  if (picked !== "everyone") return { guestIds: [...(picked ?? [])] };
  const matching: GuestInvitesInput["matching"] = {
    ...guestsMatchingOf(filters, search),
    ...(side ? { side } : {}),
  };
  return { matching };
}

interface AskButtonsProps {
  readonly isReady: boolean;
  readonly onAsk: (way: AskWay) => void;
}

function AskButtons({ isReady, onAsk }: AskButtonsProps) {
  return (
    <>
      <Button size="sm" disabled={!isReady} onPress={() => onAsk("invite")} testID="guests-ask">
        Ask to functions
      </Button>
      <Button
        variant="secondary"
        size="sm"
        disabled={!isReady}
        onPress={() => onAsk("takeOff")}
        testID="guests-take-off"
      >
        Take off functions
      </Button>
    </>
  );
}

/**
 * What can be done to many guests at once (TW-50, AC-23.3): ask those picked to functions, or take them off.
 *
 *   <GuestBulkBar state={state} projectId={id} functions={functions} counts={counts} shown={guests.items} />
 */
export function GuestBulkBar({ state, projectId, functions, counts, shown }: GuestBulkBarProps) {
  const [way, setWay] = useState<AskWay | null>(null);
  const picked = state.picked ?? [];
  const everyone = countOfSide(counts, state.side) ?? shown.length;
  const count = picked === "everyone" ? everyone : picked.length;
  const isTooMany = picked !== "everyone" && picked.length > GUESTS_PICKED_MAX;
  const isReady = count > 0 && !isTooMany;
  return (
    <Card padding="sm" testID="guests-bulk-bar">
      <Row gap={3} wrap align="center">
        <Picked {...{ picked, everyone, shown }} onPick={state.setPicked} />
        <AskButtons isReady={isReady} onAsk={setWay} />
        <Button variant="ghost" size="sm" onPress={state.stopPicking} testID="guests-bulk-cancel">
          Cancel
        </Button>
      </Row>
      {isTooMany ? (
        <Text tone="alert" className="text-md">
          {`${GUESTS_PICKED_MAX} at most one by one. Narrow the list and pick everyone in it instead.`}
        </Text>
      ) : null}
      <AskGuestsSheet
        projectId={projectId}
        functions={functions}
        way={way}
        who={whoIsPicked(state)}
        count={count}
        onClose={() => setWay(null)}
        onDone={() => {
          setWay(null);
          state.stopPicking();
        }}
      />
    </Card>
  );
}
