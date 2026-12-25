import { useState } from "react";

import { useWriteReply } from "@ampm/api-client";
import type { Household, ToldChannel } from "@ampm/core";
import { Button, Select, Sheet, Stack } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { AnswerRows } from "./answer-rows";
import { TOLD_OPTIONS } from "./replies.format";
import { answersGiven, answersOf, withComing, type Answers } from "./reply-form";

export interface WriteReplySheetProps {
  readonly household: Household;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

function useReplyForm({ household, isOpen, onClose }: WriteReplySheetProps) {
  const [channel, setChannel] = useState<ToldChannel>("phone");
  const [opened, setOpened] = useState<Answers>({});
  const [answers, setAnswers] = useState<Answers>({});
  const [wasOpen, setWasOpen] = useState(false);
  // Each time it opens it starts from the answers as they stand; read again meanwhile, it keeps what was pressed.
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setOpened(answersOf(household));
      setAnswers(answersOf(household));
      setChannel("phone");
    }
  }
  const write = useWriteReply(household.projectId, household.id);
  const send = useSheetChange(onClose);
  const given = answersGiven(household, opened, answers);
  const submit = (): void => {
    if (given.length === 0 || write.isPending) return;
    send(write, { channel, answers: given }, () => ({
      title: "Their reply is written down",
      tone: "success",
    }));
  };
  return { channel, setChannel, answers, setAnswers, given, submit, isPending: write.isPending };
}

interface ReplyFieldsProps {
  readonly household: Household;
  readonly form: ReturnType<typeof useReplyForm>;
}

function ReplyFields({ household, form }: ReplyFieldsProps) {
  const { channel, setChannel, answers, setAnswers } = form;
  return (
    <Stack gap={4}>
      <Select
        label="How they told you"
        value={channel}
        options={TOLD_OPTIONS}
        onChange={setChannel}
        testID="reply-channel"
      />
      {household.guests.length > 1 ? (
        <Button
          variant="secondary"
          icon="check"
          onPress={() => setAnswers(withComing(household, answers))}
          testID="reply-everyone"
        >
          Everyone comes to everything
        </Button>
      ) : null}
      <AnswerRows household={household} answers={answers} onChange={setAnswers} />
    </Stack>
  );
}

/**
 * Writes down what a household told the team after a call or a message (AC-10.2): how they told it, and each person's
 * answer for each function they are asked to. Only what was changed is sent.
 *
 *   <WriteReplySheet household={household} isOpen={isWriting} onClose={close} />
 */
export function WriteReplySheet(props: WriteReplySheetProps) {
  const { household, isOpen, onClose } = props;
  const form = useReplyForm(props);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title="Write down their reply"
      footer={
        <Button
          fullWidth
          disabled={form.given.length === 0}
          loading={form.isPending}
          onPress={form.submit}
          testID="reply-save"
        >
          Save their reply
        </Button>
      }
      testID="reply-sheet"
    >
      <ReplyFields household={household} form={form} />
    </Sheet>
  );
}
