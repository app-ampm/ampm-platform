import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import {
  detailFixture,
  eventFixture,
  hotelTeamMeFixture,
  ok,
  renderWithApi,
  routedFetch,
} from "./consultancy-admin.test-utils";
import { EnquiryActivity } from "./enquiry-activity";

const RATE = "Sales manager: free, net rate 18,000 a room.";
const NEWS = "The lawn is free on the 13th.";

/** A hotel's reply as the server keeps it (D-261): its own words for the team, then the client's. */
const HOTEL_WORDS = eventFixture({
  id: "018f0000-0000-7000-8000-0000000007c2",
  eventType: "hotel_response",
  summary: RATE,
  internalOnly: true,
});
const CLIENT_WORDS = eventFixture({ eventType: "hotel_response", summary: NEWS });

const renderActivity = (events: ReturnType<typeof eventFixture>[]) =>
  renderWithApi(
    <EnquiryActivity enquiry={detailFixture({ events })} />,
    routedFetch({ "GET /me": () => ok(hotelTeamMeFixture()) }),
  );

const choose = (name: string) => fireEvent.press(screen.getByRole("tab", { name }));

describe("EnquiryActivity", () => {
  it("tells the hotel's own words plainly apart from what the client reads", async () => {
    await renderActivity([HOTEL_WORDS, CLIENT_WORDS]);
    const team = await screen.findByTestId(`activity-${HOTEL_WORDS.id}`);
    expect(within(team).getByText(RATE)).toBeOnTheScreen();
    expect(within(team).getByText(uiCopy.internalPanel.label)).toBeOnTheScreen();
    expect(within(team).queryByText("The client sees this")).toBeNull();
    const client = screen.getByTestId(`activity-${CLIENT_WORDS.id}`);
    expect(within(client).getByText(NEWS)).toBeOnTheScreen();
    expect(within(client).getByText("The client sees this")).toBeOnTheScreen();
    expect(within(client).queryByText(uiCopy.internalPanel.label)).toBeNull();
    expect(within(client).queryByText(RATE)).toBeNull();
  });

  it("shows one side of the thread at a time", async () => {
    await renderActivity([HOTEL_WORDS, CLIENT_WORDS]);
    await choose("Team only");
    expect(screen.getByText(RATE)).toBeOnTheScreen();
    expect(screen.queryByText(NEWS)).toBeNull();
    await choose("Client sees");
    expect(screen.getByText(NEWS)).toBeOnTheScreen();
    expect(screen.queryByText(RATE)).toBeNull();
    await choose("All");
    expect(screen.getByText(RATE)).toBeOnTheScreen();
    expect(screen.getByText(NEWS)).toBeOnTheScreen();
  });

  it("says when nothing has happened yet", async () => {
    await renderActivity([]);
    expect(
      await screen.findByText("Nothing yet. Hotel replies, notes and status changes appear here."),
    ).toBeOnTheScreen();
  });

  it("says when one side has nothing to show", async () => {
    await renderActivity([CLIENT_WORDS]);
    await choose("Team only");
    expect(screen.getByText("Nothing kept to the team yet.")).toBeOnTheScreen();
  });
});
