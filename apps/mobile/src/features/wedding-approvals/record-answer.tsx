import { PROPOSAL_COMMENT_MAX, type ApprovalDecision, type StaffApproval } from "@ampm/core";
import { Input, SegmentedControl, Select, Stack, Text, useUnsavedField } from "@ampm/ui";

import { MessageField } from "./message-field";
import { answeredFor, NOTE_WORDS } from "./record-answer.form";
import type { RecordAnswerForm } from "./use-record-answer";

const DECISIONS: ReadonlyArray<{ readonly value: ApprovalDecision; readonly label: string }> = [
  { value: "approved", label: "Yes" },
  { value: "revision_requested", label: "Changes" },
  { value: "rejected", label: "No" },
];

export interface RecordAnswerProps {
  readonly form: RecordAnswerForm;
  readonly approval: StaffApproval | null;
  /** Everything that waits, to choose from where it is more than one. */
  readonly waiting: readonly StaffApproval[];
  readonly onChoose: (approvalId: string) => void;
}

function WhatField({ form, approval, waiting, onChoose }: RecordAnswerProps) {
  if (approval && waiting.length < 2) {
    return (
      <Text
        weight="semibold"
        tone="primary"
      >{`${approval.title}, version ${approval.versionNumber}`}</Text>
    );
  }
  return (
    <Select
      label="What they answered"
      required
      value={approval?.id ?? null}
      options={waiting.map(({ id, title, versionNumber }) => ({
        value: id,
        label: title,
        description: `Version ${versionNumber}`,
      }))}
      onChange={onChoose}
      placeholder="Choose one"
      disabled={form.isPending}
      errorText={form.errors.approval}
      testID="answer-approval"
    />
  );
}

/** Whose answer it is: asked only while more than one of them could have given it. */
function WhoField({ form: { draft, patch, errors, left } }: Pick<RecordAnswerProps, "form">) {
  const only = answeredFor(draft, left);
  if (left.length === 0) return null;
  if (left.length === 1 && only) {
    return <Text>{`${only.name} is the one still to answer.`}</Text>;
  }
  return (
    <Select
      label="Whose answer"
      required
      value={draft.approverUserId}
      options={left.map(({ id, name }) => ({ value: id, label: name }))}
      onChange={(approverUserId) => patch({ approverUserId })}
      placeholder="Choose one of them"
      errorText={errors.who}
      testID="answer-who"
    />
  );
}

function SaidField({ form: { draft, patch } }: Pick<RecordAnswerProps, "form">) {
  const choose = useUnsavedField(draft.decision, (value: string) => {
    const decision = DECISIONS.find((each) => each.value === value)?.value;
    if (decision) patch({ decision });
  });
  return (
    <Stack gap={2}>
      <Text variant="label" tone="primary" className="text-md">
        What they said
      </Text>
      <SegmentedControl
        fullWidth
        accessibilityLabel="What they said"
        options={DECISIONS}
        value={draft.decision}
        onChange={choose}
        testID="answer-said"
      />
    </Stack>
  );
}

/**
 * Writing down an answer one of the family gave on a call or in a message (AApprTeam's "They told you
 * on the phone?"): what it was about, whose it is, what they said, and a note or their message that shows it. The
 * family reads the note and that AMPM wrote it, never who did.
 *
 *   <RecordAnswer form={form} approval={approval} waiting={waiting} onChoose={choose} />
 */
export function RecordAnswer(props: RecordAnswerProps) {
  const { form, approval } = props;
  const { draft, patch, errors, fieldRef, chooseFile } = form;
  const { label, placeholder } = NOTE_WORDS[draft.decision];
  return (
    <Stack gap={4} testID="record-answer">
      <WhatField {...props} />
      {approval ? <WhoField form={form} /> : null}
      <SaidField form={form} />
      <Input
        label={label}
        multiline
        value={draft.note}
        onChangeText={(note) => patch({ note })}
        placeholder={placeholder}
        helpText="The family can read this. They see that AMPM wrote it down for them."
        errorText={errors.note}
        maxLength={PROPOSAL_COMMENT_MAX}
        ref={fieldRef("note")}
        testID="answer-note"
      />
      <MessageField file={draft.file} errorText={errors.file} onChoose={chooseFile} />
    </Stack>
  );
}
