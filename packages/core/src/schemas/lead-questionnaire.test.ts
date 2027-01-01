import { describe, expect, it } from "vitest";

import { CONFIG_REGISTRY } from "./config.js";
import {
  isBlankAnswer,
  LEAD_QUESTIONNAIRE_BASELINE,
  leadQuestionnaireResponse,
  leadQuestionnaireTemplate,
} from "./lead-questionnaire.js";
import { leadActivityCreateRequest, leadListQuery } from "./leads.js";

const answered = {
  templateVersion: 1,
  answers: [
    {
      key: "wedding_style",
      label: "What kind of wedding are they planning?",
      answer: "Destination",
    },
    { key: "functions", label: "Which functions are planned?", answer: ["Mehendi", "Sangeet"] },
    { key: "guests_staying", label: "How many guests need rooms?", answer: 120 },
    { key: "notes", label: "Anything else to remember?", answer: null },
  ],
};

describe("the lead questionnaire (D-234)", () => {
  it("ships a starter template that its own schema and the config registry accept", () => {
    expect(leadQuestionnaireTemplate.parse(LEAD_QUESTIONNAIRE_BASELINE)).toEqual(
      LEAD_QUESTIONNAIRE_BASELINE,
    );
    expect(CONFIG_REGISTRY["crm.lead_questionnaire"].default).toBe(LEAD_QUESTIONNAIRE_BASELINE);
  });

  it("refuses a template with a repeated key or a choice without options", () => {
    const question = { key: "style", label: "Style", kind: "text" } as const;
    expect(
      leadQuestionnaireTemplate.safeParse({ version: 1, questions: [question, question] }).success,
    ).toBe(false);
    const choice = { key: "style", label: "Style", kind: "choice" } as const;
    expect(leadQuestionnaireTemplate.safeParse({ version: 1, questions: [choice] }).success).toBe(
      false,
    );
    const textWithOptions = { ...question, options: ["a", "b"] };
    expect(
      leadQuestionnaireTemplate.safeParse({ version: 1, questions: [textWithOptions] }).success,
    ).toBe(false);
  });

  it("accepts answers as text, a number, options or skipped, but not all skipped", () => {
    expect(leadQuestionnaireResponse.safeParse(answered).success).toBe(true);
    const blank = { templateVersion: 1, answers: [{ key: "notes", label: "Notes", answer: "  " }] };
    expect(leadQuestionnaireResponse.safeParse(blank).success).toBe(false);
    expect(isBlankAnswer([])).toBe(true);
    expect(isBlankAnswer(0)).toBe(false);
  });

  it("makes a questionnaire activity carry structured answers, and only a questionnaire", () => {
    expect(
      leadActivityCreateRequest.safeParse({
        activityType: "questionnaire",
        questionnaireJson: answered,
      }).success,
    ).toBe(true);
    expect(
      leadActivityCreateRequest.safeParse({
        activityType: "questionnaire",
        questionnaireJson: { budget: "high" },
      }).success,
    ).toBe(false);
    expect(
      leadActivityCreateRequest.safeParse({ activityType: "note", questionnaireJson: answered })
        .success,
    ).toBe(false);
  });
});

describe("the pipeline's filters (D-234)", () => {
  it("takes unassigned or an owner, and a wedding-date range that runs forwards", () => {
    expect(leadListQuery.safeParse({ unassigned: "true", weddingFrom: "2027-02-01" }).success).toBe(
      true,
    );
    const owner = "018f0000-0000-7000-8000-0000000000a1";
    expect(leadListQuery.safeParse({ unassigned: "true", ownerUserId: owner }).success).toBe(false);
    expect(
      leadListQuery.safeParse({ weddingFrom: "2027-03-01", weddingTo: "2027-02-01" }).success,
    ).toBe(false);
  });
});
