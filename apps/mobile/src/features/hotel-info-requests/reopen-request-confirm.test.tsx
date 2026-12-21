import { fireEvent, screen, waitFor } from "../../test/render";
import {
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  routedFetch,
} from "./info-requests.test-utils";
import { ReopenRequestConfirm } from "./reopen-request-confirm";

/* Opening a merged form again (D-279): the note is optional, and staff read who tells the hotel. */

const REOPEN = `/hotels-admin/info-requests/${REQUEST_ID}/reopen`;

async function renderConfirm(
  sent: unknown[],
  recipientEmail: string | null = "desk@hotel.example",
) {
  const onClose = jest.fn();
  const request = requestFullFixture({ status: "merged", recipientEmail });
  await renderWithApi(
    <ReopenRequestConfirm open request={request} onClose={onClose} />,
    routedFetch({
      [REOPEN]: (init) => {
        sent.push(JSON.parse(String(init?.body)));
        return ok(requestFullFixture({ status: "changes_requested" }));
      },
    }),
  );
  return onClose;
}

describe("ReopenRequestConfirm (TW-100)", () => {
  it("opens the form again without a note, and says AMPM emails the hotel", async () => {
    const sent: unknown[] = [];
    const onClose = await renderConfirm(sent);
    expect(await screen.findByText(/We email them to say so\./)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("reopen-request-confirm"));
    await waitFor(() => expect(sent).toEqual([{ note: null }]));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("sends the note the hotel will read in the form", async () => {
    const sent: unknown[] = [];
    await renderConfirm(sent);
    await fireEvent.changeText(
      await screen.findByTestId("reopen-request-note"),
      "  Please add the new banquet hall.  ",
    );
    await fireEvent.press(screen.getByTestId("reopen-request-confirm"));
    await waitFor(() => expect(sent).toEqual([{ note: "Please add the new banquet hall." }]));
  });

  it("asks staff to tell the hotel themselves when there is no email address", async () => {
    await renderConfirm([], null);
    expect(await screen.findByText(/so tell them yourself\./)).toBeOnTheScreen();
  });
});
