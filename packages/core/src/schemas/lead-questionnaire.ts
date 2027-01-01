import { z } from "zod";

/*
 * The lead questionnaire (TW-11, W-12, D-234): Sales asks a prospect a set of questions during the
 * consultation and records the answers as a `questionnaire` activity on the lead. The questions are a
 * configuration template (`crm.lead_questionnaire`) the Super Admin edits (TW-93); each saved
 * questionnaire keeps the labels it was answered against, so a later edit of the template never
 * rewrites what a prospect said. INTERNAL, like every lead field.
 */

/** How a question is answered: a line, a paragraph, a number, one option, or several. */
export const questionKind = z.enum(["text", "long_text", "number", "choice", "multi_choice"]);
export type QuestionKind = z.infer<typeof questionKind>;

const questionKey = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,39}$/, "Use lowercase letters, digits and underscores");

/** One question of the template. Choice questions list their options; others carry none. */
export const questionnaireQuestion = z
  .object({
    key: questionKey,
    label: z.string().trim().min(1).max(160),
    kind: questionKind,
    options: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    help: z.string().trim().max(240).optional(),
  })
  .strict()
  .refine(
    (question) =>
      (question.kind === "choice" || question.kind === "multi_choice") ===
      (question.options !== undefined && question.options.length >= 2),
    {
      message: "Choice questions list at least two options; other questions list none",
      path: ["options"],
    },
  );
export type QuestionnaireQuestion = z.infer<typeof questionnaireQuestion>;

const uniqueKeys = (items: readonly { readonly key: string }[]): boolean =>
  new Set(items.map((item) => item.key)).size === items.length;

/** The template behind `crm.lead_questionnaire`; `version` goes up with each edit. */
export const leadQuestionnaireTemplate = z
  .object({
    version: z.number().int().min(1),
    questions: z.array(questionnaireQuestion).min(1).max(40),
  })
  .strict()
  .refine((template) => uniqueKeys(template.questions), {
    message: "Each question needs its own key",
    path: ["questions"],
  });
export type LeadQuestionnaireTemplate = z.infer<typeof leadQuestionnaireTemplate>;

/** An answer: text, a number, the options picked, or none (skipped). */
export const questionnaireAnswerValue = z.union([
  z.string().trim().max(4000),
  z.number().finite(),
  z.array(z.string().trim().min(1).max(80)).max(20),
  z.null(),
]);
export type QuestionnaireAnswerValue = z.infer<typeof questionnaireAnswerValue>;

/** One answer, with the question's label as it was asked. */
export const questionnaireAnswer = z
  .object({
    key: questionKey,
    label: z.string().trim().min(1).max(160),
    answer: questionnaireAnswerValue,
  })
  .strict();
export type QuestionnaireAnswer = z.infer<typeof questionnaireAnswer>;

/**
 * A filled questionnaire: the template version it was answered against and the answers in order. This
 * is the `questionnaire_json` of a `questionnaire` activity ("valid JSON matching the registered
 * schema", field matrix).
 *
 * @example
 * leadQuestionnaireResponse.parse({ templateVersion: 1, answers: [{ key: "style", label: "Wedding style", answer: "Destination" }] });
 */
export const leadQuestionnaireResponse = z
  .object({
    templateVersion: z.number().int().min(1),
    answers: z.array(questionnaireAnswer).min(1).max(40),
  })
  .strict()
  .refine((response) => uniqueKeys(response.answers), {
    message: "Each question is answered once",
    path: ["answers"],
  })
  .refine((response) => response.answers.some((item) => !isBlankAnswer(item.answer)), {
    message: "Answer at least one question",
    path: ["answers"],
  });
export type LeadQuestionnaireResponse = z.infer<typeof leadQuestionnaireResponse>;

/** Whether an answer says nothing: skipped, empty text or no option picked. */
export function isBlankAnswer(answer: QuestionnaireAnswerValue): boolean {
  if (answer === null) return true;
  if (typeof answer === "string") return answer.trim() === "";
  if (Array.isArray(answer)) return answer.length === 0;
  return false;
}

/**
 * The code's starter set for `crm.lead_questionnaire` (D-234): the developer asked for one to start
 * from; AMPM's Super Admin replaces or edits it. No amounts: a budget is asked as a comfort band.
 */
export const LEAD_QUESTIONNAIRE_BASELINE: LeadQuestionnaireTemplate = {
  version: 1,
  questions: [
    {
      key: "wedding_style",
      label: "What kind of wedding are they planning?",
      kind: "choice",
      options: [
        "Destination",
        "Traditional at home city",
        "Intimate",
        "Grand celebration",
        "Not sure yet",
      ],
    },
    {
      key: "functions",
      label: "Which functions are planned?",
      kind: "multi_choice",
      options: ["Haldi", "Mehendi", "Sangeet", "Wedding ceremony", "Reception", "Cocktail evening"],
    },
    {
      key: "guests_staying",
      label: "How many guests need rooms?",
      kind: "number",
    },
    {
      key: "budget_comfort",
      label: "Where does their budget sit?",
      kind: "choice",
      options: ["Value-focused", "Mid-range", "Premium", "Luxury", "Prefer not to say"],
    },
    {
      key: "must_haves",
      label: "What must the venue have?",
      kind: "long_text",
      help: "Lawns, a palace setting, a beach, an in-house décor team, a pool for the cocktail evening…",
    },
    {
      key: "decision_makers",
      label: "Who decides with them?",
      kind: "text",
      help: "Parents, the couple, a family planner…",
    },
    {
      key: "booking_timeline",
      label: "When do they want to book a venue?",
      kind: "choice",
      options: ["Within a month", "In 1 to 3 months", "In 3 to 6 months", "Later"],
    },
    {
      key: "heard_from",
      label: "How did they hear about AMPM?",
      kind: "choice",
      options: ["Instagram", "Friend or family", "Web search", "An event", "Other"],
    },
    {
      key: "notes",
      label: "Anything else to remember?",
      kind: "long_text",
    },
  ],
};
