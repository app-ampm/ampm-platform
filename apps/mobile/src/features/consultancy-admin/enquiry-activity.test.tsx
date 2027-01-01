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
    expect(
      within(team).getByText(/^What the hotel told us\. .+ never sees this$/),
    ).toBeOnTheScreen();
    expect(within(team).queryByText(/^To /)).toBeNull();
    const client = screen.getByTestId(`activity-${CLIENT_WORDS.id}`);
    expect(within(client).getByText(NEWS)).toBeOnTheScreen();
    expect(within(client).getByText(/^To /)).toBeOnTheScreen();
    expect(within(client).queryByText(/never sees this/)).toBeNull();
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
      await screen.findByText(
        "Nothing more yet. Hotel replies, notes and status changes appear here.",
      ),
    ).toBeOnTheScreen();
  });

  it("says of what merely happened who can see it, on a line of its own", async () => {
    const moved = eventFixture({ eventType: "status_change", summary: null, internalOnly: true });
    await renderActivity([moved]);
    const line = await screen.findByTestId(`activity-${moved.id}`);
    expect(within(line).getByText(/never sees this$/)).toBeOnTheScreen();
  });

  it("ends with what the client asked, which is never the team's side", async () => {
    const enquiry = detailFixture({ events: [HOTEL_WORDS], notesClient: "Is the lawn free?" });
    await renderWithApi(
      <EnquiryActivity enquiry={enquiry} />,
      routedFetch({ "GET /me": () => ok(hotelTeamMeFixture()) }),
    );
    const note = await screen.findByTestId("enquiry-client-note");
    expect(within(note).getByText("Is the lawn free?")).toBeOnTheScreen();
    await choose("Team only");
    expect(screen.queryByTestId("enquiry-client-note")).toBeNull();
  });

  it("says when one side has nothing to show", async () => {
    await renderActivity([CLIENT_WORDS]);
    await choose("Team only");
    expect(screen.getByText("Nothing kept to the team yet.")).toBeOnTheScreen();
  });
});
