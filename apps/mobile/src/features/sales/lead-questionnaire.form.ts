import {
  isBlankAnswer,
  leadActivityCreateRequest,
  leadQuestionnaireResponse,
  type LeadActivityCreateRequest,
  type LeadActivityView,
  type LeadQuestionnaireResponse,
  type LeadQuestionnaireTemplate,
  type QuestionnaireAnswerValue,
  type QuestionnaireQuestion,
} from "@ampm/core";

/*
 * The lead questionnaire (TW-11, D-234): the draft the sheet edits from the configured questions, the
 * `questionnaire` activity it saves, and the latest saved answers the tab shows. Pure.
 */

/** A typed answer: text and numbers as typed, one option, or the options picked. */
export type AnswerDraft = string | readonly string[];
export type QuestionnaireDraft = Readonly<Record<string, AnswerDraft>>;

function draftAnswer(
  question: QuestionnaireQuestion,
  previous: QuestionnaireAnswerValue | undefined,
): AnswerDraft {
  if (question.kind === "multi_choice") {
    return Array.isArray(previous) ? previous.filter((o) => question.options?.includes(o)) : [];
  }
  if (previous === undefined || previous === null || Array.isArray(previous)) return "";
  const value = String(previous);
  if (question.kind === "choice") return question.options?.includes(value) ? value : "";
  return value;
}

/** A draft from the questions, filled with the last answers to the same keys (so Update starts there). */
export function questionnaireDraft(
  template: LeadQuestionnaireTemplate,
  previous: LeadQuestionnaireResponse | null,
): QuestionnaireDraft {
  const answers = new Map(previous?.answers.map((item) => [item.key, item.answer]));
  return Object.fromEntries(
    template.questions.map((q) => [q.key, draftAnswer(q, answers.get(q.key))]),
  );
}

type AnswerBuild =
  { readonly ok: true; readonly value: QuestionnaireAnswerValue } | { readonly ok: false };

function answerValue(question: QuestionnaireQuestion, draft: AnswerDraft | undefined): AnswerBuild {
  if (question.kind === "multi_choice")
    return { ok: true, value: Array.isArray(draft) ? [...draft] : [] };
  const typed = typeof draft === "string" ? draft.trim() : "";
  if (!typed) return { ok: true, value: null };
  if (question.kind !== "number") return { ok: true, value: typed };
  const number = Number(typed);
  return Number.isFinite(number) ? { ok: true, value: number } : { ok: false };
}

export type QuestionnaireBuild =
  | { readonly ok: true; readonly body: LeadActivityCreateRequest }
  | { readonly ok: false; readonly error: string; readonly key?: string | undefined };

/** The `questionnaire` activity for the draft, with each question's label as it was asked. */
export function buildQuestionnaire(
  template: LeadQuestionnaireTemplate,
  draft: QuestionnaireDraft,
): QuestionnaireBuild {
  const answers = [];
  for (const question of template.questions) {
    const built = answerValue(question, draft[question.key]);
    if (!built.ok)
      return { ok: false, error: `Enter a number for “${question.label}”`, key: question.key };
    answers.push({ key: question.key, label: question.label, answer: built.value });
  }
  if (answers.every((item) => isBlankAnswer(item.answer))) {
    return { ok: false, error: "Answer at least one question" };
  }
  const parsed = leadActivityCreateRequest.safeParse({
    activityType: "questionnaire",
    questionnaireJson: { templateVersion: template.version, answers },
  });
  return parsed.success
    ? { ok: true, body: parsed.data }
    : { ok: false, error: "Check the answers" };
}

export interface SavedQuestionnaire {
  readonly activity: LeadActivityView;
  readonly response: LeadQuestionnaireResponse;
  /** How many earlier questionnaires the timeline holds. */
  readonly earlier: number;
}

/** The newest questionnaire on the timeline (newest first), read as answers; null when there is none. */
export function latestQuestionnaire(
  activities: readonly LeadActivityView[],
): SavedQuestionnaire | null {
  const saved = activities.flatMap((activity) => {
    if (activity.activityType !== "questionnaire") return [];
    const parsed = leadQuestionnaireResponse.safeParse(activity.questionnaireJson);
    return parsed.success ? [{ activity, response: parsed.data }] : [];
  });
  const [first] = saved;
  return first ? { ...first, earlier: saved.length - 1 } : null;
}

/** An answer as one line: options joined, a skipped question said so. */
export function answerText(answer: QuestionnaireAnswerValue): string {
  if (isBlankAnswer(answer)) return "Not answered";
  if (Array.isArray(answer)) return answer.join(", ");
  return String(answer);
}
