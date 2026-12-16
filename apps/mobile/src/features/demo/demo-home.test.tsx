import { fireEvent, screen } from "../../test/render";
import { ME_DEMO, jsonResponse, portalApi, renderPortal } from "../portal/portal.fixtures";
import { buildDemoContact } from "./demo-contact.form";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));

beforeEach(() => mockPush.mockClear());

/** The portal's fake API for a demo prospect, recording every Talk to AMPM body it receives. */
function demoApi() {
  const sent: unknown[] = [];
  const base = portalApi(ME_DEMO);
  const fetchImpl: typeof fetch = async (input, init) => {
    if (init?.method === "POST" && String(input).endsWith("/crm/demo/contact")) {
      sent.push(JSON.parse(String(init.body)));
      return jsonResponse({ data: { sentAt: "2026-12-16T10:00:00Z" } }, 201);
    }
    return base(input, init);
  };
  return { fetchImpl, sent };
}

describe("DemoHome (DM-01, D-206)", () => {
  it("shows a demo prospect the demo home, not the plan page", async () => {
    await renderPortal(demoApi().fetchImpl);
    expect(await screen.findByText("Your AMPM demo")).toBeOnTheScreen();
    expect(screen.getByText("What's in the demo")).toBeOnTheScreen();
    expect(screen.getByTestId("demo-talk")).toBeOnTheScreen();
    expect(screen.queryByText("Activate hotel discovery")).toBeNull();
  });

  it("requests a call with a time that suits", async () => {
    const api = demoApi();
    await renderPortal(api.fetchImpl);
    await fireEvent.press(await screen.findByTestId("demo-talk-call"));
    await fireEvent.changeText(await screen.findByTestId("demo-contact-time"), "Weekday evenings");
    await fireEvent.press(screen.getByTestId("demo-contact-send"));
    expect(await screen.findByText("Sent to AMPM")).toBeOnTheScreen();
    expect(api.sent).toEqual([{ kind: "call", preferredTime: "Weekday evenings" }]);
  });

  it("asks for the question's text before sending it", async () => {
    const api = demoApi();
    await renderPortal(api.fetchImpl);
    await fireEvent.press(await screen.findByTestId("demo-talk-question"));
    await fireEvent.press(await screen.findByTestId("demo-contact-send"));
    expect(await screen.findByText("Write your question")).toBeOnTheScreen();
    expect(api.sent).toEqual([]);
  });

  it("opens the demo hotels", async () => {
    await renderPortal(demoApi().fetchImpl);
    await fireEvent.press(await screen.findByRole("button", { name: "Browse the demo hotels" }));
    expect(mockPush).toHaveBeenCalledWith("/hotels");
  });
});

describe("buildDemoContact", () => {
  it("leaves blank fields out and keeps the time for a call only", () => {
    expect(buildDemoContact({ kind: "call", message: " ", preferredTime: " Evenings " })).toEqual({
      ok: true,
      body: { kind: "call", preferredTime: "Evenings" },
    });
    expect(
      buildDemoContact({ kind: "question", message: "Lake view?", preferredTime: "x" }),
    ).toEqual({ ok: true, body: { kind: "question", message: "Lake view?" } });
    expect(buildDemoContact({ kind: "question", message: "", preferredTime: "" })).toEqual({
      ok: false,
      error: "Write your question",
    });
  });
});
