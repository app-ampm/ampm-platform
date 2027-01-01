import type { GuestReminders } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { failure, ok, renderWithApi, TODAY, type WeddingsApi } from "../guests/guests.test-utils";
import {
  AGREED,
  invitationFixture,
  listed,
  NOT_WRITTEN,
} from "../wedding-invitations/wedding-invitations.test-utils";
import { WEDDING_ID } from "../weddings/weddings.test-utils";
import { onIt, REMINDERS, remindersFixture, sendingApi } from "./guest-messages.test-utils";
import { reminderFacts, remindersReady, rhythmWords, thenWords } from "./reminders.format";
import { RemindersPanel } from "./reminders-panel";

const FIRST = listed(invitationFixture({ ...AGREED, type: "reminder", title: "First reminder" }));
const HINDI = listed(
  invitationFixture({ ...AGREED, id: NOT_WRITTEN.id, type: "reminder", title: "In Hindi" }),
);
const chosen = { id: FIRST.id, title: FIRST.title, isAgreed: true };
const ON = remindersFixture({ invitation: chosen, next: { on: "2026-11-12", homes: 34 } });

const remindersApi = (
  reminders: GuestReminders,
  role: "RG" | "PM" = "RG",
  put = () => ok(ON),
): WeddingsApi =>
  sendingApi(onIt(role), {
    [REMINDERS]: (init) => (init?.method === "PUT" ? put() : ok(reminders)),
  });
const open = async (api: WeddingsApi, invitations = [FIRST]) => {
  await renderWithApi(
    <RemindersPanel projectId={WEDDING_ID} invitations={[...invitations, listed(NOT_WRITTEN)]} />,
    api.fetch,
  );
  return api;
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const wrote = ({ sent }: WeddingsApi) =>
  sent.filter(({ method }) => method === "PUT").map(({ body }) => body);

beforeEach(() => setToday(TODAY));

describe("the reminders that go by themselves (D-375)", () => {
  it("switches them on with the one the family said yes to", async () => {
    const api = await open(remindersApi(remindersFixture()));
    expect(await screen.findByText("Off")).toBeOnTheScreen();
    await press("reminders-choose");
    await press("reminders-save");
    expect(await screen.findByText("Reminders go out by themselves")).toBeOnTheScreen();
    expect(wrote(api)).toEqual([
      { invitationId: FIRST.id, hindiInvitationId: null, othersRead: null },
    ]);
    expect(await screen.findByText("12 November, to 34 homes")).toBeOnTheScreen();
  });

  it("asks whose words the others read once a reminder has words for each side", async () => {
    let tries = 0;
    const put = () => {
      tries += 1;
      if (tries > 1) return ok(ON);
      const details = [{ path: "othersRead", message: "Say whose words" }];
      return Response.json(
        { error: { code: "validation_failed", message: "No", details } },
        { status: 400 },
      );
    };
    const api = await open(remindersApi(remindersFixture(), "RG", put), [FIRST, HINDI]);
    await press("reminders-choose");
    await press("reminders-which");
    await press(`reminders-which-option-${FIRST.id}`);
    await press("reminders-hindi");
    await press(`reminders-hindi-option-${HINDI.id}`);
    await press("reminders-save");
    expect(await screen.findByText(/Each side has its own words/)).toBeOnTheScreen();
    expect(screen.getByTestId("reminders-save")).toBeDisabled();
    await fireEvent.press(screen.getByRole("tab", { name: "Groom’s side" }));
    await press("reminders-save");
    const asked = { invitationId: FIRST.id, hindiInvitationId: HINDI.id };
    await waitFor(() => expect(wrote(api).at(-1)).toEqual({ ...asked, othersRead: "groom" }));
  });

  it("stops them", async () => {
    const api = await open(remindersApi(ON, "RG", () => ok(remindersFixture())));
    await press("reminders-stop");
    expect(await screen.findByText("No reminder goes any more")).toBeOnTheScreen();
    expect(wrote(api)).toEqual([{ invitationId: null }]);
  });

  it("says what is missing before they can be switched on", async () => {
    await open(remindersApi(remindersFixture()), []);
    expect(await screen.findByText(/have the family say yes to it first/)).toBeOnTheScreen();
    expect(screen.queryByTestId("reminders-choose")).toBeNull();
  });

  it("is only to read for the Project Manager", async () => {
    await open(remindersApi(ON, "PM"));
    expect(await screen.findByText("First reminder")).toBeOnTheScreen();
    expect(screen.queryByTestId("reminders-stop")).toBeNull();
  });

  it("can be tried again when they could not be read", async () => {
    await open(sendingApi(onIt("RG"), { [REMINDERS]: () => failure("internal", 500) }));
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });
});

describe("the reminders in words", () => {
  const every = (times: number, everyDays = 7) =>
    rhythmWords({ everyDays, times, callAfterDays: 0 });

  it("say how often, and what comes after", () => {
    expect(every(1, 1)).toBe("1 day after the invitation");
    expect(every(2)).toBe("7 days after the invitation, and once more 7 days later");
    expect(every(3)).toBe("Every 7 days after the invitation, 3 times");
    const policy = { everyDays: 7, times: 2, callAfterDays: 2 };
    expect(thenWords(policy)).toBe("Then they are on the list to call, 2 days later");
    expect(thenWords({ ...policy, callAfterDays: 0 })).toMatch(/the same day/);
  });

  it("say that one does not go once the family took its yes back", () => {
    const facts = reminderFacts(
      { ...ON, invitation: { ...chosen, isAgreed: false }, othersRead: "bride", next: null },
      new Date(TODAY),
    );
    expect(facts.map(({ key }) => key)).toEqual(["what", "others", "when", "next"]);
    expect(facts[0]?.detail).toMatch(/no longer there/);
    expect(facts.at(-1)?.value).toBe("None due now");
    expect(reminderFacts(remindersFixture(), new Date(TODAY))).toEqual([]);
  });

  it("are chosen from the reminders the family agreed to alone", () => {
    expect(remindersReady([FIRST, listed(AGREED), listed(NOT_WRITTEN)])).toEqual([FIRST]);
  });
});
