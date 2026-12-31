import { Linking } from "react-native";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  KAPOOR_ID,
  ok,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import {
  AT_HAND_ID,
  BATCH,
  BATCH_ID,
  batchFixture,
  BY_AMAN,
  FAILED_ID,
  HAND,
  HAND_WORDS,
  MESSAGES,
  page,
  SENT_ID,
  sendingApi,
  onIt,
} from "./guest-messages.test-utils";
import { SentBatchScreen } from "./sent-batch-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const open = async (api: WeddingsApi) => {
  await renderWithApi(<SentBatchScreen projectId={WEDDING_ID} batchId={BATCH_ID} />, api.fetch);
  return api;
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const posted = ({ sent }: WeddingsApi, path: string) =>
  sent.filter((each) => each.method === "POST" && each.path === path).map(({ body }) => body);

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("what was sent (TW-41, D-373)", () => {
  it("says how far the batch came, and opens on what is there to send by hand", async () => {
    await open(sendingApi());
    expect(
      await screen.findByRole("header", { name: "Save the date, groom’s side" }),
    ).toBeOnTheScreen();
    expect(screen.getByText(/WhatsApp, 6 November, by Aman Verma$/)).toBeOnTheScreen();
    expect(screen.getByTestId("batch-figures-homes")).toHaveTextContent(/5/);
    expect(screen.getByTestId("batch-figures-failed")).toHaveTextContent("1Didn’t arrive");
    const failed = within(screen.getByTestId("batch-failed"));
    expect(failed.getByText("1 message didn’t arrive")).toBeOnTheScreen();
    expect(screen.getByTestId("batch-view-by_hand")).toBeSelected();
    await press("batch-view-all");
    expect(await screen.findByTestId(`message-${FAILED_ID}`)).toHaveTextContent(
      /The email came back/,
    );
    await press(`message-${SENT_ID}`);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/[projectId]/[householdId]",
      params: { projectId: WEDDING_ID, householdId: KAPOOR_ID },
    });
  });

  it("sends the failed again, and calls off the rest once it is said twice", async () => {
    const api = await open(sendingApi());
    await press("batch-retry");
    expect(await screen.findByText("Sending it to 1 home again")).toBeOnTheScreen();
    await press("batch-cancel");
    const asked = within(screen.getByTestId("batch-cancel-ask"));
    expect(asked.getByText(/^3 homes won’t get it\./)).toBeOnTheScreen();
    expect(posted(api, `${BATCH}/cancel`)).toEqual([]);
    await fireEvent.press(asked.getByRole("button", { name: "Call it off" }));
    await waitFor(() => expect(posted(api, `${BATCH}/cancel`)).toEqual([{}]));
    expect(posted(api, `${BATCH}/retry`)).toEqual([{}]);
  });

  it("has nothing more to do once all of it went, and says so of a save the date", async () => {
    const { counts } = batchFixture();
    await open(
      sendingApi(onIt("RG"), {
        [BATCH]: () => ok(batchFixture({ counts: { ...counts, failed: 0, opened: null } })),
      }),
    );
    expect(await screen.findByTestId("batch-figures-homes")).toHaveTextContent(/61/);
    expect(screen.queryByTestId("batch-figures-opened")).toBeNull();
    expect(screen.queryByTestId("batch-retry")).toBeNull();
    expect(screen.queryByTestId("batch-cancel")).toBeNull();
  });

  it("is read alone by a Project Manager", async () => {
    await open(sendingApi(onIt("PM")));
    await press(`message-${AT_HAND_ID}`);
    expect(mockPush).toHaveBeenCalled();
    expect(screen.queryByTestId("batch-cancel")).toBeNull();
    expect(screen.queryByTestId("batch-retry")).toBeNull();
  });

  it("is not there for Hospitality, nor under another wedding", async () => {
    const api = await open(sendingApi(onIt("CD")));
    expect(await screen.findByTestId("sent-not-theirs")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path === BATCH)).toBe(false);
  });

  it("says so when there is no such batch", async () => {
    await open(sendingApi(onIt("RG"), { [BATCH]: () => failure("not_found", 404) }));
    expect(await screen.findByText("We couldn’t find this")).toBeOnTheScreen();
  });
});

describe("a message sent by hand (TW-54)", () => {
  const openHand = async (api = sendingApi()) => {
    await open(api);
    await press(`message-${AT_HAND_ID}`);
    return api;
  };

  it("opens WhatsApp on their number with the words in it, then keeps that it went", async () => {
    const opened = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const api = await openHand();
    expect(await screen.findByText(HAND_WORDS.text)).toBeOnTheScreen();
    expect(screen.getByText(HAND_WORDS.phone)).toBeOnTheScreen();
    await press("hand-open");
    const words = encodeURIComponent(HAND_WORDS.text);
    expect(opened).toHaveBeenCalledWith(`https://wa.me/911234567055?text=${words}`);
    expect(posted(api, HAND)).toEqual([]);
    await press("hand-sent");
    expect(await screen.findByText("Marked as sent")).toBeOnTheScreen();
    expect(posted(api, HAND)).toEqual([{ outcome: "sent" }]);
    opened.mockRestore();
  });

  it("keeps a wrong number, and leads to the household to put it right", async () => {
    const api = await openHand();
    await press("hand-household");
    expect(mockPush).toHaveBeenCalled();
    await press("hand-wrong");
    await waitFor(() => expect(posted(api, HAND)).toEqual([{ outcome: "wrong_number" }]));
  });

  it("says why it can't go now", async () => {
    const words = "Guests are left alone from 9 in the evening until 9 in the morning";
    await openHand(sendingApi(onIt("RG"), { [HAND]: () => failure("conflict", 409, words) }));
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.queryByTestId("hand-open")).toBeNull();
  });

  it("takes back what somebody said of it", async () => {
    const api = sendingApi(onIt("RG"), { [MESSAGES]: () => page([BY_AMAN]) });
    await openHand(api);
    expect(screen.getByText("Aman Verma sent it on 7 November.")).toBeOnTheScreen();
    await press("hand-undo");
    await waitFor(() => expect(posted(api, HAND)).toEqual([{ outcome: "by_hand" }]));
  });

  it("says that a reminder went by itself (D-375)", async () => {
    await open(sendingApi(onIt("RG"), { [BATCH]: () => ok(batchFixture({ askedBy: null })) }));
    expect(await screen.findByText(/WhatsApp, 6 November, by itself$/)).toBeOnTheScreen();
  });
});
