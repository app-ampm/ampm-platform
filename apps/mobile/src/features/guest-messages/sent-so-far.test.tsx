import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  failure,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { InvitationScreen } from "../wedding-invitations/invitation-screen";
import { WeddingInvitations } from "../wedding-invitations/wedding-invitations";
import { AGREED, WITH_FAMILY } from "../wedding-invitations/wedding-invitations.test-utils";
import { weddingFixture } from "../weddings/weddings.test-utils";
import {
  BATCH_ID,
  batchFixture,
  BATCHES,
  page,
  sendingApi,
  onIt,
} from "./guest-messages.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const openTab = async (api: WeddingsApi, status: "planning" | "closed" = "planning") => {
  await renderWithApi(<WeddingInvitations wedding={weddingFixture({ status })} />, api.fetch);
  return api;
};
const openPage = async (api: WeddingsApi, { id }: { readonly id: string }) =>
  renderWithApi(<InvitationScreen projectId={WEDDING_ID} invitationId={id} />, api.fetch);

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the Invitations tab, once the guests can be sent something (D-373)", () => {
  it.each([1440, 390])("shows what went, and leads to each batch, at %i wide", async (width) => {
    mockWindow.width = width;
    await openTab(sendingApi());
    const sent = within(await screen.findByTestId("sent-so-far"));
    expect(await sent.findByText("Save the date, groom’s side")).toBeOnTheScreen();
    const row = /^Save the date, groom’s side, WhatsApp, 6 November, 61 homes, \d+ opened/;
    await fireEvent.press(sent.getByLabelText(row));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/weddings/[projectId]/invitations/sent/[batchId]",
      params: { projectId: WEDDING_ID, batchId: BATCH_ID },
    });
    expect(sent.getByText("1 message didn’t arrive.")).toBeOnTheScreen();
    await press("sent-failed-see");
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/guests/links",
      params: { wedding: WEDDING_ID, show: "failed" },
    });
  });

  it("sends again from its row what did not arrive, for whoever sends", async () => {
    const { counts } = batchFixture();
    const done = batchFixture({ state: "done", counts: { ...counts, byHand: 0, failed: 3 } });
    const routes = { [BATCHES]: () => page([done]) };
    const api = await openTab(sendingApi(onIt("RG"), routes));
    await press(`batch-retry-${done.id}`);
    expect(await screen.findByText("Sending it to 1 home again")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path === `${BATCHES}/${done.id}/retry`)).toBe(true);
    // It is not the row that was pressed.
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("only says so to a Project Manager", async () => {
    const { counts } = batchFixture();
    const done = batchFixture({ state: "done", counts: { ...counts, failed: 3 } });
    await openTab(sendingApi(onIt("PM"), { [BATCHES]: () => page([done]) }));
    expect(await screen.findByText("3 messages didn’t arrive.")).toBeOnTheScreen();
    expect(screen.queryByTestId(`batch-retry-${done.id}`)).toBeNull();
  });

  it("leads whoever sends to the next batch, with adding one beside it for who may", async () => {
    await openTab(sendingApi(onIt("SA")));
    await press("invitations-send");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/invitations/send",
      params: { projectId: WEDDING_ID },
    });
    expect(screen.getByTestId("invitation-add")).toBeOnTheScreen();
  });

  it("sends nothing for a Project Manager, nor for a wedding that is over", async () => {
    await openTab(sendingApi(onIt("PM")));
    expect(await screen.findByTestId("sent-so-far")).toBeOnTheScreen();
    expect(screen.queryByTestId("invitations-send")).toBeNull();
  });

  it("offers no sending once the wedding is closed", async () => {
    await openTab(sendingApi(onIt("SA")), "closed");
    expect(await screen.findByTestId("sent-so-far")).toBeOnTheScreen();
    expect(screen.queryByTestId("invitations-send")).toBeNull();
  });

  it("asks nothing for who may not read it, and says so when nothing went", async () => {
    const designer = await openTab(sendingApi(onIt("CD")));
    await screen.findByText("Invitation suite");
    expect(screen.queryByTestId("sent-so-far")).toBeNull();
    expect(designer.sent.some(({ path }) => path.startsWith(BATCHES))).toBe(false);
  });

  it("says when nothing has gone, and when it could not be read", async () => {
    await openTab(sendingApi(onIt("RG"), { [BATCHES]: () => page([]) }));
    expect(await screen.findByText("Nothing has gone to the guests yet.")).toBeOnTheScreen();
  });

  it("can be tried again when it could not be read", async () => {
    await openTab(sendingApi(onIt("RG"), { [BATCHES]: () => failure("internal", 500) }));
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });
});

describe("one invitation's page", () => {
  it("leads to sending it once they said yes, and shows its own batches", async () => {
    await openPage(sendingApi(), AGREED);
    expect(await screen.findByTestId("invitation-next")).toHaveTextContent(/Choose who gets it/);
    expect(await screen.findByTestId("sent-so-far")).toBeOnTheScreen();
    await press("invitation-send");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/invitations/send",
      params: { projectId: WEDDING_ID, invitation: AGREED.id },
    });
  });

  it("says what has to happen first, or who sends it", async () => {
    await openPage(sendingApi(onIt("RG"), { [BATCHES]: () => page([]) }), WITH_FAMILY);
    expect(await screen.findByTestId("invitation-sending")).toHaveTextContent(
      /once the family says yes/,
    );
    expect(screen.queryByTestId("invitation-send")).toBeNull();
    expect(screen.queryByTestId("sent-so-far")).toBeNull();
  });

  it("tells a Project Manager who sends it", async () => {
    await openPage(sendingApi(onIt("PM")), AGREED);
    expect(await screen.findByTestId("invitation-sending")).toHaveTextContent(
      /The RSVP team sends it/,
    );
    expect(screen.queryByTestId("invitation-send")).toBeNull();
  });
});
