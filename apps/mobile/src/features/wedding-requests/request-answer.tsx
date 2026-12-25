import { useState } from "react";

import { CLIENT_REQUEST_TEXT_MAX, type StaffClientRequestDetail } from "@ampm/core";
import { Button, ConfirmSheet, FormArea, Input, Row, Stack, Text } from "@ampm/ui";

import { answerActions, answerLabel, whoDecides, type AnswerAction } from "./answer-actions";
import { TakeRequestButton } from "./take-request-button";
import { useRequestAnswer, type RequestAnswerForm } from "./use-request-answer";

interface RequestOf {
  readonly request: StaffClientRequestDetail;
}

/** Nobody has it: taking it on comes before any answer. */
function NotTaken({ request }: RequestOf) {
  if (!request.can.canTake) return <Text tone="muted">Nobody has it yet.</Text>;
  return (
    <Stack gap={3} testID="request-not-taken">
      <Text tone="muted">
        Nobody has it yet. Take it to answer: the family reads that it’s being checked.
      </Text>
      <TakeRequestButton request={request} fullWidth />
    </Stack>
  );
}

interface ActionButtonProps {
  readonly action: AnswerAction;
  readonly form: RequestAnswerForm;
  readonly onPress: () => void;
  readonly isMain?: boolean | undefined;
}

function ActionButton({ action, form, onPress, isMain = false }: ActionButtonProps) {
  const isBusy = form.sending !== null;
  return (
    <Button
      variant={action.variant}
      size={isMain ? "md" : "sm"}
      fullWidth={isMain}
      loading={form.sending === action.key}
      onPress={isBusy ? undefined : onPress}
      testID={`request-answer-${action.key}`}
    >
      {action.label}
    </Button>
  );
}

interface ConfirmCloseProps {
  readonly open: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

function ConfirmClose({ open, onCancel, onConfirm }: ConfirmCloseProps) {
  return (
    <ConfirmSheet
      open={open}
      onClose={onCancel}
      title="Close this request?"
      description="Neither side can write in it after that. They can always ask for something new."
      confirmLabel="Close it"
      onConfirm={onConfirm}
      testID="request-close"
    />
  );
}

/** The box and its buttons; closing asks first, since nobody writes in it after that. */
function AnswerBox({ request }: RequestOf) {
  const form = useRequestAnswer(request);
  const [closing, setClosing] = useState<AnswerAction | null>(null);
  const { main, others } = answerActions(request);
  const press = (action: AnswerAction): void =>
    action.key === "closed" ? setClosing(action) : form.send(action);
  const button = (action: AnswerAction) => (
    <ActionButton key={action.key} {...{ action, form }} onPress={() => press(action)} />
  );
  return (
    <FormArea gap={3} testID="request-answer">
      <Input
        label={answerLabel(main)}
        value={form.words}
        onChangeText={form.setWords}
        helpText={whoDecides(request)}
        errorText={form.errorText}
        multiline
        maxLength={CLIENT_REQUEST_TEXT_MAX}
        testID="request-answer-words"
      />
      {main ? (
        <ActionButton {...{ action: main, form }} onPress={() => press(main)} isMain />
      ) : null}
      {others.length > 0 ? (
        <Row gap={2.5} wrap>
          {others.map(button)}
        </Row>
      ) : null}
      <ConfirmClose
        open={closing !== null}
        onCancel={() => setClosing(null)}
        onConfirm={() => {
          if (closing) form.send(closing);
          setClosing(null);
        }}
      />
    </FormArea>
  );
}

/**
 * Where the team writes to the family (Admin-Requests, "Your answer"): one box, and a button for each thing its
 * words can do. Before that somebody takes it on; once it is finished, or for a reader, there is no box.
 *
 *   <RequestAnswer request={request} />
 */
export function RequestAnswer({ request }: RequestOf) {
  const { status, can } = request;
  if (status === "submitted") return <NotTaken request={request} />;
  if (can.moves.length === 0 && !can.canWrite) return null;
  return <AnswerBox request={request} />;
}
