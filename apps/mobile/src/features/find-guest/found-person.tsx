import type { ReactNode } from "react";
import { View } from "react-native";

import type { Guest } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { guestName } from "@/features/guests/guests.format";
import { replyLook } from "@/features/guests/replies.format";

import { eatsWords } from "./find-guest.format";

export interface FoundPersonProps {
  readonly guest: Guest;
  /** Lets them in at the function that is on, or says since when they are. */
  readonly door?: ReactNode;
}

/**
 * One of a household that was found, a row of its list: what they eat, and whether they come.
 *
 *   <FoundPerson guest={guest} />
 */
export function FoundPerson({ guest, door }: FoundPersonProps) {
  return (
    <View
      className="flex-row items-center gap-3 border-t border-subtle py-3"
      testID={`found-person-${guest.id}`}
    >
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {guestName(guest)}
        </Text>
        <Text className="text-sm">{eatsWords(guest)}</Text>
      </View>
      <Stack gap={2} align="end">
        {guest.invitedTo ? <StatusMark {...replyLook(guest.invitedTo)} /> : null}
        {door ? <Row justify="end">{door}</Row> : null}
      </Stack>
    </View>
  );
}
