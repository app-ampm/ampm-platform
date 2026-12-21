import { LEAD_QUESTIONNAIRE_BASELINE, type LeadQuestionnaireTemplate } from "@ampm/core";

import {
  activeFilterCount,
  leadListFilters,
  NO_LEAD_FILTERS,
  OWNER_ANY,
  OWNER_ME,
  OWNER_UNASSIGNED,
  ownerOfView,
  viewOf,
} from "./lead-filters";
import {
  answerText,
  buildQuestionnaire,
  latestQuestionnaire,
  questionnaireDraft,
} from "./lead-questionnaire.form";
import { buildNewLead, emptyNewLeadDraft } from "./new-lead.form";
import { activityFixture, STAFF_USER_ID } from "./sales.test-utils";

const TEMPLATE: LeadQuestionnaireTemplate = {
  version: 2,
  questions: [
    { key: "style", label: "Style", kind: "choice", options: ["Destination", "Intimate"] },
    { key: "functions", label: "Functions", kind: "multi_choice", options: ["Haldi", "Sangeet"] },
    { key: "rooms", label: "Rooms", kind: "number" },
    { key: "notes", label: "Notes", kind: "long_text" },
  ],
};

describe("the pipeline filters (D-234)", () => {
  it("asks for nothing when no filter is set, and counts the ones no chip stands for", () => {
    expect(leadListFilters(NO_LEAD_FILTERS, STAFF_USER_ID, false)).toEqual({});
    expect(activeFilterCount(NO_LEAD_FILTERS)).toBe(0);
    const set = {
      owner: OWNER_UNASSIGNED,
      source: "call",
      destination: "d1",
      wedding: { from: "2027-02-01" },
    };
    // "No owner" is one of the chips over the list, so it is not counted among the filters.
    expect(activeFilterCount(set)).toBe(3);
    expect(activeFilterCount({ ...set, owner: STAFF_USER_ID })).toBe(4);
    expect(leadListFilters(set, STAFF_USER_ID, true)).toEqual({
      status: "new",
      unassigned: "true",
      source: "call",
      destinationId: "d1",
      weddingFrom: "2027-02-01",
    });
  });

  it("reads Me as the signed-in user, and waits for /me before using it", () => {
    const mine = { ...NO_LEAD_FILTERS, owner: OWNER_ME };
    expect(leadListFilters(mine, STAFF_USER_ID, false)).toEqual({ ownerUserId: STAFF_USER_ID });
    expect(leadListFilters(mine, undefined, false)).toEqual({});
  });
});

describe("the views over the pipeline (Admin-Leads)", () => {
  it("stands for an owner, and is read back from the filters", () => {
    expect(ownerOfView("mine")).toBe(OWNER_ME);
    expect(ownerOfView("unowned")).toBe(OWNER_UNASSIGNED);
    expect(ownerOfView("call")).toBe(OWNER_ANY);
    expect(viewOf(OWNER_ANY, false, false)).toBe("everyone");
    expect(viewOf(OWNER_ME, false, false)).toBe("mine");
    expect(viewOf(OWNER_UNASSIGNED, false, false)).toBe("unowned");
    expect(viewOf(OWNER_ANY, true, false)).toBe("new");
    expect(viewOf(OWNER_ANY, false, true)).toBe("call");
  });

  it("has none on while one colleague's leads are picked", () => {
    expect(viewOf(STAFF_USER_ID, false, false)).toBeNull();
  });

  it("sends the words searched for", () => {
    expect(leadListFilters(NO_LEAD_FILTERS, STAFF_USER_ID, false, "rohit")).toEqual({ q: "rohit" });
  });
});

describe("the New lead form (D-234)", () => {
  it("names the name, the source and the missing contact before anything is sent", () => {
    const built = buildNewLead(emptyNewLeadDraft(), STAFF_USER_ID);
    expect(built.ok).toBe(false);
    if (built.ok) return;
    expect(built.errors.name).toBe("Enter the name");
    expect(built.errors.source).toBe("Choose where the lead came from");
    expect(built.errors.phone).toBe("Give an email or a phone number");
    // An email left empty is optional, not wrong.
    expect(built.errors.email).toBeUndefined();
  });

  it("names an email that is typed wrong, and a wedding day that has passed", () => {
    const draft = { ...emptyNewLeadDraft(), name: "Asha", source: "call" };
    const badEmail = buildNewLead({ ...draft, email: "asha@" }, STAFF_USER_ID);
    expect(!badEmail.ok && badEmail.errors.email).toMatch(/^Enter a full email address/);
    const past = { ...draft, phone: "9876543210", wedding: { from: "2020-02-12" } };
    const built = buildNewLead(past, STAFF_USER_ID);
    expect(built.ok ? undefined : built.errors).toEqual({
      wedding: "This day has passed. Enter today or a later day.",
    });
  });

  it("builds the request, normalising the phone and taking the lead for me", () => {
    const draft = {
      ...emptyNewLeadDraft(),
      name: " Asha ",
      source: "instagram",
      phone: "98765 43210",
      guestEstimate: "150",
    };
    const built = buildNewLead(draft, STAFF_USER_ID);
    expect(built).toEqual({
      ok: true,
      body: expect.objectContaining({
        name: "Asha",
        source: "instagram",
        phone: "+919876543210",
        guestEstimate: 150,
        ownerUserId: STAFF_USER_ID,
      }),
    });
  });

  it("leaves the lead unassigned when asked, and refuses a guest count that is not a number", () => {
    const draft = {
      ...emptyNewLeadDraft(),
      name: "Asha",
      source: "call",
      email: "a@example.com",
      assignToMe: false,
    };
    const built = buildNewLead(draft, STAFF_USER_ID);
    expect(built.ok && built.body.ownerUserId).toBe(undefined);
    const bad = buildNewLead({ ...draft, guestEstimate: "about 200" }, STAFF_USER_ID);
    expect(!bad.ok && bad.errors.guestEstimate).toBe("Enter a number of guests");
  });
});

describe("the lead questionnaire form (D-234)", () => {
  it("builds the answers with each label, a number as a number and a skipped question as none", () => {
    const draft = {
      ...questionnaireDraft(TEMPLATE, null),
      style: "Intimate",
      functions: ["Haldi"],
      rooms: "40",
    };
    const built = buildQuestionnaire(TEMPLATE, draft);
    expect(built.ok && built.body.questionnaireJson).toEqual({
      templateVersion: 2,
      answers: [
        { key: "style", label: "Style", answer: "Intimate" },
        { key: "functions", label: "Functions", answer: ["Haldi"] },
        { key: "rooms", label: "Rooms", answer: 40 },
        { key: "notes", label: "Notes", answer: null },
      ],
    });
  });

  it("refuses an empty round and a number that is not one", () => {
    expect(buildQuestionnaire(TEMPLATE, questionnaireDraft(TEMPLATE, null))).toEqual({
      ok: false,
      error: "Answer at least one question",
    });
    const bad = buildQuestionnaire(TEMPLATE, {
      ...questionnaireDraft(TEMPLATE, null),
      rooms: "forty",
    });
    expect(bad).toEqual({ ok: false, error: "Enter a number for “Rooms”", key: "rooms" });
  });

  it("starts an update from the last answers, dropping options no longer offered", () => {
    const previous = {
      templateVersion: 1,
      answers: [
        { key: "style", label: "Style", answer: "Palace" },
        { key: "functions", label: "Functions", answer: ["Sangeet", "Cocktail"] },
        { key: "rooms", label: "Rooms", answer: 40 },
      ],
    };
    expect(questionnaireDraft(TEMPLATE, previous)).toEqual({
      style: "",
      functions: ["Sangeet"],
      rooms: "40",
      notes: "",
    });
  });

  it("finds the newest questionnaire on the timeline and counts the earlier ones", () => {
    const response = {
      templateVersion: 1,
      answers: [{ key: "notes", label: "Notes", answer: "Lawns" }],
    };
    const newest = activityFixture({
      id: "a1",
      activityType: "questionnaire",
      questionnaireJson: response,
    });
    const older = activityFixture({
      id: "a2",
      activityType: "questionnaire",
      questionnaireJson: response,
    });
    const call = activityFixture({ id: "a3", activityType: "call" });
    const saved = latestQuestionnaire([call, newest, older]);
    expect(saved?.activity.id).toBe("a1");
    expect(saved?.earlier).toBe(1);
    expect(latestQuestionnaire([call])).toBeNull();
    expect(answerText(["Haldi", "Sangeet"])).toBe("Haldi, Sangeet");
    expect(answerText(null)).toBe("Not answered");
  });

  it("builds from the code's starter questions", () => {
    const draft = { ...questionnaireDraft(LEAD_QUESTIONNAIRE_BASELINE, null), notes: "Lawns" };
    expect(buildQuestionnaire(LEAD_QUESTIONNAIRE_BASELINE, draft).ok).toBe(true);
  });
});
