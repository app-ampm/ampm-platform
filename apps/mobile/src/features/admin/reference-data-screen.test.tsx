import type { ReferenceDataView } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { meFixture, ok, renderWithApi, routedFetch, type FetchFn } from "./admin.test-utils";
import { ReferenceDataScreen } from "./reference-data-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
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

/** The questions of the panel, in the order they are asked. */
async function questions(): Promise<string[]> {
  const panel = within(await screen.findByTestId("questionnaire-panel"));
  return panel.getAllByText(/^\d\. /).map((node) => String(node.props.children));
}

describe("ReferenceDataScreen (TW-93, D-237)", () => {
  it("shows the ways leads find us, saying which is no longer offered", async () => {
    await renderWithApi(<ReferenceDataScreen />, referenceFetch([]));
    expect(await screen.findByLabelText("Website, 12 leads")).toBeOnTheScreen();
    expect(screen.getByLabelText("Fair, 1 lead, no longer offered")).toBeOnTheScreen();
    expect(screen.getByText(/^A dashed one is no longer offered/)).toBeOnTheScreen();
  });

  it("adds a way leads find us, once it has a name", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<ReferenceDataScreen />, referenceFetch(sent));
    await fireEvent.press(await screen.findByTestId("lead-source-add"));
    await fireEvent.press(screen.getByTestId("lead-source-save"));
    expect(screen.getByText("Give it a name of two letters or more")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("lead-source-name"), "Wedding Expo 2027");
    await fireEvent.press(screen.getByTestId("lead-source-save"));
    await waitFor(() =>
      expect(sent).toEqual([
        { path: "/crm/lead-sources", method: "POST", body: { name: "Wedding Expo 2027" } },
      ]),
    );
    expect(await screen.findByText("Expo added")).toBeOnTheScreen();
  });

  it("keeps the ones AMPM uses itself", async () => {
    await renderWithApi(<ReferenceDataScreen />, referenceFetch([]));
    await fireEvent.press(await screen.findByTestId("lead-source-website"));
    expect(screen.getByText("AMPM uses this one itself, so it always stays")).toBeOnTheScreen();
    expect(screen.getByTestId("lead-source-active")).toBeDisabled();
  });

  it("groups the services by whether the client pays for them, and sends only what changed", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<ReferenceDataScreen />, referenceFetch(sent));
    const services = within(await screen.findByTestId("service-types-panel"));
    expect(services.getByText("Paid for on top of it")).toBeOnTheScreen();
    // Nothing here comes with the plan, so that group has no heading.
    expect(services.queryByText("In the plan")).toBeNull();
    expect(services.getByLabelText("Site visit, Paid for on top of the plan")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("service-type-site_visit"));
    await fireEvent(screen.getByTestId("service-type-chargeable"), "press");
    await fireEvent.press(screen.getByTestId("service-type-save"));
    await waitFor(() =>
      expect(sent).toEqual([{ path: "visit", method: "PATCH", body: { chargeable: false } }]),
    );
  });

  it("moves a question, and saves them all as the next version", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<ReferenceDataScreen />, referenceFetch(sent));
    expect(await questions()).toEqual(["1. Budget?", "2. Style"]);
    expect(screen.getByTestId("questionnaire-save")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("Move up: Style"));
    expect(await questions()).toEqual(["1. Style", "2. Budget?"]);
    await fireEvent.press(screen.getByTestId("questionnaire-save"));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      path: "questionnaire",
      method: "PUT",
      body: { value: { version: 3, questions: [{ key: "style" }, { key: "budget" }] } },
    });
  });

  it("puts the questions back as they were", async () => {
    await renderWithApi(<ReferenceDataScreen />, referenceFetch([]));
    await questions();
    await fireEvent.press(screen.getByLabelText("Move up: Style"));
    await fireEvent.press(screen.getByTestId("questionnaire-discard"));
    expect(await questions()).toEqual(["1. Budget?", "2. Style"]);
    expect(screen.queryByTestId("questionnaire-discard")).toBeNull();
  });

  it("lets Finance read without changing anything", async () => {
    await renderWithApi(<ReferenceDataScreen />, referenceFetch([], ["FA"]));
    expect(await screen.findByText("Website")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-source-add")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Website/ })).toBeNull();
    expect(await questions()).toEqual(["1. Budget?", "2. Style"]);
    expect(screen.queryByTestId("questionnaire-save")).toBeNull();
  });
});
