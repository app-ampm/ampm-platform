import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type { CheckInGuest, CheckInHome, FunctionCheckIns } from "@ampm/core";
import { Button } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { foodWords, guestName } from "@/features/guests/guests.format";

import {
  homeInWords,
  homeLine,
  homePressWords,
  peopleLine,
  replyNote,
  standingLine,
} from "./check-ins.format";
import { DoorRow } from "./door-row";
import { HomeDoor } from "./home-door";
import { useHomeDoor, type HomeDoorParts } from "./use-home-door";

interface GuestRowProps {
  readonly guest: CheckInGuest;
  readonly functionId: string;
  readonly button: ReactNode;
}

function GuestRow({ guest, functionId, button }: GuestRowProps) {
  return (
    <DoorRow
      isInner
      title={guestName(guest)}
      detail={foodWords(guest) ?? undefined}
      standing={replyNote(guest, functionId) ?? undefined}
      trailing={button}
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

/** One press for all of a household who are still to come, or how many of them are in. */
function HomeEnd({ home, entry, door }: HomeAtDoorProps & { readonly door: HomeDoorParts }) {
  const { press, together } = door;
  if (!press || together.length === 0) {
    const inWords = homeInWords(home, entry);
    return inWords ? <StatusMark tone="success" label={inWords} /> : null;
  }
  const words = homePressWords(together, home.guests.length === 1);
  return (
    <Button
      size="lg"
      variant="link"
      loading={press.pending.length > 0}
      onPress={() => press.letIn(together)}
      accessibilityLabel={`${home.name}: ${words}`}
      className="self-center"
      testID={`check-in-all-${home.id}`}
    >
      {words}
    </Button>
  );
}

/** A household in one row; its words open who is in it, for when only some of them come. */
function FoldedHome(props: HomeAtDoorProps) {
  const { projectId, home, entry, canMark } = props;
  const { guests } = home;
  const [isOpen, setOpen] = useState(false);
  const door = useHomeDoor({ projectId, entry, guests, canMark });
  const functionId = entry.function.id;
  const isPartlyIn = door.together.length > 0 ? homeInWords(home, entry) : null;
  const standing = [isPartlyIn, standingLine(home, functionId)].filter(Boolean).join(". ");
  return (
    <>
      <DoorRow
        title={home.name}
        detail={isOpen ? homeLine(home) : peopleLine(guests)}
        standing={isOpen ? undefined : standing}
        trailing={<HomeEnd {...props} door={door} />}
        onPress={() => setOpen(!isOpen)}
        isOpen={isOpen}
        testID={`home-row-${home.id}`}
      />
      {isOpen
        ? guests.map((guest) => (
            <GuestRow key={guest.id} {...{ guest, functionId }} button={door.buttonOf(guest)} />
          ))
        : null}
      {door.sheet}
    </>
  );
}

/** The one household there is, with all of its people and one button for them. */
function OnlyHome({ projectId, home, entry, canMark }: HomeAtDoorProps) {
  const { guests } = home;
  const functionId = entry.function.id;
  return (
    <>
      <DoorRow title={home.name} detail={homeLine(home)} />
      <HomeDoor {...{ projectId, entry, home, guests, canMark }} isMain>
        {(buttonOf) => (
          <View className="mb-4 border-b border-subtle">
            {guests.map((guest) => (
              <GuestRow key={guest.id} {...{ guest, functionId }} button={buttonOf(guest)} />
            ))}
          </View>
        )}
      </HomeDoor>
    </>
  );
}

/** A household of one: whose it is, who that is, and the press for them. */
function HomeOfOne({ projectId, home, entry, canMark, isOnly }: HomeAtDoorProps) {
  const { guests } = home;
  const door = useHomeDoor({ projectId, entry, guests, canMark });
  const [guest] = guests;
  if (!guest) return null;
  return (
    <>
      <DoorRow
        title={home.name}
        detail={peopleLine(guests)}
        standing={replyNote(guest, entry.function.id) ?? undefined}
        trailing={door.buttonOf(guest, { isMain: isOnly })}
        testID={`at-door-${guest.id}`}
      />
      {door.sheet}
    </>
  );
}

/**
 * A household at the door of a function (ADoorCheck, D-422): who is in it, what they eat and answered, and one press for all
 * of them. When it is the only one there, or once it is opened, each of them has a press of their own.
 *
 *   <HomeAtDoor {...{ projectId, home, entry }} canMark isOnly={homes.length === 1} />
 */
export function HomeAtDoor(props: HomeAtDoorProps) {
  const { home, isOnly } = props;
  const Look = home.guests.length === 1 ? HomeOfOne : isOnly ? OnlyHome : FoldedHome;
  return (
    <View testID={`home-${home.id}`}>
      <Look {...props} />
    </View>
  );
}
