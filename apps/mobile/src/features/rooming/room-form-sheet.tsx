import { Button, Checkbox, DateInput, Grid, Input, Select, Sheet, Stack } from "@ampm/ui";

import { ROOM_LABELS as LABELS } from "./room-form";
import { useRoomForm, type RoomForm, type RoomFormTarget } from "./use-room-form";

const PLACE_MAX = 60;
const NUMBERS_MAX = 400;
const NUMBER_MAX = 20;
const KEPT_FOR_MAX = 100;
const NOTES_MAX = 1000;
const TWO = { base: 1, md: 2, lg: 2, xl: 2 } as const;
const DIGITS = { keyboardType: "number-pad", maxLength: 3 } as const;

interface FieldsProps {
  readonly form: RoomForm;
}

function Kind({ form }: FieldsProps) {
  const { draft, chooseKind, kinds, hint, errors, fieldRef } = form;
  return (
    <Select
      label={LABELS.categoryId}
      required
      value={draft.categoryId === "" ? null : draft.categoryId}
      options={kinds}
      onChange={chooseKind}
      placeholder="Choose one"
      helpText={hint}
      errorText={errors.categoryId}
      ref={fieldRef("categoryId")}
      testID="room-kind"
    />
  );
}

/** Their numbers, once the hotel gave them; until then how many new ones there are. */
function Numbers({ form: { room, draft, patch, errors, fieldRef } }: FieldsProps) {
  const isCounted = room === null && draft.numbers.trim() === "";
  return (
    <>
      <Input
        label={room ? "Room number" : LABELS.numbers}
        value={draft.numbers}
        onChangeText={(numbers) => patch({ numbers })}
        placeholder={room ? "e.g. 211" : "e.g. 211-214, 216"}
        helpText="Leave it empty until the hotel gives you the numbers"
        maxLength={room ? NUMBER_MAX : NUMBERS_MAX}
        errorText={errors.numbers}
        ref={fieldRef("numbers")}
        testID="room-numbers"
      />
      {isCounted ? (
        <Input
          label={LABELS.count}
          required
          {...DIGITS}
          value={draft.count}
          onChangeText={(count) => patch({ count })}
          errorText={errors.count}
          ref={fieldRef("count")}
          testID="room-count"
        />
      ) : null}
    </>
  );
}

function Place({ form: { draft, patch } }: FieldsProps) {
  return (
    <Grid columns={TWO} gap={4}>
      <Input
        label="Wing"
        value={draft.wing}
        onChangeText={(wing) => patch({ wing })}
        placeholder="e.g. Lake wing"
        maxLength={PLACE_MAX}
        testID="room-wing"
      />
      <Input
        label="Floor"
        value={draft.floor}
        onChangeText={(floor) => patch({ floor })}
        placeholder="e.g. Second floor"
        maxLength={PLACE_MAX}
        testID="room-floor"
      />
    </Grid>
  );
}

function Nights({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <Grid columns={TWO} gap={4}>
      <DateInput
        label={LABELS.checkIn}
        required
        value={draft.checkIn}
        onChange={(checkIn) => patch({ checkIn })}
        errorText={errors.checkIn}
        ref={fieldRef("checkIn")}
        testID="room-from"
      />
      <DateInput
        label={LABELS.checkOut}
        required
        value={draft.checkOut}
        onChange={(checkOut) => patch({ checkOut })}
        errorText={errors.checkOut}
        ref={fieldRef("checkOut")}
        testID="room-to"
      />
    </Grid>
  );
}

function Beds({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <>
      <Input
        label={LABELS.extraBeds}
        {...DIGITS}
        value={draft.extraBeds}
        onChangeText={(extraBeds) => patch({ extraBeds })}
        helpText="In each room, over the beds it has"
        errorText={errors.extraBeds}
        ref={fieldRef("extraBeds")}
        testID="room-extra-beds"
      />
      <Checkbox
        label="Step-free"
        description="A guest in a wheelchair gets to it and into it"
        checked={draft.isStepFree}
        onCheckedChange={(isStepFree) => patch({ isStepFree })}
        testID="room-step-free"
      />
      <Checkbox
        label="Booked apart"
        description="Not one of the rooms the hotel holds for the wedding"
        checked={draft.isApart}
        onCheckedChange={(isApart) => patch({ isApart })}
        testID="room-apart"
      />
    </>
  );
}

function Words({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <>
      <Input
        label={LABELS.keptFor}
        value={draft.keptFor}
        onChangeText={(keptFor) => patch({ keptFor })}
        placeholder="e.g. the couple"
        helpText="While it is kept, nobody is put in it"
        maxLength={KEPT_FOR_MAX}
        errorText={errors.keptFor}
        ref={fieldRef("keptFor")}
        testID="room-kept-for"
      />
      <Input
        label="Notes"
        multiline
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        placeholder="e.g. A cot by the window"
        helpText="Only the team reads them"
        maxLength={NOTES_MAX}
        testID="room-notes"
      />
    </>
  );
}

/**
 * Put a hotel's rooms on the rooming board, or change one (TW-55, D-383): several at once by their numbers, or as many
 * as there are while the hotel has not given any.
 *
 *   <RoomFormSheet wedding={wedding} board={board} target="new" onClose={close} />
 */
export function RoomFormSheet(props: RoomFormTarget) {
  const form = useRoomForm(props);
  const isNew = form.room === null;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={isNew ? "Add rooms" : "Change this room"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="room-submit">
          {isNew ? "Add them" : "Save"}
        </Button>
      }
      testID="room-form-sheet"
    >
      <Stack gap={4}>
        <Kind form={form} />
        <Numbers form={form} />
        <Place form={form} />
        <Nights form={form} />
        <Beds form={form} />
        <Words form={form} />
      </Stack>
    </Sheet>
  );
}
