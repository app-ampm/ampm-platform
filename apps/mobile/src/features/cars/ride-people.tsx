import { useState } from "react";

import { Button, Checkbox, Row, Stack, Text } from "@ampm/ui";

import { RIDE_LABELS } from "./ride-form";
import { byHome, type PickedHome } from "./riders-to-pick";
import type { RideForm } from "./use-ride-form";

interface HomeProps {
  readonly home: PickedHome;
  readonly form: RideForm;
  /** The first of them takes the focus, and says what is wrong, when nobody is ticked. */
  readonly isFirst: boolean;
}

interface WholeProps extends HomeProps {
  /** Those of them who are ticked, by id. */
  readonly on: readonly string[];
  readonly onSplit: (() => void) | undefined;
}

/** Who of them it is, what they are on, and the car they would leave. */
function homeLine({ people, journey }: PickedHome): string {
  const cars = [...new Set(people.map(({ inCar }) => inCar))];
  const names = people.map(({ name }) => name).join(", ");
  const own = cars.length === 1 ? cars[0] : null;
  return [names, journey ?? "No journey written down any more", own && `In ${own} now`]
    .filter(Boolean)
    .join(". ");
}

/** The whole household, with the way to send only some of them. */
function Whole({ home, form, isFirst, on, onSplit }: WholeProps) {
  const { household, people, key } = home;
  const ids = people.map(({ guestId }) => guestId);
  const count =
    on.length > 0 && on.length < ids.length ? `${on.length} of ${ids.length}` : ids.length;
  return (
    <Row gap={2} align="center">
      <Checkbox
        className="min-w-0 flex-1"
        label={`${household.name}, ${count}`}
        description={homeLine(home)}
        checked={on.length === ids.length}
        onCheckedChange={(isOn) => form.toggle(ids, isOn)}
        ref={isFirst ? form.fieldRef("guestIds") : undefined}
        errorText={isFirst ? form.errors.guestIds : undefined}
        testID={`ride-pick-${key}`}
      />
      {onSplit ? (
        <Button
          variant="link"
          size="sm"
          onPress={onSplit}
          accessibilityLabel={`Only some of ${household.name}`}
          testID={`ride-split-${key}`}
        >
          Only some
        </Button>
      ) : null}
    </Row>
  );
}

/** One household on one flight, ticked together; one by one once only some of them go. */
function Home(props: HomeProps) {
  const { draft, toggle } = props.form;
  const [isSplit, setIsSplit] = useState(false);
  const { household, people } = props.home;
  const on = people.map(({ guestId }) => guestId).filter((id) => draft.guestIds.includes(id));
  const isTicked = on.length > 0 && people.length > 1;
  const showsEach = isTicked && (isSplit || on.length < people.length);
  return (
    <Stack gap={0} testID={`ride-home-${household.id}`}>
      <Whole
        {...{ ...props, on }}
        onSplit={isTicked && !showsEach ? () => setIsSplit(true) : undefined}
      />
      {(showsEach ? people : []).map(({ guestId, name, inCar }) => (
        <Checkbox
          key={guestId}
          className="pl-9"
          label={name}
          description={inCar ? `In ${inCar} now` : undefined}
          checked={on.includes(guestId)}
          onCheckedChange={(isOn) => toggle([guestId], isOn)}
          testID={`ride-pick-${guestId}`}
        />
      ))}
    </Stack>
  );
}

/**
 * Whom a car is sent for, by household and what they are on (D-389); those who have none yet come first.
 *
 *   <RidePeople form={form} />
 */
export function RidePeople({ form }: { readonly form: RideForm }) {
  const { picks, draft } = form;
  if (picks.length === 0) {
    return (
      <Text className="text-md" testID="ride-nobody">
        {draft.direction === "arrival"
          ? "Everybody who asked to be met that day has a car."
          : "Everybody who asked to be taken that day has a car."}
      </Text>
    );
  }
  return (
    <Stack gap={1} role="group" aria-label={RIDE_LABELS.guestIds}>
      <Text weight="semibold">{RIDE_LABELS.guestIds}</Text>
      {byHome(picks).map((home, at) => (
        <Home key={home.key} {...{ home, form }} isFirst={at === 0} />
      ))}
    </Stack>
  );
}
