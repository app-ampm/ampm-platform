import { useState } from "react";

import { CLIENT_REQUEST_TEXT_MAX, type StaffClientRequestDetail } from "@ampm/core";
import {
  Button,
  Columns,
  ConfirmSheet,
  FormArea,
  Input,
  Select,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { answerActions, sendLabel, whoDecides, wordsMissing } from "./answer-actions";
import { firstNameOf } from "./queue.format";
import { HolderField } from "./request-holder";
import { TakeRequestButton } from "./take-request-button";
import { useRequestAnswer, type RequestAnswerForm } from "./use-request-answer";

interface RequestOf {
  readonly request: StaffClientRequestDetail;
}

/** Whether the reader has something to do for the family here: take it on, or write to them. */
export const canAnswer = (request: StaffClientRequestDetail): boolean =>
  request.status === "submitted" ? request.can.canTake : answerActions(request).length > 0;

/** Nobody has it: taking it on comes before any answer. */
function NotTaken({ request }: RequestOf) {
  const isWide = useLayoutAt("md");
  return (
    <Stack gap={5} testID="request-not-taken">
      <Text className="text-md">
        Nobody has it yet. Take it to answer: the family reads that it’s being checked.
      </Text>
      {request.can.canGive ? <HolderField request={request} /> : null}
      <TakeRequestButton request={request} fullWidth={!isWide} />
    </Stack>
  );
}

interface FormOf {
  readonly form: RequestAnswerForm;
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

/** What the words do to the request, where there is more than one thing. */
function NextField({ form: { actions, next, chooseNext, isPending } }: FormOf) {
  return (
    <Select
      label="What’s next"
      value={next?.key ?? null}
      options={actions.map(({ key, label }) => ({ value: key, label }))}
      onChange={chooseNext}
      disabled={isPending}
      testID="request-answer-next"
    />
  );
}

/** Sends the words, and says who reads them; closing asks first, since nobody writes in it after that. */
function SendButton({ request, form }: RequestOf & FormOf) {
  const isWide = useLayoutAt("md");
  const [isClosing, setIsClosing] = useState(false);
  const { next, isPending, send } = form;
  if (!next) return null;
  const isClose = next.key === "closed";
  return (
    <>
      <Button
        variant={isClose ? "secondary" : "primary"}
        fullWidth={!isWide}
        loading={isPending}
        onPress={isClose ? () => setIsClosing(true) : send}
        testID="request-answer-send"
      >
        {sendLabel(next, firstNameOf(request.askedBy.name))}
      </Button>
      <ConfirmClose
        open={isClosing}
        onCancel={() => setIsClosing(false)}
        onConfirm={() => {
          setIsClosing(false);
          send();
        }}
      />
    </>
  );
}

/** The words, who has it and what is next, and the one button. */
function AnswerBox({ request }: RequestOf) {
  const form = useRequestAnswer(request);
  const isOptional = form.next !== undefined && wordsMissing(form.next.key) === null;
  const help = whoDecides(request) ?? (isOptional ? "You can leave this empty." : undefined);
  return (
    <FormArea gap={5} testID="request-answer">
      <Input
        label="Your words"
        value={form.words}
        onChangeText={form.setWords}
        helpText={help}
        errorText={form.errorText}
        multiline
        maxLength={CLIENT_REQUEST_TEXT_MAX}
        testID="request-answer-words"
      />
      {request.can.canGive || form.actions.length > 1 ? (
        <Columns ratios={[1, 1]} at="md" gap={5} align="start">
          {request.can.canGive ? <HolderField request={request} /> : null}
          {form.actions.length > 1 ? <NextField form={form} /> : null}
        </Columns>
      ) : null}
      <SendButton request={request} form={form} />
    </FormArea>
  );
}

/**
 * Where the team writes to the family (AReqTeam's "Answer her"): the words, who has the request, what is next for it,
 * and one button that says who reads them. Before that somebody takes it on; once it is finished, or for a reader,
 * there is nothing.
 *
 *   <RequestAnswer request={request} />
 */
export function RequestAnswer({ request }: RequestOf) {
  if (!canAnswer(request)) return null;
  return request.status === "submitted" ? (
    <NotTaken request={request} />
  ) : (
    <AnswerBox request={request} />
  );
}
