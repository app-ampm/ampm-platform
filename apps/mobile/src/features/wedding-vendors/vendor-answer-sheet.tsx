import { Button, Input, Select, Sheet, Stack, Text } from "@ampm/ui";

import { MessageField } from "@/features/wedding-approvals/message-field";

import {
  useVendorAnswerForm,
  type VendorAnswerForm,
  type VendorAnswerProps,
} from "./use-vendor-answer-form";
import { answerChoices } from "./vendor-answer.form";

const NOTE_MAX = 2000;

interface FieldsProps extends Pick<VendorAnswerProps, "decisions" | "approvers"> {
  readonly form: VendorAnswerForm;
}

/** Whose answer it is: asked only while more than one of them could have given it. */
function WhoField({ form: { draft, patch, errors }, approvers }: Omit<FieldsProps, "decisions">) {
  const [only, ...others] = approvers;
  if (!only) return null;
  if (others.length === 0) return <Text>{`${only.name} approves for the family.`}</Text>;
  return (
    <Select
      label="Whose answer"
      required
      value={draft.decidedBy}
      options={approvers.map(({ id, name }) => ({ value: id, label: name }))}
      onChange={(decidedBy) => patch({ decidedBy })}
      placeholder="Choose one of them"
      errorText={errors?.who}
      testID="vendor-answer-who"
    />
  );
}

function AnswerFields({ form, decisions, approvers }: FieldsProps) {
  const { draft, patch, errors, fieldRef, chooseFile } = form;
  return (
    <Stack gap={4}>
      <Select
        label="What they said"
        required
        value={draft.decision}
        options={answerChoices(decisions)}
        onChange={(decision) => patch({ decision })}
        placeholder="Choose their answer"
        errorText={errors?.decision}
        testID="vendor-answer-said"
      />
      <WhoField form={form} approvers={approvers} />
      <Input
        label="How they told you"
        multiline
        value={draft.note}
        onChangeText={(note) => patch({ note })}
        placeholder="e.g. On a call, 22 Dec at noon"
        helpText="The family can read this. They see that AMPM wrote it down for them."
        errorText={errors?.note}
        maxLength={NOTE_MAX}
        ref={fieldRef("note")}
        testID="vendor-answer-note"
      />
      <MessageField file={draft.file} errorText={errors?.file} onChoose={chooseFile} />
    </Stack>
  );
}

/**
 * Write down what one of the family said of a vendor on a call or in a message (AC-08.4, P-9): what they said, whose
 * answer it is, and a note or their message that shows it.
 *
 *   <VendorAnswerSheet projectId={wedding.id} option={option} decisions={decisions} approvers={approvers} … />
 */
export function VendorAnswerSheet(props: VendorAnswerProps) {
  const form = useVendorAnswerForm(props);
  return (
    <Sheet
      open={props.isOpen}
      // Their message is on its way: the answer it proves is written down after it.
      onClose={form.isPending ? () => undefined : props.onClose}
      title="Write down their answer"
      footer={
        <Button
          fullWidth
          loading={form.isPending}
          onPress={form.submit}
          testID="vendor-answer-submit"
        >
          {form.submitLabel}
        </Button>
      }
      testID="vendor-answer"
    >
      <AnswerFields form={form} decisions={props.decisions} approvers={props.approvers} />
    </Sheet>
  );
}
