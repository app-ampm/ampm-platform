import type { WeddingRoster } from "@ampm/core";
import {
  Button,
  Callout,
  DateInput,
  Grid,
  Input,
  Select,
  Sheet,
  Stack,
  Text,
  TimeInput,
} from "@ampm/ui";

import { placeOptions } from "@/features/wedding-day/place-choice";

import { isPastMidnight, personOptions, ROLE_OPTIONS, SHIFT_LABELS as LABELS } from "./roster-form";
import { placeOf } from "./roster.format";
import { useShiftForm, type RosterShiftProps, type ShiftForm } from "./use-shift-form";

const NOTES_MAX = 1000;
const SEARCH_FROM = 8;
const TWO = { base: 2, md: 2, lg: 2 } as const;

interface PartProps {
  readonly form: ShiftForm;
  readonly roster: WeddingRoster;
}

function WhoAndWhere({ form, roster }: PartProps) {
  const { shift, draft, patch, choosePlace, errors, fieldRef } = form;
  const people = personOptions(roster.people, shift);
  return (
    <>
      <Select
        label={LABELS.userId}
        required
        placeholder="Choose somebody of the team"
        value={draft.userId}
        options={people}
        onChange={(userId) => patch({ userId })}
        errorText={errors.userId}
        searchable={people.length > SEARCH_FROM}
        searchLabel="Find somebody"
        ref={fieldRef("userId")}
        testID="shift-who"
      />
      <Select
        label="Where"
        value={draft.place}
        options={placeOptions(roster.functions)}
        onChange={choosePlace}
        testID="shift-place"
      />
      <Select
        label="What for"
        value={draft.role}
        options={ROLE_OPTIONS}
        onChange={(role) => patch({ role })}
        testID="shift-role"
      />
    </>
  );
}

function When({ form }: { readonly form: ShiftForm }) {
  const { draft, patch, errors, fieldRef, warning } = form;
  return (
    <Stack gap={4}>
      <DateInput
        label={LABELS.day}
        required
        value={draft.day}
        onChange={(day) => patch({ day })}
        errorText={errors.day}
        ref={fieldRef("day")}
        testID="shift-day"
      />
      <Grid columns={TWO} gap={3}>
        <TimeInput
          label={LABELS.from}
          required
          value={draft.from}
          onChange={(from) => patch({ from })}
          errorText={errors.from}
          ref={fieldRef("from")}
          testID="shift-from"
        />
        <TimeInput
          label={LABELS.until}
          required
          value={draft.until}
          onChange={(until) => patch({ until })}
          errorText={errors.until}
          ref={fieldRef("until")}
          testID="shift-until"
        />
      </Grid>
      {isPastMidnight(draft) ? <Text tone="muted">Until the morning after.</Text> : null}
      {warning ? (
        <Callout kind="warning" title={warning.title} testID="shift-warning">
          {warning.text}
        </Callout>
      ) : null}
    </Stack>
  );
}

function FormFooter({ form }: { readonly form: ShiftForm }) {
  const { shift, isPending, submit, ask } = form;
  return (
    <Stack gap={2}>
      <Button fullWidth loading={isPending} onPress={submit} testID="roster-shift-save">
        {shift ? "Save" : "Put them on it"}
      </Button>
      {shift ? (
        <Button fullWidth variant="ghost" onPress={ask} testID="roster-shift-off">
          Take them off
        </Button>
      ) : null}
    </Stack>
  );
}

/** Asked in the sheet itself: a second sheet over the first would close with it on an iPhone (D-398). */
function AskFooter({ form }: { readonly form: ShiftForm }) {
  return (
    <Stack gap={2}>
      <Button
        fullWidth
        variant="destructive"
        loading={form.isMoving}
        onPress={form.takeOff}
        testID="roster-shift-off-yes"
      >
        Take them off
      </Button>
      <Button fullWidth variant="ghost" onPress={form.keep} testID="roster-shift-off-no">
        Keep them on it
      </Button>
    </Stack>
  );
}

const ASK = "They were sent these times, and hear that they are off when you send everyone theirs.";
const ASK_UNSENT = "They were not sent this yet, so they never hear of it.";

function titleOf({ shift, step }: ShiftForm, { functions }: WeddingRoster): string {
  if (!shift) return "Put somebody on the roster";
  if (step === "form") return `${shift.person.name}’s shift`;
  const place = placeOf(shift, functions);
  return step === "ask"
    ? `Take ${shift.person.name} off ${place}?`
    : `${shift.person.name} is off ${place}`;
}

function Body({ form, roster }: PartProps) {
  if (form.step === "off") {
    return <Text>They hear of it when you send everyone their times.</Text>;
  }
  if (form.step === "ask") {
    return <Text>{form.shift?.status === "planned" ? ASK_UNSENT : ASK}</Text>;
  }
  return (
    <Stack gap={4}>
      <WhoAndWhere form={form} roster={roster} />
      <When form={form} />
      <Input
        label="Notes for them"
        multiline
        placeholder="e.g. Flowers come at six"
        value={form.draft.notes}
        onChangeText={(notes) => form.patch({ notes })}
        maxLength={NOTES_MAX}
        testID="shift-notes"
      />
    </Stack>
  );
}

/**
 * One shift of the roster: who, where, what for and from when to when; and the way to take them off it (TW-72, D-410).
 *
 *   <RosterShiftSheet projectId={projectId} roster={roster} target={target} onClose={close} />
 */
export function RosterShiftSheet(props: RosterShiftProps) {
  const form = useShiftForm(props);
  const { roster, target, onClose } = props;
  const footers = {
    form: <FormFooter form={form} />,
    ask: <AskFooter form={form} />,
    off: (
      <Button fullWidth loading={form.isMoving} onPress={form.putBack} testID="roster-shift-back">
        Put them back
      </Button>
    ),
  };
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={titleOf(form, roster)}
      footer={footers[form.step]}
      testID="roster-shift-sheet"
    >
      <Body form={form} roster={roster} />
    </Sheet>
  );
}
