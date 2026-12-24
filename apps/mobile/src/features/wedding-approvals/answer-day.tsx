import { useState } from "react";

import { useUpdateApproval } from "@ampm/api-client";
import { hasDayPassed, indiaDay, isAppError, isIsoDate, type StaffApproval } from "@ampm/core";
import { Button, DateInput, Stack } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { shortDay } from "./tracker.format";

export interface AnswerDayProps {
  readonly approval: StaffApproval;
  readonly onMoved: () => void;
}

function dayFault(day: string, now: Date): string | undefined {
  if (!isIsoDate(day)) return "Choose a day";
  return hasDayPassed(day, now) ? "That day has already passed" : undefined;
}

/** The server's word on the day, such as that the offer ends before it. */
function refusalOf(error: Error): string | undefined {
  if (!isAppError(error) || error.code !== "validation_failed") return undefined;
  return error.details?.find(({ path }) => path === "answerBy")?.message;
}

/** The day being chosen, what is wrong with it, and asking for it. */
function useMoveDay({ approval, onMoved }: AnswerDayProps) {
  const [day, setDay] = useState(approval.answerBy);
  const [fault, setFault] = useState<string | undefined>();
  const move = useUpdateApproval(approval);
  const change = useSheetChange(onMoved);
  const choose = (next: string): void => {
    setFault(undefined);
    setDay(next);
  };
  const submit = (): void => {
    if (move.isPending) return;
    const now = new Date();
    const wrong = dayFault(day, now);
    setFault(wrong);
    if (wrong) return;
    const said = { title: `They have until ${shortDay(day, now)}`, tone: "success" } as const;
    const show = (error: Error): boolean => {
      const refusal = refusalOf(error);
      setFault(refusal);
      return refusal !== undefined;
    };
    change(move, { answerBy: day }, () => said, show);
  };
  return { day, choose, fault, submit, isPending: move.isPending };
}

/** The day the family is asked to answer by, and moving it: they are reminded again before the new one. */
export function AnswerDay(props: AnswerDayProps) {
  const [isMoving, setIsMoving] = useState(false);
  const { day, choose, fault, submit, isPending } = useMoveDay(props);
  if (!isMoving) {
    return (
      <Button
        variant="secondary"
        fullWidth
        icon="calendar"
        onPress={() => setIsMoving(true)}
        testID="answer-by-change"
      >
        Move the day
      </Button>
    );
  }
  return (
    <Stack gap={3}>
      <DateInput
        label="Answer wanted by"
        value={day}
        onChange={choose}
        earliest={indiaDay(new Date())}
        helpText="They’re reminded again before the new day."
        errorText={fault}
        testID="answer-by"
      />
      <Button
        variant="highlight"
        fullWidth
        disabled={day === props.approval.answerBy}
        loading={isPending}
        onPress={submit}
        testID="answer-by-move"
      >
        Save the day
      </Button>
    </Stack>
  );
}
