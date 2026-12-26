import type { QuestionnaireQuestion } from "@ampm/core";

import { OrderedRow, type OrderedRowProps } from "./ordered-row";
import { questionSummary } from "./questionnaire.edit";

export interface QuestionnaireQuestionRowProps extends Pick<
  OrderedRowProps,
  "position" | "actions"
> {
  readonly question: QuestionnaireQuestion;
}

/**
 * One question of the working copy: its number, its words, how it is answered, and its moves.
 *
 *   <QuestionnaireQuestionRow question={question} position={1} actions={actions} />
 */
export function QuestionnaireQuestionRow({ question, ...row }: QuestionnaireQuestionRowProps) {
  return (
    <OrderedRow
      title={question.label}
      detail={questionSummary(question)}
      buttonsID="question"
      testID={`question-row-${question.key}`}
      {...row}
    />
  );
}
