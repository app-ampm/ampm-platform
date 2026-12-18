import type { QuestionnaireQuestion } from "@ampm/core";
import { Button, Row, Stack, Text, useBreakpoint } from "@ampm/ui";

import { QUESTION_KIND_LABEL } from "./questionnaire.edit";

/** What a row can do; absent for a reader who may not edit. */
export interface QuestionRowActions {
  readonly onEdit: () => void;
  readonly onUp: (() => void) | undefined;
  readonly onDown: (() => void) | undefined;
  readonly onRemove: (() => void) | undefined;
}

export interface QuestionnaireQuestionRowProps {
  readonly question: QuestionnaireQuestion;
  readonly position: number;
  readonly actions: QuestionRowActions | undefined;
}

function questionSummary(question: QuestionnaireQuestion): string {
  const kind = QUESTION_KIND_LABEL[question.kind];
  return question.options ? `${kind}: ${question.options.join(", ")}` : kind;
}

function RowActions({
  actions,
  label,
}: {
  readonly actions: QuestionRowActions;
  readonly label: string;
}) {
  const buttons = [
    { icon: "chevron-up", spoken: "Move up", onPress: actions.onUp, id: "up" },
    { icon: "chevron-down", spoken: "Move down", onPress: actions.onDown, id: "down" },
    { icon: "edit", spoken: "Edit", onPress: actions.onEdit, id: "edit" },
    { icon: "trash", spoken: "Remove", onPress: actions.onRemove, id: "remove" },
  ] as const;
  return (
    <Row gap={1}>
      {buttons.map((button) => (
        <Button
          key={button.id}
          variant="ghost"
          size="sm"
          icon={button.icon}
          disabled={button.onPress === undefined}
          accessibilityLabel={`${button.spoken}: ${label}`}
          onPress={button.onPress}
          testID={`question-${button.id}`}
        />
      ))}
    </Row>
  );
}

/**
 * One question of the working copy: its number, wording, how it is answered, and its moves. On a phone the
 * moves sit under the question, so the wording keeps the row's width.
 */
export function QuestionnaireQuestionRow({
  question,
  position,
  actions,
}: QuestionnaireQuestionRowProps) {
  const { isPhone } = useBreakpoint();
  const text = (
    <Stack gap={1} className={isPhone ? undefined : "flex-1"}>
      <Text variant="bodySmall">{`${position}. ${question.label}`}</Text>
      <Text variant="caption" tone="muted">
        {questionSummary(question)}
      </Text>
    </Stack>
  );
  const moves = actions ? <RowActions actions={actions} label={question.label} /> : null;
  const testID = `question-row-${question.key}`;
  if (isPhone) {
    return (
      <Stack gap={1} className="py-2" testID={testID}>
        {text}
        {moves}
      </Stack>
    );
  }
  return (
    <Row gap={3} align="center" className="py-2" testID={testID}>
      {text}
      {moves}
    </Row>
  );
}
