import { LEAD_QUESTIONNAIRE_BASELINE, leadActivityCreateRequest } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import { LeadDetailScreen } from "./lead-detail-screen";
import {
  LEAD_ID,
  activityFixture,
  leadDetailFetch,
  leadFixture,
  ok,
  renderWithApi,
} from "./sales.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 900, scale: 2, fontScale: 1 }),
}));

const ACTIVITIES = `/crm/leads/${LEAD_ID}/activities`;

const SAVED = activityFixture({
  activityType: "questionnaire",
  summary: null,
  questionnaireJson: {
    templateVersion: 1,
    answers: [
      {
        key: "wedding_style",
        label: "What kind of wedding are they planning?",
        answer: "Destination",
      },
      { key: "functions", label: "Which functions are planned?", answer: ["Mehndi", "Sangeet"] },
    ],
  },
});

async function openTab(lead = leadFixture(), items: unknown[] = []) {
  const posted: unknown[] = [];
  await renderWithApi(
    <LeadDetailScreen leadId={LEAD_ID} />,
    leadDetailFetch(lead, {
      [ACTIVITIES]: (init) => {
        if (init?.method === "POST") {
          posted.push(JSON.parse(String(init.body)));
          return ok(SAVED);
        }
        return ok({ items });
      },
      "/crm/lead-questionnaire": () => ok(LEAD_QUESTIONNAIRE_BASELINE),
    }),
  );
  await fireEvent.press(await screen.findByTestId("lead-tabs-questionnaire"));
  return posted;
}

describe("the lead's Questionnaire tab (D-234)", () => {
  it("says it is not answered yet, and saves a round from the configured questions", async () => {
    const posted = await openTab();
    expect(await screen.findByTestId("questionnaire-empty")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("questionnaire-open"));
    await fireEvent.press(await screen.findByText("Intimate"));
    await fireEvent.press(screen.getByText("Haldi"));
    await fireEvent.press(screen.getByText("Sangeet"));
    await fireEvent.changeText(screen.getByTestId("questionnaire-guests_staying"), "80");
    await fireEvent.press(screen.getByTestId("questionnaire-save"));
    await waitFor(() => expect(posted).toHaveLength(1));
    const body = leadActivityCreateRequest.parse(posted[0]);
    expect(body.activityType).toBe("questionnaire");
    const answers = Object.fromEntries(
      (body.questionnaireJson?.answers ?? []).map((a) => [a.key, a.answer]),
    );
    expect(answers).toMatchObject({
      wedding_style: "Intimate",
      functions: ["Haldi", "Sangeet"],
      guests_staying: 80,
      notes: null,
    });
  });

  it("shows the latest answers under the questions as they were asked", async () => {
    await openTab(leadFixture(), [SAVED]);
    expect(await screen.findByTestId("questionnaire-answers")).toBeOnTheScreen();
    expect(screen.getByText("What kind of wedding are they planning?")).toBeOnTheScreen();
    expect(screen.getByText("Mehndi, Sangeet")).toBeOnTheScreen();
    expect(screen.getByText("Update answers")).toBeOnTheScreen();
  });

  it("only reads the answers of a converted lead", async () => {
    await openTab(leadFixture({ status: "converted" }), [SAVED]);
    expect(await screen.findByTestId("questionnaire-answers")).toBeOnTheScreen();
    expect(screen.queryByTestId("questionnaire-open")).toBeNull();
  });
});
