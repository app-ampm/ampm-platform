import type { HotelEnquiryStaffDetailView, MeResponse } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ActivityComposer } from "./activity-composer";
import {
  detailFixture,
  ENQUIRY_ID,
  eventFixture,
  failure,
  hotelTeamMeFixture,
  ok,
  renderWithApi,
  routedFetch,
  type Route,
  type SentRequest,
} from "./consultancy-admin.test-utils";

const EVENTS = `POST /consultancy-admin/enquiries/${ENQUIRY_ID}/events`;
const RATE = "Free, net rate 18,000";
const NEWS = "Your dates are free.";

async function renderComposer(
  enquiry: Partial<HotelEnquiryStaffDetailView> = {},
  routes: Record<string, Route> = {},
  me: MeResponse = hotelTeamMeFixture(),
): Promise<SentRequest[]> {
  const sent: SentRequest[] = [];
  const answers = {
    "GET /me": () => ok(me),
    [EVENTS]: () => ok(eventFixture({ eventType: "hotel_response", internalOnly: true })),
    ...routes,
  };
  await renderWithApi(
    <ActivityComposer
      enquiry={detailFixture({ status: "awaiting_hotel", ...enquiry })}
      callName="Ananya"
    />,
    routedFetch(answers, sent),
  );
  return sent;
}

const press = async (name: string): Promise<void> => {
  await fireEvent.press(await screen.findByRole("button", { name }));
};
const type = (testID: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(testID), text);
const writes = (sent: readonly SentRequest[]) =>
  sent.filter((request) => request.method !== "GET").map((request) => request.body);

describe("ActivityComposer: a hotel's reply", () => {
  it("saves the hotel's words for the team and the client's words apart", async () => {
    const sent = await renderComposer();
    const team = await screen.findByTestId("activity-team-box");
    expect(within(team).getByText(uiCopy.internalPanel.label)).toBeOnTheScreen();
    expect(within(team).queryByTestId("activity-client-words")).toBeNull();
    expect(screen.getByRole("button", { name: "Save for the team" })).toBeDisabled();
    await type("activity-team-words", RATE);
    await type("activity-client-words", NEWS);
    // The button says who will read what it saves.
    await press("Save, and tell Ananya");
    expect(await screen.findByText("Saved. The client has been notified.")).toBeOnTheScreen();
    expect(writes(sent)).toEqual([
      {
        eventType: "hotel_response",
        summary: RATE,
        clientSummary: NEWS,
        internalOnly: true,
        documentId: null,
      },
    ]);
    // The boxes are empty for the next words once it is saved, and ask for nothing yet.
    expect(screen.getByTestId("activity-team-words")).toHaveDisplayValue("");
    expect(screen.getByTestId("activity-client-words")).toHaveDisplayValue("");
    expect(screen.queryByText("Write what the hotel said")).toBeNull();
  });

  it("says a reply saved without words for the client stayed with the team", async () => {
    const sent = await renderComposer();
    await screen.findByTestId("activity-team-words");
    await type("activity-team-words", RATE);
    await press("Save for the team");
    expect(await screen.findByText("Saved for the team only.")).toBeOnTheScreen();
    expect(writes(sent)).toEqual([expect.objectContaining({ clientSummary: null })]);
  });

  it("does not carry the hotel's words into an update for the client", async () => {
    await renderComposer();
    await screen.findByTestId("activity-team-words");
    await type("activity-team-words", RATE);
    await press("For Ananya");
    expect(screen.queryByTestId("activity-team-words")).toBeNull();
    expect(screen.getByTestId("activity-client-words")).toHaveDisplayValue("");
    expect(screen.getByRole("button", { name: "Send to Ananya" })).toBeDisabled();
    // Changing back finds what was typed.
    await press("What the hotel said");
    expect(screen.getByTestId("activity-team-words")).toHaveDisplayValue(RATE);
  });

  it("keeps what was typed when it cannot be saved, and says why", async () => {
    await renderComposer({}, { [EVENTS]: () => failure("conflict", 409) });
    await screen.findByTestId("activity-team-words");
    await type("activity-team-words", RATE);
    await press("Save for the team");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Save for the team" })).toBeEnabled(),
    );
    expect(screen.getByTestId("activity-team-words")).toHaveDisplayValue(RATE);
  });
});

describe("ActivityComposer: who may write", () => {
  it("offers nothing to a reader, nor on a closed enquiry", async () => {
    const reader = await renderComposer({}, {}, { ...hotelTeamMeFixture(), roles: ["FA"] });
    await waitFor(() => expect(reader).toHaveLength(1));
    expect(screen.queryByRole("button")).toBeNull();
    await screen.unmount();
    const closed = await renderComposer({ status: "closed" });
    await waitFor(() => expect(closed).toHaveLength(1));
    expect(screen.queryByRole("button")).toBeNull();
  });
});
