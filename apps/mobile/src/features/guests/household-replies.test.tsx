import type { AttendanceStatus, Household } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  guestsApi,
  guestsMe,
  HALDI_ID,
  householdFixture,
  KAPOOR,
  KAPOOR_ID,
  MEERA_ID,
  ok,
  renderWithApi,
  ROHAN_ID,
  SANGEET_ID,
  TODAY,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "./guests.test-utils";
import { HouseholdScreen } from "./household-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const open = (api: WeddingsApi) =>
  renderWithApi(<HouseholdScreen projectId={WEDDING_ID} householdId={KAPOOR_ID} />, api.fetch);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => setToday(TODAY));

const answered = (statuses: Readonly<Record<string, AttendanceStatus>>): Household => {
  const household = householdFixture();
  const guests = household.guests.map(({ invitedTo = [], ...guest }) => ({
    ...guest,
    invitedTo: invitedTo.map((one) => ({
      ...one,
      status: statuses[`${guest.id} ${one.functionId}`] ?? one.status,
    })),
  }));
  return { ...household, guests };
};

describe("what they answered (AC-10.2)", () => {
  const REPLY = `${KAPOOR}/replies`;

  it("writes down what they said on a call: only the answers that were pressed", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    await open(api);
    await press("reply-write");
    expect(await screen.findByTestId("reply-save")).toBeDisabled();
    await press("reply-channel");
    await press("reply-channel-option-whatsapp");
    await press(`answer-${ROHAN_ID}-all`);
    await press(`answer-${ROHAN_ID}-${SANGEET_ID}-tentative`);
    await press(`answer-${MEERA_ID}-${HALDI_ID}-not_attending`);
    await press("reply-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: REPLY,
      method: "POST",
      body: {
        channel: "whatsapp",
        answers: [
          { guestId: ROHAN_ID, functionId: HALDI_ID, status: "attending" },
          { guestId: ROHAN_ID, functionId: SANGEET_ID, status: "tentative" },
          { guestId: MEERA_ID, functionId: HALDI_ID, status: "not_attending" },
        ],
      },
    });
    expect(await screen.findByText("Their reply is written down")).toBeOnTheScreen();
  });

  it("has everyone come to everything with one press, and takes an answer back with a second", async () => {
    const api = guestsApi(guestsMe(["RG"]));
    await open(api);
    await press("reply-write");
    await press("reply-everyone");
    await press(`answer-${MEERA_ID}-${HALDI_ID}-attending`);
    await press("reply-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toEqual({
      channel: "phone",
      answers: [HALDI_ID, SANGEET_ID].map((functionId) => ({
        guestId: ROHAN_ID,
        functionId,
        status: "attending",
      })),
    });
  });

  it("says each answer in its function’s column, and each reply with who wrote it down", async () => {
    const household = answered({
      [`${ROHAN_ID} ${HALDI_ID}`]: "attending",
      [`${ROHAN_ID} ${SANGEET_ID}`]: "not_attending",
    });
    await open(guestsApi(guestsMe(["PM"]), { [KAPOOR]: () => ok(household) }));
    await screen.findByTestId(`person-${ROHAN_ID}`);
    const table = within(screen.getByTestId("household-people"));
    expect(table.getAllByLabelText("Coming")).toHaveLength(1);
    expect(table.getAllByLabelText("Can’t come")).toHaveLength(1);
    // The others have not said.
    expect(table.getAllByLabelText("Not answered").length).toBeGreaterThan(0);
    expect(screen.getByTestId("reply-write")).toHaveTextContent("Change an answer");
    const replies = within(await screen.findByTestId("household-replies"));
    expect(await replies.findByText("Told us by phone")).toBeOnTheScreen();
    expect(
      replies.getByText("About 2 people, 1 coming. Written down by Zoya Khan"),
    ).toBeOnTheScreen();
  });

  it("keeps the sheet and what was pressed when the server refuses", async () => {
    const refusal = "This function is no longer on the wedding.";
    await open(
      guestsApi(guestsMe(["RG"]), {
        [REPLY]: (init) =>
          init?.method === "POST" ? failure("not_found", 404, refusal) : ok({ items: [] }),
      }),
    );
    expect(await screen.findByText("No reply is written down yet.")).toBeOnTheScreen();
    await press("reply-write");
    await press("reply-everyone");
    await press("reply-save");
    expect(await screen.findByText(refusal)).toBeOnTheScreen();
    expect(screen.getByTestId(`answer-${ROHAN_ID}-${HALDI_ID}-attending`)).toBeSelected();
  });

  it("has nothing to write down until somebody is asked to a function", async () => {
    const guests = householdFixture().guests.map((guest) => ({ ...guest, invitedTo: [] }));
    await open(guestsApi(guestsMe(["RG"]), { [KAPOOR]: () => ok(householdFixture({ guests })) }));
    await screen.findByTestId("household-people");
    expect(screen.queryByTestId("reply-write")).toBeNull();
  });
});
