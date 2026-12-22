import { failure, type Route } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  routedFetch,
} from "./info-requests.test-utils";
import { RequestChangesSheet } from "./request-changes-sheet";

/* Asking the hotel for changes (D-280): staff read what happens to the link, and why it is refused. */

const CHANGES = `/hotels-admin/info-requests/${REQUEST_ID}/request-changes`;
const NOTE = "Please add the new banquet hall.";
const TOO_LATE = "This form's link ended too long ago to ask for changes.";

async function renderSheet(answer: Route, recipientEmail: string | null = "desk@hotel.example") {
  const onClose = jest.fn();
  const request = requestFullFixture({ status: "submitted", recipientEmail });
  await renderWithApi(
    <RequestChangesSheet open request={request} onClose={onClose} />,
    routedFetch({ [CHANGES]: answer }),
  );
  return onClose;
}

async function ask(): Promise<void> {
  await fireEvent.changeText(await screen.findByTestId("request-changes-note"), NOTE);
  await fireEvent.press(screen.getByTestId("request-changes-confirm"));
}

const sentBack: Route = () => ok(requestFullFixture({ status: "changes_requested" }));

describe("RequestChangesSheet (TW-100)", () => {
  it("says the hotel uses the link it has and that AMPM emails it, then closes once sent", async () => {
    const onClose = await renderSheet(sentBack);
    expect(
      await screen.findByText(/with the link it already has\. We email them/),
    ).toBeOnTheScreen();
    await ask();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("asks staff to tell the hotel themselves when there is no email address", async () => {
    await renderSheet(sentBack, null);
    expect(await screen.findByText(/so tell them yourself\./)).toBeOnTheScreen();
  });

  it("stays open with the reason when the link ended too long ago, keeping the note", async () => {
    const onClose = await renderSheet(() => failure("conflict", 409, TOO_LATE));
    await ask();
    expect((await screen.findAllByText(TOO_LATE)).length).toBeGreaterThan(0);
    expect(screen.getByTestId("request-changes-note")).toHaveProp("value", NOTE);
    expect(onClose).not.toHaveBeenCalled();
  });
});
