import { lastingWords, type TravelDirection } from "@ampm/core";
import {
  Button,
  DateInput,
  Grid,
  Input,
  SegmentedControl,
  Select,
  Sheet,
  Stack,
  Text,
  TimeInput,
} from "@ampm/ui";

import { CAR_WAYS, takenWords } from "./cars.format";
import { backWords, lengthsWith, RIDE_LABELS } from "./ride-form";
import { RidePeople } from "./ride-people";
import { useRideForm, type RideForm, type RideFormTarget } from "./use-ride-form";

const NOTES_MAX = 300;
const TWO = { base: 1, md: 2, lg: 2, xl: 2 } as const;
const WAY_OPTIONS = (Object.keys(CAR_WAYS) as TravelDirection[]).map((value) => ({
  value,
  label: CAR_WAYS[value].tab,
}));

interface FieldsProps {
  readonly form: RideForm;
}

/** Which way: only where nobody was pressed, for those of a ride or of a flight go the way they go. */
function Way({ form: { isOfTrip, draft, turn } }: FieldsProps) {
  if (isOfTrip) return null;
  return (
    <SegmentedControl
      accessibilityLabel="Which way"
      options={WAY_OPTIONS}
      value={draft.direction}
      onChange={(way) => turn(way as TravelDirection)}
      fullWidth
      testID="ride-way"
    />
  );
}

function When({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <>
      <Grid columns={TWO} gap={4}>
        <DateInput
          label={RIDE_LABELS.date}
          required
          value={draft.date}
          onChange={(date) => patch({ date })}
          errorText={errors.date}
          ref={fieldRef("date")}
          testID="ride-date"
        />
        <TimeInput
          label={CAR_WAYS[draft.direction].there}
          required
          value={draft.time}
          onChange={(time) => patch({ time })}
          errorText={errors.time}
          ref={fieldRef("time")}
          testID="ride-time"
        />
      </Grid>
      <Select
        label="Away for"
        value={String(draft.minutes)}
        options={lengthsWith(draft.minutes).map((minutes) => ({
          value: String(minutes),
          label: lastingWords(minutes),
        }))}
        onChange={(minutes) => patch({ minutes: Number(minutes) })}
        helpText={backWords(draft)}
        testID="ride-minutes"
      />
    </>
  );
}

function WhichCar({ form: { draft, patch, choices, car, people, errors, fieldRef } }: FieldsProps) {
  return (
    <Select
      label={RIDE_LABELS.carId}
      required
      value={draft.carId}
      options={choices}
      onChange={(carId) => patch({ carId })}
      placeholder="Choose one"
      helpText={car ? `${takenWords(people, car)} taken` : undefined}
      errorText={errors.carId}
      ref={fieldRef("carId")}
      testID="ride-car"
    />
  );
}

/**
 * Send a car for some guests, or change that (TW-56, D-389): who goes, when, for how long and in which car.
 *
 *   <RideFormSheet {...{ projectId, journeys, cars, target }} onClose={close} />
 */
export function RideFormSheet(props: RideFormTarget) {
  const form = useRideForm(props);
  const { ride, draft, patch } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={ride ? "Change this pickup" : "Add a pickup"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="ride-save">
          Save
        </Button>
      }
      testID="ride-form-sheet"
    >
      <Stack gap={4}>
        <Way form={form} />
        <RidePeople form={form} />
        <When form={form} />
        <WhichCar form={form} />
        <Input
          label="Notes"
          multiline
          value={draft.notes}
          onChangeText={(notes) => patch({ notes })}
          placeholder="e.g. Hold a sign that says Rao"
          helpText="The driver reads them on the printed sheet"
          maxLength={NOTES_MAX}
          testID="ride-notes"
        />
        {ride ? (
          <Text className="text-md">Saving says that you looked at everybody in it.</Text>
        ) : null}
      </Stack>
    </Sheet>
  );
}
