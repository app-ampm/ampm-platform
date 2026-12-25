import { View } from "react-native";

import type { AttendanceStatus, Guest, GuestInvited, Household } from "@ampm/core";
import { Button, cn, FilterChip, FunctionMark, Row, Stack, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

import { guestName } from "./guests.format";
import { ANSWER_WORDS } from "./replies.format";
import { answerKey, withComing, type Answers } from "./reply-form";

/** What can be pressed for a function; pressing the one that is on takes it back. */
const CHOICES = ["attending", "not_attending", "tentative"] as const;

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

export interface AnswerRowsProps {
  readonly household: Household;
  readonly answers: Answers;
  readonly onChange: (answers: Answers) => void;
}

/**
 * Each person of a household with each function they are asked to, and what they say about it (AC-10.2).
 *
 *   <AnswerRows household={household} answers={answers} onChange={setAnswers} />
 */
export function AnswerRows({ household, answers, onChange }: AnswerRowsProps) {
  return (
    <View>
      {household.guests.map((guest, index) => (
        <PersonAnswers
          key={guest.id}
          guest={guest}
          isFirst={index === 0}
          answers={answers}
          onAnswer={(key, status) => onChange({ ...answers, [key]: status })}
          onComing={() => onChange(withComing(household, answers, guest.id))}
        />
      ))}
    </View>
  );
}
