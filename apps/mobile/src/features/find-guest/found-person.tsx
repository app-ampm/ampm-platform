import type { ReactNode } from "react";
import { View } from "react-native";

import type { Guest, GuestNeeds } from "@ampm/core";
import { Row, Stack, StatusChip, Text } from "@ampm/ui";

import { guestName, needsWords } from "@/features/guests/guests.format";
import { replyLook } from "@/features/guests/replies.format";

import { eatsWords } from "./find-guest.format";

export interface FoundPersonProps {
  readonly guest: Guest;
  /** What they are allergic to and what helps them; nothing for whoever may not read it. */
  readonly needs: GuestNeeds | undefined;
  /** Lets them in at the function that is on, or says since when they are. */
  readonly door?: ReactNode;
}

/**
 * One of a household that was found (board Team-FindGuest): what they eat, what they need, and whether they come.
 *
 *   <FoundPerson guest={guest} needs={needs} />
 */
export function FoundPerson({ guest, needs, door }: FoundPersonProps) {
  const need = needsWords(needs);
  return (
    <View
      role="listitem"
      className="border-t border-subtle py-3"
      testID={`found-person-${guest.id}`}
    >
      <Row gap={3} justify="between" align="center">
        <View className="min-w-0 flex-1">
          <Text weight="extrabold">{guestName(guest)}</Text>
          <Text tone="muted" className="text-md">
            {eatsWords(guest)}
          </Text>
          {need === null ? null : (
            <Text tone="danger" weight="semibold" className="text-md">
              {need}
            </Text>
          )}
        </View>
        <Stack gap={2} align="end">
          {guest.invitedTo ? <StatusChip size="sm" {...replyLook(guest.invitedTo)} /> : null}
          {door}
        </Stack>
      </Row>
    </View>
  );
}
