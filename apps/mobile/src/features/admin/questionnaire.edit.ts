import type { LeadQuestionnaireTemplate, QuestionKind, QuestionnaireQuestion } from "@ampm/core";

/*
 * The lead questionnaire editor on TW-93 (D-237): Sales ask these questions in a consultation (TW-11,
 * D-234). The Super Admin edits a working copy and saves it as the next version of the
 * `crm.lead_questionnaire` configuration entry; questionnaires already answered keep the labels they
 * were answered against, so an edit never rewrites what a prospect said.
 */

export const QUESTION_KIND_LABEL: Record<QuestionKind, string> = {
  text: "A few words",
  long_text: "A longer answer",
  number: "A number",
  choice: "One of these",
  multi_choice: "Any of these",
};

/** How a question is answered: "A number", "One of these: Royal, Beach". */
export function questionSummary(question: QuestionnaireQuestion): string {
  const kind = QUESTION_KIND_LABEL[question.kind];
  return question.options ? `${kind}: ${question.options.join(", ")}` : kind;
}

export const QUESTION_KINDS: readonly QuestionKind[] = [
  "text",
  "long_text",
  "number",
  "choice",
  "multi_choice",
];

const KEY_MAX = 40;
const LABEL_MAX = 160;
const OPTION_MAX = 80;
const OPTIONS_MAX = 20;
const HELP_MAX = 240;

/** A question as the sheet edits it; the options are one per line. `key` is null for a new one. */
export interface QuestionDraft {
  readonly key: string | null;
  readonly label: string;
  readonly kind: QuestionKind;
  readonly options: string;
  readonly help: string;
}

export interface QuestionErrors {
  readonly label?: string;
  readonly options?: string;
  readonly help?: string;
}

export function isChoiceKind(kind: QuestionKind): boolean {
  return kind === "choice" || kind === "multi_choice";
}

export function questionDraft(question?: QuestionnaireQuestion): QuestionDraft {
  if (!question) return { key: null, label: "", kind: "text", options: "", help: "" };
  return {
    key: question.key,
    label: question.label,
    kind: question.kind,
    options: (question.options ?? []).join("\n"),
    help: question.help ?? "",
  };
}

function optionLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function optionsError(draft: QuestionDraft): string | undefined {
  if (!isChoiceKind(draft.kind)) return undefined;
  const options = optionLines(draft.options);
  if (options.length < 2) return "Give at least two answers, one on each line";
  if (options.length > OPTIONS_MAX) return `Give at most ${OPTIONS_MAX} answers`;
  if (options.some((option) => option.length > OPTION_MAX)) {
    return `Keep each answer to ${OPTION_MAX} characters`;
  }
  return new Set(options).size === options.length ? undefined : "Give each answer only once";
}

export function validateQuestion(draft: QuestionDraft): QuestionErrors {
  const label = draft.label.trim();
  const labelError =
    label === ""
      ? "Write the question"
      : label.length > LABEL_MAX
        ? `Keep it to ${LABEL_MAX} characters`
        : undefined;
  const helpError =
    draft.help.trim().length > HELP_MAX ? `Keep it to ${HELP_MAX} characters` : undefined;
  return { label: labelError, options: optionsError(draft), help: helpError };
}

export function hasQuestionErrors(errors: QuestionErrors): boolean {
  return Object.values(errors).some((message) => message !== undefined);
}

/**
 * A new question's key, from its label and unique among the others.
 *
 * @example questionKeyFor("Guest count?", ["guest_count"]); // "guest_count_2"
 */
export function questionKeyFor(label: string, taken: readonly string[]): string {
  const words = label
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const start = words === "" ? "question" : /^[a-z]/.test(words) ? words : `q_${words}`;
  const base = start.slice(0, KEY_MAX).replace(/_+$/, "");
  if (!taken.includes(base)) return base;
  for (let n = 2; ; n += 1) {
    const suffix = `_${n}`;
    const key = `${base.slice(0, KEY_MAX - suffix.length)}${suffix}`;
    if (!taken.includes(key)) return key;
  }
}

/** The question a valid draft makes; a new one gets a key no other question holds. */
export function buildQuestion(
  draft: QuestionDraft,
  taken: readonly string[],
): QuestionnaireQuestion {
  const help = draft.help.trim();
  return {
    key: draft.key ?? questionKeyFor(draft.label, taken),
    label: draft.label.trim(),
    kind: draft.kind,
    ...(isChoiceKind(draft.kind) ? { options: optionLines(draft.options) } : {}),
    ...(help === "" ? {} : { help }),
  };
}

/** Puts a question in place of the one with its key, or after the last. */
export function upsertQuestion(
  questions: readonly QuestionnaireQuestion[],
  question: QuestionnaireQuestion,
): QuestionnaireQuestion[] {
  const at = questions.findIndex((each) => each.key === question.key);
  if (at === -1) return [...questions, question];
  return questions.map((each, index) => (index === at ? question : each));
}

/** Moves one question up (-1) or down (+1); out of range leaves the list as it is. */
export function moveQuestion(
  questions: readonly QuestionnaireQuestion[],
  index: number,
  by: -1 | 1,
): QuestionnaireQuestion[] {
  const to = index + by;
  if (to < 0 || to >= questions.length) return [...questions];
  const next = [...questions];
  const [moved] = next.splice(index, 1);
  if (moved) next.splice(to, 0, moved);
  return next;
}

/** The template the save writes: the next version, with the working copy's questions. */
export function nextTemplate(
  current: LeadQuestionnaireTemplate,
  questions: readonly QuestionnaireQuestion[],
): LeadQuestionnaireTemplate {
  return { version: current.version + 1, questions: [...questions] };
}

export function sameQuestions(
  a: readonly QuestionnaireQuestion[],
  b: readonly QuestionnaireQuestion[],
): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
