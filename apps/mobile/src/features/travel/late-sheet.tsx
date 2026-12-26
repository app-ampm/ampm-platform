import { Button, Sheet, Stack, Text, TimeInput } from "@ampm/ui";

import { LATE_LABELS, lateAbout, lateName } from "./late-form";
import { useLateForm, type LateFormTarget } from "./use-late-form";

/** Saves the new time, or says that there is none after all. */
function Actions({
  form: { submit, onTime, isPending },
}: {
  readonly form: ReturnType<typeof useLateForm>;
}) {
  return (
    <Stack gap={2}>
      <Button fullWidth loading={isPending} onPress={submit} testID="late-save">
        Save
      </Button>
      {onTime ? (
        <Button
          variant="link"
          size="sm"
          className="self-center"
          disabled={isPending}
          onPress={onTime}
          testID="late-on-time"
        >
          It’s on time after all
        </Button>
      ) : null}
    </Stack>
  );
}

/**
 * A flight, a train or a drive that comes at another time than it was to (TW-56, D-390): one new time for everybody on it
 * who is not here yet.
 *
 *   <LateSheet projectId={projectId} trip={trip} onClose={close} />
 */
export function LateSheet(props: LateFormTarget) {
  const form = useLateForm(props);
  const { first, journeys, draft, patch } = form;
  if (!first) return null;
  return (
    <Sheet
      open={props.trip !== null}
      onClose={props.onClose}
      title={`${lateName(first)}: a new time`}
      footer={<Actions form={form} />}
      testID="late-sheet"
    >
      <Stack gap={4}>
        <Text>{lateAbout(journeys)}</Text>
        <TimeInput
          label={LATE_LABELS.time}
          required
          value={draft.time}
          onChange={(time) => patch({ time })}
          helpText={form.comesTo ?? undefined}
          errorText={form.error}
          ref={form.fieldRef("time")}
          testID="late-time"
        />
      </Stack>
    </Sheet>
  );
}
