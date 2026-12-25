import { Button, Grid, Input, Row, Sheet, Stack, Text } from "@ampm/ui";

import { guestsWords } from "@/features/guests/guests.format";

import { GIVE_LABELS, GIVEN_TO_MAX, NUMBER_LABELS } from "./give-form";
import { useGiveForm, type GiveForm, type GiveTarget } from "./use-give-form";

const DIGITS = 5;

interface PartProps {
  readonly form: GiveForm;
}

/** A field for each number, two beside each other, and what they come to. */
function NumberFields({ form }: PartProps) {
  const { fields, draft, errors, fieldRef, guests, setNumber } = form;
  return (
    <>
      <Text>The guests as they answered so far. Change them to what you agreed.</Text>
      <Grid columns={{ base: 2, md: 2, lg: 2, xl: 2 }} gap={3}>
        {fields.map((field) => (
          <Input
            key={field}
            label={NUMBER_LABELS[field]}
            keyboardType="number-pad"
            value={draft.numbers[field]}
            onChangeText={(text) => setNumber(field, text)}
            errorText={errors[field]}
            maxLength={DIGITS}
            ref={fieldRef(field)}
            testID={`give-${field}`}
          />
        ))}
      </Grid>
      <Row gap={3} justify="between" className="border-t border-subtle pt-3">
        <Text weight="semibold" tone="muted">
          In all
        </Text>
        <Text variant="heading" className="text-2xl" testID="give-total">
          {guestsWords(guests)}
        </Text>
      </Row>
    </>
  );
}

function GiveFields({ form }: PartProps) {
  const { fn, draft, errors, fieldRef, setGivenTo } = form;
  return (
    <Stack gap={4}>
      {fn?.isOff ? (
        <Text>{`${fn.name} is called off, so its numbers go to zero. Tell them first, then write it down here.`}</Text>
      ) : (
        <NumberFields form={form} />
      )}
      <Input
        label={GIVE_LABELS.givenTo}
        required
        value={draft.givenTo}
        onChangeText={setGivenTo}
        placeholder="e.g. The hotel, banquets"
        errorText={errors.givenTo}
        maxLength={GIVEN_TO_MAX}
        ref={fieldRef("givenTo")}
        testID="give-to"
      />
    </Stack>
  );
}

/**
 * Give the hotel or the caterer the numbers of one function (AC-09.6, D-381). It opens with those who come by now; what
 * is given then stays as it is, whatever the guests answer later.
 *
 *   <GiveNumbersSheet projectId={projectId} target={asked} onClose={close} />
 */
export function GiveNumbersSheet(props: GiveTarget) {
  const form = useGiveForm(props);
  const { fn, isPending, submit } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={fn ? `Numbers for ${fn.name}` : "Numbers"}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="give-submit">
          {fn?.isOff ? "They know" : "Give these numbers"}
        </Button>
      }
      testID="give-sheet"
    >
      <GiveFields form={form} />
    </Sheet>
  );
}
