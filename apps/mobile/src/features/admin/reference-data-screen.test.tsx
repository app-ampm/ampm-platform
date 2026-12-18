import type { ReferenceDataView } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import { meFixture, ok, renderWithApi, routedFetch, type FetchFn } from "./admin.test-utils";
import { ReferenceDataScreen } from "./reference-data-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WEBSITE_ID = "018f0000-0000-7000-8000-0000000d0001";
const FAIR_ID = "018f0000-0000-7000-8000-0000000d0002";
const VISIT_ID = "018f0000-0000-7000-8000-0000000d0003";

const VIEW: ReferenceDataView = {
  leadSources: [
    {
      id: WEBSITE_ID,
      sourceKey: "website",
      name: "Website",
      isActive: true,
      isSystem: true,
      leadCount: 12,
    },
    {
      id: FAIR_ID,
      sourceKey: "fair",
      name: "Fair",
      isActive: false,
      isSystem: false,
      leadCount: 1,
    },
  ],
  serviceTypes: [
    {
      id: VISIT_ID,
      serviceKey: "site_visit",
      name: "Site visit",
      category: "hotel_assistance",
      isActive: true,
      chargeable: true,
      canBeChargeable: true,
    },
  ],
};

const QUESTIONNAIRE = {
  key: "crm.lead_questionnaire",
  value: {
    version: 2,
    questions: [
      { key: "budget", label: "Budget?", kind: "number" },
      { key: "style", label: "Style", kind: "choice", options: ["Royal", "Beach"] },
    ],
  },
};

interface Sent {
  readonly path: string;
  readonly method: string | undefined;
  readonly body: unknown;
}

function referenceFetch(sent: Sent[], roles: ("SA" | "FA")[] = ["SA"]): FetchFn {
  const capture = (path: string, answer: unknown) => (init: RequestInit | undefined) => {
    if (init?.method && init.method !== "GET") {
      sent.push({ path, method: init.method, body: JSON.parse(String(init.body ?? "null")) });
    }
    return ok(answer);
  };
  return routedFetch({
    "/me": () => ok(meFixture(roles)),
    "/crm/reference-data": () => ok(VIEW),
    "/crm/lead-sources": capture("/crm/lead-sources", { ...VIEW.leadSources[1], name: "Expo" }),
    [`/crm/lead-sources/${WEBSITE_ID}`]: capture("website", VIEW.leadSources[0]),
    [`/crm/service-types/${VISIT_ID}`]: capture("visit", VIEW.serviceTypes[0]),
    "/admin/configurations": () => ok({ entries: [QUESTIONNAIRE] }),
    "/admin/configurations/crm.lead_questionnaire": capture("questionnaire", QUESTIONNAIRE),
  });
}

describe("ReferenceDataScreen (TW-93, D-237)", () => {
  it("lists the lead sources with their keys, lead counts and status", async () => {
    await renderWithApi(<ReferenceDataScreen />, referenceFetch([]));
    expect(await screen.findByText("Website")).toBeOnTheScreen();
    expect(screen.getByText("website · 12 leads")).toBeOnTheScreen();
    expect(screen.getByText("Platform")).toBeOnTheScreen();
    expect(screen.getByText("Retired")).toBeOnTheScreen();
  });

  it("adds a lead source, showing the key it will be filed under", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<ReferenceDataScreen />, referenceFetch(sent));
    await fireEvent.press(await screen.findByTestId("lead-source-add"));
    await fireEvent.changeText(screen.getByTestId("lead-source-name"), "Wedding Expo 2027");
    expect(screen.getByText("Filed as wedding_expo_2027")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("lead-source-save"));
    await waitFor(() =>
      expect(sent).toEqual([
        { path: "/crm/lead-sources", method: "POST", body: { name: "Wedding Expo 2027" } },
      ]),
    );
  });

  it("keeps a platform source on offer", async () => {
    await renderWithApi(<ReferenceDataScreen />, referenceFetch([]));
    await fireEvent.press(await screen.findByTestId("lead-source-website"));
    expect(
      screen.getByText("The platform files leads under this source itself, so it stays on offer"),
    ).toBeOnTheScreen();
  });

  it("sends only what changed on a service type", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<ReferenceDataScreen />, referenceFetch(sent));
    await fireEvent.press(await screen.findByText("Service types"));
    expect(
      await screen.findByText("Hotel assistance · Charged on top of the plan"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("service-type-site_visit"));
    await fireEvent(screen.getByTestId("service-type-chargeable"), "press");
    await fireEvent.press(screen.getByTestId("service-type-save"));
    await waitFor(() =>
      expect(sent).toEqual([{ path: "visit", method: "PATCH", body: { chargeable: false } }]),
    );
  });

  it("reorders the questionnaire and saves it as the next version", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<ReferenceDataScreen />, referenceFetch(sent));
    await fireEvent.press(await screen.findByText("Questionnaire"));
    expect(await screen.findByText("1. Budget?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Move up: Style"));
    expect(screen.getByText("1. Style")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("questionnaire-save"));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      path: "questionnaire",
      method: "PUT",
      body: { value: { version: 3, questions: [{ key: "style" }, { key: "budget" }] } },
    });
  });

  it("lets Finance read without changing anything", async () => {
    await renderWithApi(<ReferenceDataScreen />, referenceFetch([], ["FA"]));
    expect(await screen.findByText("Website")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-source-add")).toBeNull();
    await fireEvent.press(screen.getByText("Questionnaire"));
    expect(await screen.findByText("1. Budget?")).toBeOnTheScreen();
    expect(screen.queryByTestId("questionnaire-save")).toBeNull();
  });
});
