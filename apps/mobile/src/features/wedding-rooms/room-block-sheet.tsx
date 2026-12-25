import { Button, DateInput, Grid, Input, Select, Sheet, Stack } from "@ampm/ui";

import { ROOM_LABELS as LABELS } from "./room-block-form";
import { STATUS_OPTIONS } from "./rooms.format";
import { useRoomBlockForm, type RoomBlockForm, type RoomBlockTarget } from "./use-room-block-form";

const DIGITS = 4;
const NOTES_MAX = 2000;

interface FieldsProps {
  readonly form: RoomBlockForm;
}

const NUMBER = { keyboardType: "number-pad", maxLength: DIGITS } as const;

/** Which rooms, and how many. */
function WhichFields({ form }: FieldsProps) {
  const { draft, patch, kinds, hint, errors, fieldRef } = form;
  return (
    <>
      <Select
        label={LABELS.categoryId}
        required
        value={draft.categoryId === "" ? null : draft.categoryId}
        options={kinds}
        onChange={(categoryId) => patch({ categoryId })}
        placeholder="Choose one"
        helpText={hint}
        errorText={errors.categoryId}
        ref={fieldRef("categoryId")}
        testID="rooms-kind"
      />
      <Input
        label={LABELS.rooms}
        required
        {...NUMBER}
        value={draft.rooms}
        onChangeText={(rooms) => patch({ rooms })}
        placeholder="e.g. 40"
        errorText={errors.rooms}
        ref={fieldRef("rooms")}
        testID="rooms-count"
      />
    </>
  );
}

/** How many of them went back, asked once some did. */
function GivenBackField({ form: { block, draft, patch, errors, fieldRef } }: FieldsProps) {
  if (!block || block.roomsGivenBack === 0) return null;
  return (
    <Input
      label={LABELS.givenBack}
      {...NUMBER}
      value={draft.givenBack}
      onChangeText={(givenBack) => patch({ givenBack })}
      helpText="Of these. Put it right here if the hotel says otherwise."
      errorText={errors.givenBack}
      ref={fieldRef("givenBack")}
      testID="rooms-given-back"
    />
  );
}

/** From which night to which morning, and by when AMPM gives back what it won't fill. */
function DayFields({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <>
      <Grid columns={{ base: 1, md: 2, lg: 2, xl: 2 }} gap={4}>
        <DateInput
          label={LABELS.checkIn}
          required
          value={draft.checkIn}
          onChange={(checkIn) => patch({ checkIn })}
          errorText={errors.checkIn}
          ref={fieldRef("checkIn")}
          testID="rooms-from"
        />
        <DateInput
          label={LABELS.checkOut}
          required
          value={draft.checkOut}
          onChange={(checkOut) => patch({ checkOut })}
          errorText={errors.checkOut}
          ref={fieldRef("checkOut")}
          testID="rooms-to"
        />
      </Grid>
      <DateInput
        label={LABELS.releaseBy}
        value={draft.releaseBy}
        onChange={(releaseBy) => patch({ releaseBy })}
        helpText="The last day the hotel takes back rooms you don’t need. We’ll remind you before it."
        errorText={errors.releaseBy}
        ref={fieldRef("releaseBy")}
        testID="rooms-release"
      />
    </>
  );
}

function AgreedFields({ form: { draft, patch, errors, fieldRef } }: FieldsProps) {
  return (
    <>
      <Select
        label="Where it stands"
        value={draft.status}
        options={STATUS_OPTIONS}
        onChange={(status) => patch({ status })}
        testID="rooms-status"
      />
      <Input
        label={LABELS.familyRate}
        prefix="₹"
        keyboardType="decimal-pad"
        value={draft.familyRate}
        onChangeText={(familyRate) => patch({ familyRate })}
        placeholder="e.g. 11000"
        helpText="For one room. They don’t read it here."
        errorText={errors.familyRate}
        ref={fieldRef("familyRate")}
        testID="rooms-family-rate"
      />
      <Input
        label="Notes"
        multiline
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        placeholder="e.g. The ground floor is kept for grandparents"
        helpText="Only the team reads them"
        maxLength={NOTES_MAX}
        testID="rooms-notes"
      />
    </>
  );
}

/**
 * Have a hotel hold rooms for a wedding, or change those it holds (TW-55, D-382): which kind, how many, for which nights,
 * how far the hotel has gone and by when the rest go back.
 *
 *   <RoomBlockSheet wedding={wedding} hotels={hotels} target="new" onClose={close} />
 */
export function RoomBlockSheet(props: RoomBlockTarget) {
  const form = useRoomBlockForm(props);
  const isNew = form.block === null;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={isNew ? "Hold rooms" : "Change these rooms"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="rooms-submit">
          {isNew ? "Add them" : "Save"}
        </Button>
      }
      testID="rooms-sheet"
    >
      <Stack gap={4}>
        <WhichFields form={form} />
        <GivenBackField form={form} />
        <DayFields form={form} />
        <AgreedFields form={form} />
      </Stack>
    </Sheet>
  );
}
