import { useState } from "react";
import { View } from "react-native";

import { useWriteReply } from "@ampm/api-client";
import type { AttendanceStatus, Guest, GuestInvited, Household, ToldChannel } from "@ampm/core";
import { Button, cn, FilterChip, FunctionMark, Row, Select, Sheet, Stack, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { guestName } from "./guests.format";
import { ANSWER_WORDS, TOLD_OPTIONS } from "./replies.format";
import { answerKey, answersGiven, answersOf, withComing, type Answers } from "./reply-form";

export interface WriteReplySheetProps {
  readonly household: Household;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** What can be pressed for a function; pressing the one that is on takes it back. */
const CHOICES = ["attending", "not_attending", "tentative"] as const;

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

interface AnswerRowProps {
  readonly guest: Guest;
  readonly asked: GuestInvited;
  readonly status: AttendanceStatus;
  readonly onAnswer: (status: AttendanceStatus) => void;
}

/** One function of one person: its name, then what they said about it. */
function AnswerRow({ guest, asked, status, onAnswer }: AnswerRowProps) {
  const { colour } = functionLook({ key: asked.kind });
  return (
    <Stack gap={1.5}>
      <Row gap={2}>
        <FunctionMark of={colour} size="sm" />
        <Text weight="semibold">{asked.name}</Text>
      </Row>
      <Row gap={1.5} wrap>
        {CHOICES.map((choice) => (
          <FilterChip
            key={choice}
            kind="filter"
            label={ANSWER_WORDS[choice]}
            accessibilityLabel={`${guestName(guest)}, ${asked.name}: ${ANSWER_WORDS[choice]}`}
            selected={status === choice}
            onPress={() => onAnswer(status === choice ? "no_response" : choice)}
            testID={`answer-${guest.id}-${asked.functionId}-${choice}`}
          />
        ))}
      </Row>
    </Stack>
  );
}

interface PersonAnswersProps {
  readonly guest: Guest;
  readonly isFirst: boolean;
  readonly answers: Answers;
  readonly onAnswer: (key: string, status: AttendanceStatus) => void;
  readonly onComing: () => void;
}

function PersonAnswers({ guest, isFirst, answers, onAnswer, onComing }: PersonAnswersProps) {
  const { invitedTo = [] } = guest;
  const name = guestName(guest);
  return (
    <View className={cn("gap-3 py-4", isFirst ? "pt-0" : "border-t border-subtle")}>
      <Row gap={3} justify="between">
        <Text weight="extrabold" className="min-w-0 flex-1">
          {name}
        </Text>
        {invitedTo.length > 1 ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={onComing}
            accessibilityLabel={`${name} comes to all`}
            testID={`answer-${guest.id}-all`}
          >
            Comes to all
          </Button>
        ) : null}
      </Row>
      {invitedTo.length === 0 ? <Text tone="muted">Not asked to a function yet.</Text> : null}
      {invitedTo.map((asked) => {
        const key = answerKey({ guestId: guest.id, functionId: asked.functionId });
        return (
          <AnswerRow
            key={asked.functionId}
            guest={guest}
            asked={asked}
            status={answers[key] ?? "no_response"}
            onAnswer={(status) => onAnswer(key, status)}
          />
        );
      })}
    </View>
  );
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
      <View>
        {household.guests.map((guest, index) => (
          <PersonAnswers
            key={guest.id}
            guest={guest}
            isFirst={index === 0}
            answers={answers}
            onAnswer={(key, status) => setAnswers({ ...answers, [key]: status })}
            onComing={() => setAnswers(withComing(household, answers, guest.id))}
          />
        ))}
      </View>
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
