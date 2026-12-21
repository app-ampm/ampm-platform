import { View } from "react-native";

import type { QuestionnaireQuestion } from "@ampm/core";
import { Button, cn, Row, Text } from "@ampm/ui";

import { questionSummary } from "./questionnaire.edit";

/** What a row can do; absent for a reader who may not change the questions. */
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

interface RowActionsProps {
  readonly actions: QuestionRowActions;
  readonly label: string;
}

function RowActions({ actions, label }: RowActionsProps) {
  const buttons = [
    { icon: "chevron-up", spoken: "Move up", onPress: actions.onUp, id: "up" },
    { icon: "chevron-down", spoken: "Move down", onPress: actions.onDown, id: "down" },
    { icon: "edit", spoken: "Change", onPress: actions.onEdit, id: "edit" },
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
 * One question of the working copy: its number, its words, how it is answered, and its moves, which sit
 * under it on a phone so the words keep the row's width.
 *
 *   <QuestionnaireQuestionRow question={question} position={1} actions={actions} />
 */
export function QuestionnaireQuestionRow({
  question,
  position,
  actions,
}: QuestionnaireQuestionRowProps) {
  return (
    <View
      role="listitem"
      className={cn(
        "gap-1 py-3 md:flex-row md:items-center md:gap-4",
        position > 1 && "border-t border-subtle",
      )}
      testID={`question-row-${question.key}`}
    >
      <View className="min-w-0 gap-0.5 md:flex-1">
        <Text weight="bold">{`${position}. ${question.label}`}</Text>
        <Text tone="muted" className="text-md">
          {questionSummary(question)}
        </Text>
      </View>
      {actions ? <RowActions actions={actions} label={question.label} /> : null}
    </View>
  );
}
