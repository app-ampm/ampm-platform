import type { GuestSettings } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  GUEST_SETTINGS,
  ok,
  renderWithApi,
  TODAY,
  WEDDING,
  WEDDING_ID,
  weddingSummaryFixture,
  written,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import {
  AGREED,
  EACH_SIDE,
  INVITATIONS,
  invitationFixture,
  listed,
  versionFixture,
  answered,
} from "../wedding-invitations/wedding-invitations.test-utils";
import { BATCH_ID, BATCHES, checkFixture, sendingApi, onIt } from "./guest-messages.test-utils";
import { SendInvitationScreen } from "./send-invitation-screen";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: mockReplace,
    canGoBack: () => true,
  }),
}));

/** Another they said yes to, whose two sides read words of their own. */
const SUITE = invitationFixture({
  id: "018f0000-0000-7000-8000-000000380009",
  title: "The invitation",
  channels: ["email", "whatsapp"],
  status: "approved",
  versions: [versionFixture({ ...answered("approved"), words: [...EACH_SIDE] })],
});
const BOTH = {
  [INVITATIONS]: () => ok({ items: [AGREED, SUITE].map(listed) }),
  [`${INVITATIONS}/${SUITE.id}`]: () => ok(SUITE),
};

const open = async (api: WeddingsApi, invitationId?: string) => {
  await renderWithApi(
    <SendInvitationScreen projectId={WEDDING_ID} invitationId={invitationId} />,
    api.fetch,
  );
  return api;
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const choose = async (field: string, option: string) => {
  await press(field);
  await fireEvent.press(await screen.findByRole("radio", { name: option }));
};
/** What was asked of the server at one address, the last first. */
const askedAt = ({ sent }: WeddingsApi, path: string) =>
  sent.filter((each) => each.path.endsWith(path)).map(({ body }) => body);

beforeEach(() => {
  setToday(TODAY);
  mockReplace.mockClear();
});

describe("sending an invitation (TW-41, D-373)", () => {
  it("says whom it reaches and how, asks once more, then opens what was sent", async () => {
    const api = await open(sendingApi());
    const check = within(await screen.findByTestId("batch-check"));
    expect(await check.findByText("Ready for 73 homes")).toBeOnTheScreen();
    const ways = within(screen.getByTestId("batch-ways"));
    for (const way of ["By WhatsApp: 60 homes", "By email: 10 homes", "By hand: 3 homes"]) {
      expect(ways.getByLabelText(way)).toBeOnTheScreen();
    }
    expect(check.getByText(/1 home has no number or email/)).toBeOnTheScreen();
    expect(await screen.findByText("Join us in Udaipur in January.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Send it to 73 homes" }));
    expect(written(api)).not.toContainEqual(expect.objectContaining({ path: BATCHES }));
    const asked = within(screen.getByTestId("batch-confirm"));
    expect(asked.getByText("Send “Save the date” to 73 homes?")).toBeOnTheScreen();
    expect(
      asked.getByText(/60 by WhatsApp, 10 by email and 3 for you to send by hand\./),
    ).toBeOnTheScreen();
    await fireEvent.press(asked.getByRole("button", { name: "Send it to 73 homes" }));
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: "/weddings/[projectId]/invitations/sent/[batchId]",
        params: { projectId: WEDDING_ID, batchId: BATCH_ID },
      }),
    );
    expect(written(api).filter(({ path }) => path === BATCHES)).toEqual([
      expect.objectContaining({
        body: expect.objectContaining({
          invitationId: AGREED.id,
          channel: "whatsapp",
          sendAt: null,
        }) as unknown,
      }),
    ]);
  });

  it("counts again with every choice, and holds the sending until its time is right", async () => {
    const api = await open(sendingApi());
    await screen.findByTestId("batch-check");
    await choose("batch-side", "Groom’s side");
    await waitFor(() =>
      expect(askedAt(api, "/check").at(-1)).toMatchObject({ side: "groom", language: null }),
    );
    await choose("batch-when", "At a time");
    expect(screen.getByText(/^Write the day and the time/)).toBeOnTheScreen();
    expect(screen.getByTestId("batch-send")).toBeDisabled();
  });

  it("offers those who have it already only once there are some", async () => {
    const api = sendingApi(onIt("RG"), {
      [`${BATCHES}/check`]: () => ok(checkFixture({ homes: 0, unreachable: 0, haveItAlready: 74 })),
    });
    await open(api);
    expect(await screen.findByText("Nobody is left to send it to")).toBeOnTheScreen();
    expect(screen.getByTestId("batch-send")).toBeDisabled();
    await press("batch-again");
    await waitFor(() => expect(askedAt(api, "/check").at(-1)).toMatchObject({ again: true }));
  });

  it("lets the phone guests can ring be written there, and counts again once it is", async () => {
    let settings: GuestSettings = { ...GUEST_SETTINGS, rsvpPhone: null };
    const api = sendingApi(onIt("RG"), {
      [`${WEDDING}/guest-settings`]: (init) => {
        if (init?.method === "PUT") settings = GUEST_SETTINGS;
        return ok(settings);
      },
      [`${BATCHES}/check`]: () =>
        settings.rsvpPhone ? ok(checkFixture()) : failure("CONFLICT", 409, "Write the phone"),
    });
    await open(api);
    expect(await screen.findByText("Guests have nobody to ring yet")).toBeOnTheScreen();
    expect(screen.queryByTestId("batch-refusal")).toBeNull();
    expect(screen.queryByTestId("batch-send")).toBeNull();
    await fireEvent.press(screen.getByText("Write the phone"));
    await fireEvent.changeText(await screen.findByTestId("asking-phone"), "+911234567090");
    await press("asking-save");
    expect(await screen.findByTestId("batch-check")).toBeOnTheScreen();
    expect(screen.queryByTestId("phone-needed")).toBeNull();
    expect(screen.getByTestId("batch-send")).toBeEnabled();
  });

  it("asks whose words the households of both sides read, before it goes", async () => {
    const api = sendingApi(onIt("SA"), {
      ...BOTH,
      [`${BATCHES}/check`]: () => ok(checkFixture({ needSide: 4 })),
    });
    await open(api, SUITE.id);
    expect(
      await screen.findByText(/^4 homes are of both sides, or of neither\./),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("batch-send")).toBeDisabled();
    const ask = within(screen.getByTestId("batch-others"));
    await fireEvent.press(ask.getByRole("tab", { name: "Groom’s side" }));
    await waitFor(() => expect(screen.getByTestId("batch-send")).toBeEnabled());
    expect(askedAt(api, "/check").at(-1)).toMatchObject({ othersRead: "groom" });
  });

  it("opens on the one its address names, and goes to another", async () => {
    await open(sendingApi(onIt("RG"), BOTH), SUITE.id);
    expect(await screen.findByText("The Sharmas invite you.")).toBeOnTheScreen();
    await choose("send-which", "Save the date");
    expect(await screen.findByText("Join us in Udaipur in January.")).toBeOnTheScreen();
  });

  it("sends the words of the side that is looked at to whoever asks, by email", async () => {
    const api = await open(sendingApi(onIt("RG"), BOTH), SUITE.id);
    await fireEvent.press(await screen.findByRole("radio", { name: "Groom’s side" }));
    await press("batch-to-me");
    expect(await screen.findByText("It’s on its way to your email")).toBeOnTheScreen();
    expect(askedAt(api, "/try")).toEqual([
      { invitationId: SUITE.id, language: "en", side: "groom" },
    ]);
  });

  it("says why the server won't have it", async () => {
    const words = "The family no longer stands by these words.";
    await open(
      sendingApi(onIt("RG"), {
        [`${BATCHES}/check`]: () => failure("conflict", 409, words),
      }),
    );
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.queryByTestId("batch-send")).toBeNull();
  });
});

describe("where there is nothing to send, or nobody who may", () => {
  it("says what has to happen first", async () => {
    await open(sendingApi(onIt("RG"), { [INVITATIONS]: () => ok({ items: [] }) }));
    expect(await screen.findByText("Nothing is ready to go")).toBeOnTheScreen();
  });

  it("is not for a Project Manager, who reads what went", async () => {
    const api = await open(
      sendingApi(onIt("PM"), {
        "/projects-admin/weddings": () =>
          ok({ items: [weddingSummaryFixture()], nextCursor: null }),
      }),
    );
    expect(await screen.findByTestId("send-not-theirs")).toBeOnTheScreen();
    expect(askedAt(api, "/check")).toEqual([]);
  });

  it("is not there while the guest list is off", async () => {
    await open(sendingApi(onIt("SA", ["weddings"])));
    expect(await screen.findByTestId("send-not-theirs")).toHaveTextContent(/isn’t open yet/);
  });
});
