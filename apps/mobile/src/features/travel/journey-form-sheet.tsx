import { TRAVEL_MODE_WORDS, type Journey, type TravelMode, type Traveller } from "@ampm/core";
import {
  Button,
  Checkbox,
  DateInput,
  Grid,
  Input,
  SectionError,
  SegmentedControl,
  Sheet,
  Skeleton,
  Stack,
  Text,
  TimeInput,
} from "@ampm/ui";

import { standingWords } from "@/features/rooming/rooming.format";

import { WAYS } from "./travel.format";
import { useJourneyForm, type JourneyForm, type JourneyFormTarget } from "./use-journey-form";

const NUMBER_MAX = 20;
const PLACE_MAX = 80;
const NOTES_MAX = 500;
const TWO = { base: 1, md: 2, lg: 2, xl: 2 } as const;
const MODES = (Object.keys(TRAVEL_MODE_WORDS) as TravelMode[]).map((value) => ({
  value,
  label: TRAVEL_MODE_WORDS[value],
}));

interface FieldsProps {
  readonly form: JourneyForm;
}

/** What to know of somebody before they are ticked: that they do not come, or that they leave another journey. */
function personLine(person: Traveller, other: string | undefined): string | undefined {
  return other ? `On another one now: ${other}` : (standingWords(person) ?? undefined);
}

function Who({ form }: FieldsProps) {
  const { shown, people, others, draft, toggle, words, errors, fieldRef } = form;
  return (
    <Stack gap={1} role="group" aria-label={words.guestIds}>
      <Text weight="extrabold">{shown?.household.name}</Text>
      {people.map((person, at) => (
        <Checkbox
          key={person.guestId}
          label={person.name}
          description={personLine(person, others.get(person.guestId))}
          checked={draft.guestIds.includes(person.guestId)}
          onCheckedChange={(isOn) => toggle(person.guestId, isOn)}
          ref={at === 0 ? fieldRef("guestIds") : undefined}
          errorText={at === people.length - 1 ? errors.guestIds : undefined}
          testID={`journey-who-${person.guestId}`}
        />
      ))}
    </Stack>
  );
}

function Mode({ form: { direction, draft, patch } }: FieldsProps) {
  return (
    <SegmentedControl
      accessibilityLabel={WAYS[direction].how}
      options={MODES}
      value={draft.mode}
      onChange={(mode) => patch({ mode: mode as TravelMode })}
      fullWidth
      testID="journey-mode"
    />
  );
}

/** Its number and where it goes; a drive has only where they come from, or go to. */
function Way({ form: { draft, patch, words } }: FieldsProps) {
  const city = (
    <Input
      label={words.city}
      value={draft.city}
      onChangeText={(next) => patch({ city: next })}
      placeholder="e.g. Mumbai"
      maxLength={PLACE_MAX}
      testID="journey-city"
    />
  );
  if (draft.mode === "road") return city;
  return (
    <>
      <Grid columns={TWO} gap={4}>
        <Input
          label={words.number}
          value={draft.number}
          onChangeText={(number) => patch({ number })}
          placeholder={draft.mode === "flight" ? "e.g. 6E 2131" : "e.g. 12963"}
          autoCapitalize="characters"
          maxLength={NUMBER_MAX}
          testID="journey-number"
        />
        {city}
      </Grid>
      <Input
        label={words.station}
        value={draft.station}
        onChangeText={(station) => patch({ station })}
        placeholder="e.g. Udaipur"
        maxLength={PLACE_MAX}
        testID="journey-station"
      />
    </>
  );
}

function When({ form: { draft, patch, words, errors, fieldRef } }: FieldsProps) {
  return (
    <Grid columns={TWO} gap={4}>
      <DateInput
        label={words.date}
        required
        value={draft.date}
        onChange={(date) => patch({ date })}
        errorText={errors.date}
        ref={fieldRef("date")}
        testID="journey-date"
      />
      <TimeInput
        label={words.time}
        value={draft.time}
        onChange={(time) => patch({ time })}
        helpText="Leave it empty until they know"
        errorText={errors.time}
        ref={fieldRef("time")}
        testID="journey-time"
      />
    </Grid>
  );
}

function Rest({ form: { draft, patch, words } }: FieldsProps) {
  return (
    <>
      <Checkbox
        label={words.needsPickup}
        checked={draft.needsPickup}
        onCheckedChange={(needsPickup) => patch({ needsPickup })}
        testID="journey-pickup"
      />
      <Input
        label="Notes"
        multiline
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        placeholder="e.g. Six suitcases"
        helpText="Only the team reads them"
        maxLength={NOTES_MAX}
        testID="journey-notes"
      />
    </>
  );
}

function Fields({ form }: FieldsProps) {
  const { home, isReady } = form;
  if (home.isError && !isReady) {
    return (
      <SectionError title="The household" error={home.error} onRetry={() => void home.refetch()} />
    );
  }
  if (!isReady && form.people.length === 0) {
    return <Skeleton className="h-80 w-full rounded-xl" testID="journey-loading" />;
  }
  return (
    <Stack gap={4}>
      <Who form={form} />
      <Mode form={form} />
      <Way form={form} />
      <When form={form} />
      <Rest form={form} />
    </Stack>
  );
}

export interface JourneyFormSheetProps extends JourneyFormTarget {
  /** Asks before one is called off; left out where that is offered elsewhere. */
  readonly onCallOff: (journey: Journey) => void;
}

/**
 * Write down how a household comes or goes home, or change it (TW-56, D-386): who of it travels, on what, and when.
 *
 *   <JourneyFormSheet projectId={projectId} target={target} onClose={close} onCallOff={ask} />
 */
export function JourneyFormSheet({ onCallOff, ...props }: JourneyFormSheetProps) {
  const form = useJourneyForm(props);
  const journey = form.shown?.journey;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={WAYS[form.direction].how}
      footer={
        <Stack gap={2}>
          <Button
            fullWidth
            loading={form.isPending}
            disabled={!form.isReady}
            onPress={form.submit}
            testID="journey-save"
          >
            Save
          </Button>
          {journey ? (
            <Button
              variant="link"
              size="sm"
              className="self-center"
              onPress={() => onCallOff(journey)}
              testID="journey-call-off"
            >
              They don’t travel like this any more
            </Button>
          ) : null}
        </Stack>
      }
      testID="journey-sheet"
    >
      <Fields form={form} />
    </Sheet>
  );
}
