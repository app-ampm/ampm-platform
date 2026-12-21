import type { HotelEnquiryStaffDetailView, MeResponse } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ActivityComposer } from "./activity-composer";
import {
  detailFixture,
  ENQUIRY_ID,
  enquiryFixture,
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
const ENQUIRY = `PATCH /consultancy-admin/enquiries/${ENQUIRY_ID}`;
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
    [ENQUIRY]: () => ok(enquiryFixture()),
    ...routes,
  };
  await renderWithApi(
    <ActivityComposer enquiry={detailFixture({ status: "awaiting_hotel", ...enquiry })} />,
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
    await press("Add to activity");
    const team = screen.getByTestId("activity-team-box");
    expect(within(team).getByText(uiCopy.internalPanel.label)).toBeOnTheScreen();
    expect(within(team).queryByTestId("activity-client-words")).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    await type("activity-team-words", RATE);
    await type("activity-client-words", NEWS);
    await press("Save");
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
    // The form is put away once it is saved.
    expect(screen.queryByTestId("activity-entry-form")).toBeNull();
  });

  it("says a reply saved without words for the client stayed with the team", async () => {
    const sent = await renderComposer();
    await press("Add to activity");
    await type("activity-team-words", RATE);
    await press("Save");
    expect(await screen.findByText("Saved for the team only.")).toBeOnTheScreen();
    expect(writes(sent)).toEqual([expect.objectContaining({ clientSummary: null })]);
  });

  it("does not carry the hotel's words into an update for the client", async () => {
    await renderComposer();
    await press("Add to activity");
    await type("activity-team-words", RATE);
    await press("Update for the client");
    expect(screen.queryByTestId("activity-team-words")).toBeNull();
    expect(screen.getByTestId("activity-client-words")).toHaveDisplayValue("");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    // Changing back finds what was typed.
    await press("Hotel's reply");
    expect(screen.getByTestId("activity-team-words")).toHaveDisplayValue(RATE);
  });

  it("keeps what was typed when it cannot be saved, and says why", async () => {
    await renderComposer({}, { [EVENTS]: () => failure("conflict", 409) });
    await press("Add to activity");
    await type("activity-team-words", RATE);
    await press("Save");
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled());
    expect(screen.getByTestId("activity-team-words")).toHaveDisplayValue(RATE);
  });
});

describe("ActivityComposer: the internal note", () => {
  it("writes the first note", async () => {
    const sent = await renderComposer();
    await press("Add an internal note");
    await type("internal-note-text", " GM away until Monday ");
    await press("Save note");
    expect(await screen.findByText("Internal note saved")).toBeOnTheScreen();
    expect(writes(sent)).toEqual([{ notesInternal: "GM away until Monday" }]);
  });

  it("changes a note, and an empty box removes it", async () => {
    const sent = await renderComposer({ notesInternal: "GM away" });
    await press("Edit the internal note");
    expect(screen.getByTestId("internal-note-text")).toHaveDisplayValue("GM away");
    expect(screen.getByRole("button", { name: "Save note" })).toBeDisabled();
    await type("internal-note-text", "");
    await press("Remove note");
    expect(await screen.findByText("Internal note removed")).toBeOnTheScreen();
    expect(writes(sent)).toEqual([{ notesInternal: null }]);
  });

  it("offers no note to someone the server does not send it to", async () => {
    await renderComposer({ notesInternal: undefined });
    expect(await screen.findByRole("button", { name: "Add to activity" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /internal note/ })).toBeNull();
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
