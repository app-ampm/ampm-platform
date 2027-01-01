import { GUEST_CALL_NOTE_MAX, type Household } from "@ampm/core";
import { Button, DateInput, FormArea, Input, Row, Stack } from "@ampm/ui";

import { ComingFields } from "./coming-fields";
import { useCallForm, type CallForm } from "./use-call-form";

/** The day they asked for, once somebody pressed "Call back later". */
function LaterFields({ form }: { readonly form: CallForm }) {
  const { draft, patch, today, againFault, keepLater, isPending } = form;
  return (
    <Stack gap={3} testID="call-later-fields">
      <DateInput
        label="Call them again on"
        value={draft.again ?? ""}
        onChange={(again) => patch({ again })}
        earliest={today}
        opensAt={today}
        errorText={againFault}
        required
        testID="call-again-on"
      />
      <Row gap={5} wrap>
        <Button
          disabled={!keepLater}
          loading={isPending}
          onPress={keepLater ?? undefined}
          testID="call-later-save"
        >
          Save the day
        </Button>
        <Button
          variant="link"
          disabled={isPending}
          onPress={() => patch({ again: null })}
          testID="call-later-back"
        >
          Go back
        </Button>
      </Row>
    </Stack>
  );
}

/** That nobody spoke with us, that they want us later, or that it was the wrong person. */
function OtherOutcomes({ form }: { readonly form: CallForm }) {
  const { keepLost, askLater, isPending } = form;
  const others = [
    { key: "no-answer", label: "No answer", onPress: () => keepLost("no_answer") },
    { key: "later", label: "Call back later", onPress: askLater },
    { key: "wrong", label: "Wrong number", onPress: () => keepLost("wrong_number") },
  ];
  return (
    <Row gap={4} justify="between" wrap role="group" accessibilityLabel="Or what came of the call">
      {others.map(({ key, label, onPress }) => (
        <Button
          key={key}
          variant="link"
          size="sm"
          disabled={isPending}
          onPress={onPress}
          testID={`call-${key}`}
        >
          {label}
        </Button>
      ))}
    </Row>
  );
}

/** Keeps what they said, or what else came of the call. */
function Outcomes({ form, saveLabel }: { readonly form: CallForm; readonly saveLabel: string }) {
  const { keepAnswer, isPending } = form;
  return (
    <Stack gap={2.5}>
      <Button
        size="lg"
        fullWidth
        disabled={!keepAnswer}
        loading={isPending}
        onPress={keepAnswer ?? undefined}
        testID="call-save"
      >
        {saveLabel}
      </Button>
      <OtherOutcomes form={form} />
    </Stack>
  );
}

export interface CallFieldsProps {
  readonly household: Household;
  /** What the main button says: it also goes to the next one from the list. */
  readonly saveLabel: string;
  readonly onSaved: () => void;
}

/**
 * Writes one call down (ACalls): whether they come and to which, what else they told us, and what came of it. Give
 * it a `key` for each household.
 *
 *   <CallFields key={household.id} household={household} saveLabel="Save" onSaved={close} />
 */
export function CallFields({ household, saveLabel, onSaved }: CallFieldsProps) {
  const form = useCallForm(household, onSaved);
  const { draft, patch } = form;
  const isLater = draft.again !== null;
  return (
    <FormArea gap={4.5}>
      {isLater ? null : <ComingFields household={household} form={form} />}
      <Input
        label="Anything they told you"
        multiline
        value={draft.note}
        onChangeText={(note) => patch({ note })}
        helpText="Only the team reads this."
        maxLength={GUEST_CALL_NOTE_MAX}
        testID="call-note"
      />
      {isLater ? <LaterFields form={form} /> : <Outcomes form={form} saveLabel={saveLabel} />}
    </FormArea>
  );
}
