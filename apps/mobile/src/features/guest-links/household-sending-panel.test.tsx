import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { LINK_URL, linkFixture, LINKS } from "../guest-help/guest-help.test-utils";
import {
  AT_HAND,
  AT_HAND_ID,
  messageFixture,
  MESSAGES,
  onIt,
  page,
  SENT_ID,
  sendingApi,
} from "../guest-messages/guest-messages.test-utils";
import {
  failure,
  guestsMe,
  householdFixture,
  KAPOOR_ID,
  renderWithApi,
  TODAY,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { HouseholdSendingPanel } from "./household-sending-panel";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

const open = async (api: WeddingsApi) => {
  await renderWithApi(<HouseholdSendingPanel household={householdFixture()} />, api.fetch);
  return api;
};
const askedOf = ({ sent }: WeddingsApi, path: string) => sent.filter((each) => each.path === path);

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("a household's link and messages (TW-51, D-373)", () => {
  it("shows the link they answer from, and what they were sent", async () => {
    const own = { household: { id: KAPOOR_ID, name: "Kapoor", side: "groom" } } as const;
    const api = await open(
      sendingApi(onIt("RG"), {
        [LINKS]: () => page([linkFixture()]),
        [MESSAGES]: () => page([{ ...AT_HAND, ...own }, messageFixture()]),
      }),
    );
    const panel = within(await screen.findByTestId("household-sending"));
    expect(await panel.findByText(LINK_URL)).toBeOnTheScreen();
    // Called by what went: the household is the page itself.
    const sent = await panel.findByTestId(`message-${AT_HAND_ID}`);
    expect(sent).toHaveTextContent(/^Save the date/);
    expect(askedOf(api, MESSAGES)[0]?.query.get("householdId")).toBe(KAPOOR_ID);
    expect(panel.queryByTestId(`message-${SENT_ID}`)).toBeNull();
    await fireEvent.press(sent);
    expect(await screen.findByTestId("hand-open")).toBeOnTheScreen();
    expect(screen.queryByTestId("hand-household")).toBeNull();
  });

  it("says when they were sent nothing, and when it could not be read", async () => {
    await open(sendingApi(onIt("RG"), { [MESSAGES]: () => page([]) }));
    expect(await screen.findByText("Nothing yet.")).toBeOnTheScreen();
  });

  it("can be read again", async () => {
    await open(sendingApi(onIt("RG"), { [MESSAGES]: () => failure("internal", 500) }));
    const panel = within(await screen.findByTestId("household-sending"));
    expect(await panel.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });

  it("is not there for Hospitality, and asks nothing for them", async () => {
    const api = await open(sendingApi(guestsMe(["HL"])));
    await waitFor(() => expect(api.sent.length).toBeGreaterThan(0));
    expect(screen.queryByTestId("household-sending")).toBeNull();
    expect([...askedOf(api, LINKS), ...askedOf(api, MESSAGES)]).toEqual([]);
  });
});
