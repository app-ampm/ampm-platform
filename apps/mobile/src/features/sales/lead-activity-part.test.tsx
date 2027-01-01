import { failure, ok, pendingFetch, renderWithApi, routedFetch } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { LeadActivityPart } from "./lead-activity-part";
import { LEAD_ID, activityFixture, leadFixture, staffMeFixture } from "./sales.test-utils";

const PATH = `/crm/leads/${LEAD_ID}/activities`;
const mockAdd = jest.fn();

const card = (lead = leadFixture()) => <LeadActivityPart lead={lead} onAdd={mockAdd} />;

beforeEach(() => {
  mockAdd.mockClear();
  setToday("2026-12-21T06:30:00.000Z");
});

describe("LeadActivityPart (ALead)", () => {
  it("holds the list's place with a skeleton while it loads", async () => {
    await renderWithApi(card(), pendingFetch);
    expect(screen.getByText("What’s happened")).toBeOnTheScreen();
    expect(screen.getByTestId("lead-activity-loading")).toBeOnTheScreen();
  });

  it("ends with where the lead came from and what they asked for", async () => {
    await renderWithApi(card(), routedFetch({ [PATH]: () => ok({ items: [] }) }));
    expect(
      await screen.findByText("Came to us through Instagram. Asked for a demo"),
    ).toBeOnTheScreen();
    expect(screen.getByText("1 November, 16:18")).toBeOnTheScreen();
  });

  it("leaves the call that is planned to the card beside it", async () => {
    const lead = leadFixture({ nextFollowUpAt: "2026-12-24T06:30:00.000Z" });
    await renderWithApi(card(lead), routedFetch({ [PATH]: () => ok({ items: [] }) }));
    expect(await screen.findByText(/^Came to us through Instagram/)).toBeOnTheScreen();
    expect(screen.queryByText(/24 December/)).toBeNull();
  });

  it("points a round of answers to their own card", async () => {
    const answers = activityFixture({ activityType: "questionnaire", summary: null });
    await renderWithApi(card(), routedFetch({ [PATH]: () => ok({ items: [answers] }) }));
    expect(await screen.findByText(/The answers are kept below\.$/)).toBeOnTheScreen();
  });

  it("says when it could not load, and tries again", async () => {
    let isDown = true;
    await renderWithApi(
      card(),
      routedFetch({ [PATH]: () => (isDown ? failure("internal", 500) : ok({ items: [] })) }),
    );
    const retry = await screen.findByText("Try again");
    isDown = false;
    await fireEvent.press(retry);
    expect(await screen.findByText(/^Came to us through Instagram/)).toBeOnTheScreen();
  });

  it("offers a note to who may edit an open lead", async () => {
    await renderWithApi(
      card(),
      routedFetch({ [PATH]: () => ok({ items: [] }), "/me": () => ok(staffMeFixture(["SM"])) }),
    );
    await fireEvent.press(await screen.findByTestId("lead-activity-add"));
    expect(mockAdd).toHaveBeenCalledTimes(1);
  });

  it("takes no more notes once the lead has closed", async () => {
    await renderWithApi(
      card(leadFixture({ status: "closed" })),
      routedFetch({ [PATH]: () => ok({ items: [] }), "/me": () => ok(staffMeFixture(["SM"])) }),
    );
    expect(await screen.findByText(/^Came to us through Instagram/)).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-activity-add")).toBeNull();
  });
});
