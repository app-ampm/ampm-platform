import { fireEvent, screen } from "../../test/render";
import { jsonResponse } from "../../test/api";
import {
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  routedFetch,
} from "./info-requests.test-utils";
import { canRemind, reminderOutcomeText, RemindButton } from "./remind-button";

/*
 * TW-99's Remind (Slice 14, D-201): offered only while the hotel is filling in the form, its link stands
 * and AMPM entered a recipient; the toast says what became of the email, or the API's refusal. Synthetic
 * data only.
 */

const REMIND = `/hotels-admin/info-requests/${REQUEST_ID}/remind`;

describe("canRemind", () => {
  it("allows an open or sent-back request with a recipient and a standing link, nothing else", () => {
    expect(canRemind(requestFullFixture())).toBe(true);
    expect(canRemind(requestFullFixture({ status: "changes_requested" }))).toBe(true);
    expect(canRemind(requestFullFixture({ status: "submitted" }))).toBe(false);
    expect(canRemind(requestFullFixture({ isExpired: true }))).toBe(false);
    expect(canRemind(requestFullFixture({ recipientEmail: null }))).toBe(false);
  });
});

describe("reminderOutcomeText", () => {
  it("names the recipient when emailed, and why not otherwise", () => {
    expect(reminderOutcomeText("queued", "a@b.example")).toBe("Reminder emailed to a@b.example");
    expect(reminderOutcomeText("mode_off", null)).toBe("Not sent, because hotel forms are off");
  });
});

describe("RemindButton", () => {
  it("sends the reminder and says it was emailed", async () => {
    const posted: string[] = [];
    await renderWithApi(
      <RemindButton request={requestFullFixture()} />,
      routedFetch({
        [REMIND]: (init) => {
          posted.push(init?.method ?? "GET");
          return ok({ request: requestFullFixture(), email: "queued" });
        },
      }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Remind" }));
    expect(await screen.findByText("Reminder emailed to sales@lakeside.example")).toBeOnTheScreen();
    expect(posted).toEqual(["POST"]);
  });

  it("shows the API's refusal, such as a reminder in the last day", async () => {
    const message =
      "A reminder went in the last day: the next may go after 2026-12-17T04:30:00.000Z";
    await renderWithApi(
      <RemindButton request={requestFullFixture()} />,
      routedFetch({ [REMIND]: () => jsonResponse({ error: { code: "conflict", message } }, 409) }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Remind" }));
    expect(await screen.findByText(message)).toBeOnTheScreen();
  });
});
