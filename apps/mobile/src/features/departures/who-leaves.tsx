import type { LeavingPerson } from "@ampm/core";
import { Button, Checkbox, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import { personWords } from "./departures.format";
import { isHere, type Leaving } from "./leaving";

export interface WhoLeavesProps {
  readonly leaving: Leaving;
  /** Those of them who are ticked, to be said something of together; null while there is nobody to choose among. */
  readonly ticked: readonly LeavingPerson[] | null;
  readonly onTick: (person: LeavingPerson, isTicked: boolean) => void;
  /** Takes back what was said of one; undefined for whoever may not. */
  readonly onTakeBack: ((person: LeavingPerson) => void) | undefined;
}

/** Takes back what somebody said of one of them; what their room says is taken back at the hotel's desk. */
function TakeBack({ person, onPress }: { person: LeavingPerson; onPress: () => void }) {
  return (
    <Button
      variant="link"
      size="sm"
      onPress={onPress}
      accessibilityLabel={`${person.name}: still here`}
      testID={`leaving-back-${person.guestId}`}
    >
      Still here
    </Button>
  );
}

/**
 * Each of a household that goes home: a tick for those still here, and what is known of the others.
 *
 *   <WhoLeaves leaving={leaving} ticked={ticked} onTick={tick} onTakeBack={takeBack} />
 */
export function WhoLeaves({ leaving: { home }, ticked, onTick, onTakeBack }: WhoLeavesProps) {
  const toTick = ticked === null ? [] : home.people.filter(isHere);
  const told = ticked === null ? home.people : home.people.filter((person) => !isHere(person));
  const facts = told.map((person) => ({
    key: person.guestId,
    label: person.name,
    value: personWords(person, home.date),
    trailing:
      onTakeBack && person.by !== null ? (
        <TakeBack person={person} onPress={() => onTakeBack(person)} />
      ) : undefined,
  }));
  return (
    <Stack gap={2.5} testID="leaving-who">
      {toTick.length > 0 ? <Text weight="semibold">Who goes now</Text> : null}
      {toTick.map((person) => (
        <Checkbox
          key={person.guestId}
          label={person.name}
          checked={ticked?.includes(person) ?? false}
          onCheckedChange={(isTicked) => onTick(person, isTicked)}
          testID={`leaving-tick-${person.guestId}`}
        />
      ))}
      <FactRows isStacked items={facts} />
    </Stack>
  );
}
