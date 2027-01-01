import type * as ReactModule from "react";

import { act, fireEvent, screen, within } from "../../test/render";
import { LeadDetailScreen } from "./lead-detail-screen";
import {
  LEAD_ID,
  STAFF_USER_ID,
  activityFixture,
  leadDetailFetch,
  leadFixture,
  ok,
  renderWithApi,
  type FetchFn,
} from "./sales.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does (a plain mock would let React Compiler skip the re-render).
 * Its width picks the layout: one column below 1024, ALead's two columns from there.
 */
const mockWindow = { width: 1440, listeners: new Set<() => void>() };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => {
  const react = jest.requireActual<typeof ReactModule>("react");
  const subscribe = (listener: () => void) => {
    mockWindow.listeners.add(listener);
    return () => mockWindow.listeners.delete(listener);
  };
  return {
    __esModule: true,
    default: function useMockWindowDimensions() {
      const width = react.useSyncExternalStore(subscribe, () => mockWindow.width);
      return { width, height: 900, scale: 2, fontScale: 1 };
    },
  };
});

/** Resizes the window, telling every component that reads it (a tablet turning, a window resized). */
async function resizeTo(width: number): Promise<void> {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

const ACTIVITIES_PATH = `/crm/leads/${LEAD_ID}/activities`;

/** An owned lead at `contacted`: Advance shows in the header, the manage card offers Close. */
const OWNED = leadFixture({
  status: "contacted",
  ownerUserId: STAFF_USER_ID,
  ownerName: "Sameer Sales",
});

async function renderDetail(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<LeadDetailScreen leadId={LEAD_ID} />, fetchImpl);
}

/** The composition's direction: its columns side by side, or stacked. */
const direction = (): string => String(screen.getByTestId("lead-columns").props.className);

/** The lead's panels in reading order. */
const panelOrder = (): unknown[] =>
  screen
    .getAllByTestId(/^lead-(banner|activity|wishes|questionnaire|demo|contact)$/)
    .map((panel) => panel.props.testID);

beforeEach(() => {
  mockWindow.width = 1440;
});

describe("LeadDetailScreen layout (ALead)", () => {
  it("stacks what to do next first below 1024, then what happened, the wishes, who they are and the demo", async () => {
    mockWindow.width = 900;
    await renderDetail(leadDetailFetch(leadFixture()));
    await screen.findByTestId("lead-contact");
    expect(direction()).toContain("flex-col");
    expect(panelOrder()).toEqual([
      "lead-banner",
      "lead-activity",
      "lead-wishes",
      "lead-contact",
      "lead-demo",
    ]);
  });

  it("sets what happened beside what to do next, who they are and the demo from 1024", async () => {
    await renderDetail(leadDetailFetch(leadFixture()));
    await screen.findByTestId("lead-contact");
    const columns = screen.getByTestId("lead-columns");
    expect(columns.props.className).toContain("flex-row");
    const [main] = columns.children as unknown as Parameters<typeof within>[0][];
    expect(within(main).getByTestId("lead-activity")).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("lead-side"))
        .getAllByTestId(/^lead-(banner|demo|contact)$/)
        .map((panel) => panel.props.testID),
    ).toEqual(["lead-banner", "lead-contact", "lead-demo"]);
  });

  it("puts the next stage beside the stages, and the invitation on the card with the next step", async () => {
    await renderDetail(leadDetailFetch(OWNED));
    expect(await screen.findByTestId("lead-unassign")).toBeOnTheScreen();
    const stages = within(screen.getByTestId("lead-stages"));
    expect(stages.getByRole("button", { name: "Move to introduced" })).toBeOnTheScreen();
    const next = within(screen.getByTestId("lead-banner"));
    expect(next.getByText("Plan the next call")).toBeOnTheScreen();
    expect(next.getByRole("button", { name: "Invite to subscribe" })).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("lead-activity")).getByRole("button", { name: "Add a note" }),
    ).toBeOnTheScreen();
  });
});

describe("LeadDetailScreen across 1024", () => {
  it("keeps the note sheet open with its draft when the window narrows and widens", async () => {
    const bodies: unknown[] = [];
    const activities = (init: RequestInit | undefined) => {
      if (init?.method !== "POST") return ok({ items: [] });
      bodies.push(JSON.parse(String(init.body)));
      return ok(activityFixture());
    };
    await renderDetail(leadDetailFetch(OWNED, { [ACTIVITIES_PATH]: activities }));
    await fireEvent.press(await screen.findByTestId("lead-activity-add"));
    const sheet = within(await screen.findByTestId("lead-activity-sheet"));
    await fireEvent.press(sheet.getByText("WhatsApp"));
    await fireEvent.changeText(screen.getByTestId("activity-summary"), "Sent three hotels");
    // The columns swap places but stay the same instances: moved, never remounted.
    const activity = screen.getByTestId("lead-activity");
    const side = screen.getByTestId("lead-side");
    expect(direction()).toContain("flex-row");
    await resizeTo(900);
    expect(direction()).toContain("flex-col");
    expect(panelOrder()[0]).toBe("lead-banner");
    expect(screen.getByTestId("lead-activity")).toBe(activity);
    expect(screen.getByTestId("lead-side")).toBe(side);
    expect(screen.getByTestId("activity-summary")).toHaveDisplayValue("Sent three hotels");
    await resizeTo(1440);
    expect(direction()).toContain("flex-row");
    expect(panelOrder()[0]).toBe("lead-activity");
    expect(screen.getByTestId("lead-activity")).toBe(activity);
    expect(screen.getByTestId("lead-side")).toBe(side);
    expect(screen.getByTestId("activity-summary")).toHaveDisplayValue("Sent three hotels");
    await fireEvent.press(screen.getByTestId("lead-activity-submit"));
    expect(await screen.findByText("Note added")).toBeOnTheScreen();
    expect(bodies).toEqual([{ activityType: "whatsapp", summary: "Sent three hotels" }]);
  });

  it("keeps the close-lead sheet and its typed reason across 1024", async () => {
    await renderDetail(leadDetailFetch(OWNED));
    await fireEvent.press(await screen.findByTestId("lead-close"));
    await fireEvent.changeText(await screen.findByTestId("lead-close-reason"), "Chose a planner");
    expect(direction()).toContain("flex-row");
    await resizeTo(900);
    expect(direction()).toContain("flex-col");
    expect(screen.getByTestId("lead-close-reason")).toHaveDisplayValue("Chose a planner");
    await resizeTo(1440);
    expect(direction()).toContain("flex-row");
    expect(screen.getByTestId("lead-close-reason")).toHaveDisplayValue("Chose a planner");
  });
});
