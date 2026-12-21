import type { QuestionnaireQuestion } from "@ampm/core";

import {
  buildQuestion,
  hasQuestionErrors,
  moveQuestion,
  nextTemplate,
  questionSummary,
  questionDraft,
  questionKeyFor,
  upsertQuestion,
  validateQuestion,
} from "./questionnaire.edit";

const BUDGET: QuestionnaireQuestion = { key: "budget", label: "Budget?", kind: "number" };
const STYLE: QuestionnaireQuestion = {
  key: "style",
  label: "Style",
  kind: "choice",
  options: ["Royal", "Beach"],
};

describe("questionnaire editing (D-237)", () => {
  it("keys a new question from its label, unique among the others", () => {
    expect(questionKeyFor("Guest count?", [])).toBe("guest_count");
    expect(questionKeyFor("Guest count?", ["guest_count"])).toBe("guest_count_2");
    expect(questionKeyFor("2 venues", [])).toBe("q_2_venues");
    expect(questionKeyFor("—", [])).toBe("question");
    expect(questionKeyFor("x".repeat(60), []).length).toBeLessThanOrEqual(40);
  });

  it("says how a question is answered", () => {
    expect(questionSummary(BUDGET)).toBe("A number");
    expect(questionSummary(STYLE)).toBe("One of these: Royal, Beach");
  });

  it("asks a choice question for two different answers, one on each line", () => {
    const draft = { ...questionDraft(), label: "Style", kind: "choice" as const, options: "Royal" };
    expect(validateQuestion(draft).options).toBe("Give at least two answers, one on each line");
    expect(validateQuestion({ ...draft, options: "Royal\nRoyal" }).options).toBe(
      "Give each answer only once",
    );
    expect(hasQuestionErrors(validateQuestion({ ...draft, options: "Royal\n\n Beach " }))).toBe(
      false,
    );
    expect(hasQuestionErrors(validateQuestion(questionDraft()))).toBe(true);
  });

  it("builds a question with trimmed options, and drops them when the kind changes", () => {
    const draft = { ...questionDraft(STYLE), options: " Royal \nBeach\n" };
    expect(buildQuestion(draft, ["style"])).toEqual(STYLE);
    const asText = buildQuestion({ ...draft, kind: "text", help: " Ask early " }, []);
    expect(asText).toEqual({ key: "style", label: "Style", kind: "text", help: "Ask early" });
    expect(buildQuestion({ ...questionDraft(), label: "Budget?" }, ["budget"]).key).toBe(
      "budget_2",
    );
  });

  it("replaces, appends and moves questions, and saves the next version", () => {
    const renamed = { ...BUDGET, label: "Budget in lakh?" };
    expect(upsertQuestion([BUDGET, STYLE], renamed)).toEqual([renamed, STYLE]);
    expect(moveQuestion([BUDGET, STYLE], 1, -1)).toEqual([STYLE, BUDGET]);
    expect(moveQuestion([BUDGET, STYLE], 1, 1)).toEqual([BUDGET, STYLE]);
    expect(nextTemplate({ version: 3, questions: [BUDGET] }, [STYLE])).toEqual({
      version: 4,
      questions: [STYLE],
    });
  });
});
