import type { ReactNode } from "react";

import type { CheckInGuest, CheckInHome, FunctionCheckIns } from "@ampm/core";
import { Card, Text } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { foodWords, guestName } from "@/features/guests/guests.format";

import { homeLine, replyNote } from "./check-ins.format";
import { HomeDoor } from "./home-door";

interface GuestRowProps {
  readonly guest: CheckInGuest;
  readonly functionId: string;
  readonly button: ReactNode;
  readonly isFirst: boolean;
}

function GuestRow({ guest, functionId, button, isFirst }: GuestRowProps) {
  const name = guestName(guest);
  const food = foodWords(guest) ?? undefined;
  const reply = replyNote(guest, functionId) ?? undefined;
  return (
    <PhoneRow
      title={name}
      detail={food}
      standing={reply}
      trailing={button}
      hasButtons
      label={[name, food, reply].filter(Boolean).join(", ")}
      isFirst={isFirst}
      testID={`at-door-${guest.id}`}
    />
  );
}

export interface HomeAtDoorProps {
  readonly projectId: string;
  readonly home: CheckInHome;
  readonly entry: FunctionCheckIns;
  readonly canMark: boolean;
  /** The only household on the page, so letting all of it in is what the page is for. */
  readonly isOnly: boolean;
}

/**
 * A household at the door of a function: who is in it, what each eats and answered, and one press for each or for all of them
 * (board Team-FindGuest, D-422).
 *
 *   <HomeAtDoor {...{ projectId, home, entry }} canMark isOnly={homes.length === 1} />
 */
export function HomeAtDoor({ projectId, home, entry, canMark, isOnly }: HomeAtDoorProps) {
  const { guests } = home;
  return (
    <Card tone="paper" className="gap-2 rounded-2xl p-4.5" testID={`home-${home.id}`}>
      <Text variant="heading" accessibilityRole="header" className="text-xl">
        {home.name}
      </Text>
      <Text tone="muted" className="text-md">
        {homeLine(home)}
      </Text>
      <HomeDoor {...{ projectId, entry, home, guests, canMark }} isMain={isOnly}>
        {(buttonOf) => (
          <RowList>
            {guests.map((guest, index) => (
              <GuestRow
                key={guest.id}
                guest={guest}
                functionId={entry.function.id}
                button={buttonOf(guest)}
                isFirst={index === 0}
              />
            ))}
          </RowList>
        )}
      </HomeDoor>
    </Card>
  );
}
